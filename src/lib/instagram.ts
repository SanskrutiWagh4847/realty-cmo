import type { CampaignRecord, ReelScene } from "./db";
import { getDb, getSettings } from "./db";
import { renderCampaignMedia } from "./media-render";

export interface PublishOutcome {
  ok: boolean;
  mode: "live" | "sandbox";
  igMediaId: string;
  igPermalink: string;
  message: string;
}

export function resolvePublicBaseUrl(requestOrigin?: string): string {
  const configured = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, "") || "";
  const renderUrl = process.env.RENDER_EXTERNAL_URL?.trim().replace(/\/+$/, "") || "";

  if (renderUrl.startsWith("https://") && (!configured.startsWith("https://") || configured.includes("ngrok"))) {
    return renderUrl;
  }
  if (configured.startsWith("https://")) return configured;
  if (renderUrl.startsWith("https://")) return renderUrl;
  if (requestOrigin && requestOrigin.startsWith("https://")) {
    return requestOrigin.replace(/\/+$/, "");
  }
  return configured;
}

export function isMetaLiveConfigured(requestOrigin?: string): {
  configured: boolean;
  reason?: string;
} {
  const demoMode = (process.env.INSTAGRAM_DEMO_MODE || "true").toLowerCase() === "true";
  if (demoMode) {
    return { configured: false, reason: "INSTAGRAM_DEMO_MODE is true (Sandbox Mode active)" };
  }
  if (!process.env.META_ACCESS_TOKEN?.trim() || !process.env.META_IG_USER_ID?.trim()) {
    return { configured: false, reason: "META_ACCESS_TOKEN or META_IG_USER_ID missing in Environment" };
  }
  const baseUrl = resolvePublicBaseUrl(requestOrigin);
  if (!baseUrl.startsWith("https://")) {
    return {
      configured: false,
      reason: "PUBLIC_BASE_URL must be an https:// URL (e.g. your Render URL or ngrok URL)",
    };
  }
  return { configured: true };
}

function parseScenesSafe(json: string): ReelScene[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Ensures the campaign has Meta-compatible JPEG (for Post) and MP4 (for Reel)
 * served via /api/media/... before attempting Instagram Graph API upload.
 */
function ensureMetaCompatibleMedia(campaign: CampaignRecord): CampaignRecord {
  const needsImageUpgrade = !campaign.media_url.match(/\.(jpe?g|png)$/i);
  const needsReelVideo =
    campaign.content_type === "reel" &&
    (!campaign.video_url || !campaign.video_url.endsWith(".mp4"));

  if (!needsImageUpgrade && !needsReelVideo) {
    return campaign;
  }

  const settings = getSettings(campaign.user_id || 1);
  const rendered = renderCampaignMedia({
    idSlug: `${campaign.content_type}-${campaign.id}-${Date.now()}`,
    contentType: campaign.content_type,
    propertyType: campaign.property_type,
    businessName: settings.business_name,
    propertyTitle: campaign.property_title,
    headline: campaign.headline,
    subheadline: campaign.subheadline,
    specBadge: campaign.spec_badge,
    cta: campaign.cta,
    location: settings.city,
    bgImageUrl: campaign.bg_image_url,
    scenes: parseScenesSafe(campaign.scenes_json),
  });

  const db = getDb();
  db.prepare("UPDATE campaigns SET media_url = ?, video_url = ? WHERE id = ?").run(
    rendered.mediaUrl,
    rendered.videoUrl,
    campaign.id
  );

  return {
    ...campaign,
    media_url: rendered.mediaUrl,
    video_url: rendered.videoUrl,
  };
}

/**
 * Publishes an approved campaign (Post or Reel) to Instagram via Meta Graph API v21.0,
 * or executes a transparent Sandbox publish when live Meta keys are not configured.
 */
export async function publishCampaignToInstagram(
  rawCampaign: CampaignRecord,
  requestOrigin?: string
): Promise<PublishOutcome> {
  const campaign = ensureMetaCompatibleMedia(rawCampaign);
  const metaCheck = isMetaLiveConfigured(requestOrigin);
  const fullCaption = `${campaign.caption}\n\n${campaign.hashtags}`.trim();

  if (!metaCheck.configured) {
    const mockId = `ig_sandbox_${campaign.content_type}_${campaign.id}_${Date.now().toString().slice(-5)}`;
    return {
      ok: true,
      mode: "sandbox",
      igMediaId: mockId,
      igPermalink: `https://www.instagram.com/p/sandbox-${campaign.id}/`,
      message: `Published in Sandbox Mode (${metaCheck.reason}).`,
    };
  }

  const igUserId = process.env.META_IG_USER_ID!.trim();
  const token = process.env.META_ACCESS_TOKEN!.trim();
  const publicBase = resolvePublicBaseUrl(requestOrigin);

  const isReel = campaign.content_type === "reel";
  if (isReel && !campaign.video_url) {
    return {
      ok: false,
      mode: "live",
      igMediaId: "",
      igPermalink: "",
      message: "Could not render MP4 video for Reel upload.",
    };
  }

  const mediaRelPath = isReel ? campaign.video_url! : campaign.media_url;
  const publicMediaUrl = `${publicBase}${mediaRelPath}`;

  try {
    // Step 1: Create IG Media Container
    const params = new URLSearchParams({ access_token: token, caption: fullCaption });
    if (isReel) {
      params.set("media_type", "REELS");
      params.set("video_url", publicMediaUrl);
      params.set("share_to_feed", "true");
    } else {
      params.set("image_url", publicMediaUrl);
    }

    const createRes = await fetch(`https://graph.facebook.com/v21.0/${igUserId}/media`, {
      method: "POST",
      body: params,
    });
    const createJson = (await createRes.json()) as {
      id?: string;
      error?: {
        message?: string;
        code?: number;
        error_subcode?: number;
        error_user_msg?: string;
      };
    };
    if (!createRes.ok || !createJson.id) {
      const e = createJson.error;
      const codeInfo = e?.code ? ` [code=${e.code}${e.error_subcode ? `/${e.error_subcode}` : ""}]` : "";
      const userHint = e?.error_user_msg ? ` — ${e.error_user_msg}` : "";
      return {
        ok: false,
        mode: "live",
        igMediaId: "",
        igPermalink: "",
        message: `${e?.message || "Meta Graph API container creation failed."}${codeInfo}${userHint} (URL: ${publicMediaUrl})`,
      };
    }

    const creationId = createJson.id;

    // Wait for Meta to download & process container (both Posts & Reels need FINISHED status before publish!)
    for (let attempt = 0; attempt < 15; attempt++) {
      await new Promise((r) => setTimeout(r, isReel ? 2500 : 1200));
      const statusRes = await fetch(
        `https://graph.facebook.com/v21.0/${creationId}?fields=status_code,status&access_token=${encodeURIComponent(token)}`
      );
      const statusJson = (await statusRes.json()) as { status_code?: string; status?: string };
      if (statusJson.status_code === "FINISHED" || statusJson.status_code === "PUBLISHED") break;
      if (statusJson.status_code === "ERROR" || statusJson.status_code === "EXPIRED") {
        return {
          ok: false,
          mode: "live",
          igMediaId: "",
          igPermalink: "",
          message: `Meta failed to process ${isReel ? "Reel video" : "Post image"} (${statusJson.status || statusJson.status_code}). Verify ${publicMediaUrl} is reachable over ngrok.`,
        };
      }
    }

    // Step 2: Publish Container to User's Instagram Profile
    const publishParams = new URLSearchParams({
      creation_id: creationId,
      access_token: token,
    });
    const pubRes = await fetch(`https://graph.facebook.com/v21.0/${igUserId}/media_publish`, {
      method: "POST",
      body: publishParams,
    });
    const pubJson = (await pubRes.json()) as { id?: string; error?: { message?: string } };
    if (!pubRes.ok || !pubJson.id) {
      return {
        ok: false,
        mode: "live",
        igMediaId: "",
        igPermalink: "",
        message: pubJson.error?.message || "Meta media_publish failed.",
      };
    }

    let permalink = `https://www.instagram.com/`;
    try {
      const linkRes = await fetch(
        `https://graph.facebook.com/v21.0/${pubJson.id}?fields=permalink&access_token=${encodeURIComponent(token)}`
      );
      const linkJson = (await linkRes.json()) as { permalink?: string };
      if (linkJson.permalink) permalink = linkJson.permalink;
    } catch {
      // keep fallback
    }

    return {
      ok: true,
      mode: "live",
      igMediaId: pubJson.id,
      igPermalink: permalink,
      message: "Published live to your Instagram profile!",
    };
  } catch (err) {
    return {
      ok: false,
      mode: "live",
      igMediaId: "",
      igPermalink: "",
      message: err instanceof Error ? err.message : "Network error calling Meta Graph API.",
    };
  }
}

/**
 * Checks all 'approved' campaigns whose scheduled_at <= now and auto-publishes them.
 */
export async function processDueScheduledCampaigns(
  userId?: number,
  requestOrigin?: string
): Promise<number> {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const due = (
    userId
      ? db
          .prepare(
            `SELECT * FROM campaigns
             WHERE user_id = ? AND status = 'approved' AND (scheduled_at IS NULL OR scheduled_at <= ?)`
          )
          .all(userId, nowIso)
      : db
          .prepare(
            `SELECT * FROM campaigns
             WHERE status = 'approved' AND (scheduled_at IS NULL OR scheduled_at <= ?)`
          )
          .all(nowIso)
  ) as unknown as CampaignRecord[];

  let publishedCount = 0;
  for (const camp of due) {
    const outcome = await publishCampaignToInstagram(camp, requestOrigin);
    if (outcome.ok) {
      db.prepare(
        `UPDATE campaigns
         SET status = 'published', published_at = ?, publish_mode = ?, ig_media_id = ?, ig_permalink = ?, error_message = NULL
         WHERE id = ?`
      ).run(new Date().toISOString(), outcome.mode, outcome.igMediaId, outcome.igPermalink, camp.id);
      publishedCount++;
    } else {
      db.prepare(`UPDATE campaigns SET status = 'failed', error_message = ? WHERE id = ?`).run(
        outcome.message,
        camp.id
      );
    }
  }
  return publishedCount;
}
