import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, type CampaignRecord } from "@/lib/db";
import { isInstagramDemoMode } from "@/lib/instagram";

interface MetaErrorPayload {
  error?: {
    message?: string;
    code?: number;
    error_subcode?: number;
  };
}

interface IgAccountMediaItem {
  id: string;
  caption?: string;
  like_count?: number;
  comments_count?: number;
  media_type?: string;
  media_product_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
}

function extractInsightMetricValue(payload: {
  data?: Array<{ values?: Array<{ value?: number }>; total_value?: { value?: number } }>;
}): number | null {
  const first = payload.data?.[0];
  if (!first) return null;
  if (typeof first.total_value?.value === "number") return first.total_value.value;
  if (typeof first.values?.[0]?.value === "number") return first.values[0].value;
  return null;
}

function deriveTitleAndType(caption = ""): {
  propertyTitle: string;
  propertyType: "flat" | "plot";
  headline: string;
  hashtags: string;
} {
  const clean = caption.trim();
  const propertyType: "flat" | "plot" = /\b(plot|plots|na\s+villa|land)\b/i.test(clean)
    ? "plot"
    : "flat";

  const knownTitles = [
    "Skyline Crest 2 BHK Residences",
    "Verdant Mint Residency",
    "Sunridge Highway Plots",
    "SpringdaleMint Residency",
    "GreenMeadow NA Villa Plots",
    "Emerald Grove 3 BHK Sky Suites",
  ];
  let propertyTitle =
    knownTitles.find((t) => clean.toLowerCase().includes(t.split(" ")[0].toLowerCase())) || "";

  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));

  if (!propertyTitle) {
    propertyTitle = (lines[0] || "Vivek Enterprises Property").slice(0, 54);
  }

  const headline = (lines[0] || propertyTitle).slice(0, 80);
  const tagMatches = clean.match(/#[A-Za-z0-9_]+/g) || [];
  const hashtags =
    tagMatches.length > 0 ? tagMatches.slice(0, 10).join(" ") : "#VivekEnterprises #RealEstate";

  return { propertyTitle, propertyType, headline, hashtags };
}

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (isInstagramDemoMode()) {
    return NextResponse.json({
      synced: 0,
      imported: 0,
      insightsPermissionMissing: false,
      message: "Sandbox Mode active (INSTAGRAM_DEMO_MODE=true; live Instagram sync disabled).",
    });
  }

  const token = process.env.META_ACCESS_TOKEN?.trim();
  if (!token) {
    return NextResponse.json({
      synced: 0,
      imported: 0,
      insightsPermissionMissing: false,
      message: "META_ACCESS_TOKEN not configured.",
    });
  }

  const igUserId = process.env.META_IG_USER_ID?.trim();
  const db = await getDb();

  // 1. Fetch all live media directly from connected @vivek_enterprises Instagram account
  const igMediaMap = new Map<string, IgAccountMediaItem>();
  if (igUserId) {
    try {
      const listRes = await fetch(
        `https://graph.facebook.com/v21.0/${igUserId}/media?fields=id,caption,like_count,comments_count,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp&limit=50&access_token=${encodeURIComponent(
          token
        )}`
      );
      if (listRes.ok) {
        const listJson = (await listRes.json()) as { data?: IgAccountMediaItem[] };
        for (const item of listJson.data || []) {
          if (item.id) igMediaMap.set(item.id, item);
        }
      }
    } catch {
      // fall back to DB rows only
    }
  }

  // 2. Import any live Instagram posts/reels not yet present for this user in campaigns
  const existingForUser = await db.queryAll<CampaignRecord>(
    `SELECT * FROM campaigns WHERE user_id = ?`,
    [user.id]
  );
  const existingMediaIds = new Set(
    existingForUser.map((c) => c.ig_media_id).filter((id): id is string => Boolean(id))
  );

  let imported = 0;
  for (const item of igMediaMap.values()) {
    if (existingMediaIds.has(item.id)) continue;
    const contentType: "post" | "reel" =
      item.media_product_type === "REELS" || item.media_type === "VIDEO" ? "reel" : "post";
    const meta = deriveTitleAndType(item.caption || "");
    const fallbackMedia =
      meta.propertyType === "plot" ? "/images/plot-modern.jpg" : "/images/flat-modern.jpg";
    const mediaUrl =
      contentType === "post"
        ? item.media_url || item.thumbnail_url || fallbackMedia
        : item.thumbnail_url || fallbackMedia;
    const publishedAt = item.timestamp || new Date().toISOString();

    await db.execute(
      `INSERT INTO campaigns
        (user_id, property_id, property_title, property_type, content_type, goal, headline, subheadline, spec_badge, hook, caption, hashtags, cta, best_time, media_url, bg_image_url, status, published_at, publish_mode, ig_media_id, ig_permalink, ig_reach, ig_likes, ig_comments, ai_source)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, 'live', ?, ?, 0, ?, ?, 'template')`,
      [
        user.id,
        meta.propertyTitle,
        meta.propertyType,
        contentType,
        "Synced from Instagram",
        meta.headline,
        "Live Instagram Campaign",
        contentType === "reel" ? "IG REEL" : "IG POST",
        meta.headline,
        item.caption || meta.propertyTitle,
        meta.hashtags,
        "Book Site Visit",
        "7:30 PM IST",
        mediaUrl,
        fallbackMedia,
        publishedAt,
        item.id,
        item.permalink || "https://www.instagram.com/",
        item.like_count ?? 0,
        item.comments_count ?? 0,
      ]
    );
    existingMediaIds.add(item.id);
    imported++;
  }

  // 3. Re-query all live published rows for user and sync metrics (Likes, Comments, Reach/Views)
  const livePosts = await db.queryAll<CampaignRecord>(
    `SELECT * FROM campaigns
     WHERE user_id = ? AND status = 'published' AND publish_mode = 'live' AND ig_media_id IS NOT NULL`,
    [user.id]
  );

  let synced = 0;
  let totalLikes = 0;
  let totalComments = 0;
  let totalReach = 0;
  let unavailableCount = 0;
  let insightsPermissionMissing = false;

  for (const camp of livePosts) {
    if (!camp.ig_media_id) continue;
    try {
      const fromList = igMediaMap.get(camp.ig_media_id);
      let likes = camp.ig_likes || 0;
      let comments = camp.ig_comments || 0;
      let permalink = camp.ig_permalink;

      if (fromList) {
        if (typeof fromList.like_count === "number") likes = fromList.like_count;
        if (typeof fromList.comments_count === "number") comments = fromList.comments_count;
        if (fromList.permalink) permalink = fromList.permalink;
      } else {
        const metaRes = await fetch(
          `https://graph.facebook.com/v21.0/${camp.ig_media_id}?fields=like_count,comments_count,permalink&access_token=${encodeURIComponent(
            token
          )}`
        );
        const metaJson = (await metaRes.json()) as {
          like_count?: number;
          comments_count?: number;
          permalink?: string;
        } & MetaErrorPayload;

        if (!metaRes.ok) {
          if (metaJson.error?.code === 100 && metaJson.error?.error_subcode === 33) {
            unavailableCount++;
          }
          continue;
        }
        if (typeof metaJson.like_count === "number") likes = metaJson.like_count;
        if (typeof metaJson.comments_count === "number") comments = metaJson.comments_count;
        if (metaJson.permalink) permalink = metaJson.permalink;
      }

      let reach = camp.ig_reach || 0;
      if (!insightsPermissionMissing) {
        const insRes = await fetch(
          `https://graph.facebook.com/v21.0/${camp.ig_media_id}/insights?metric=reach&access_token=${encodeURIComponent(
            token
          )}`
        );
        const insJson = (await insRes.json()) as {
          data?: Array<{ values?: Array<{ value?: number }>; total_value?: { value?: number } }>;
        } & MetaErrorPayload;

        if (insRes.ok) {
          const val = extractInsightMetricValue(insJson);
          if (typeof val === "number") reach = val;
        } else if (insJson.error?.code === 10) {
          insightsPermissionMissing = true;
        } else {
          const viewsRes = await fetch(
            `https://graph.facebook.com/v21.0/${camp.ig_media_id}/insights?metric=views&access_token=${encodeURIComponent(
              token
            )}`
          );
          const viewsJson = (await viewsRes.json()) as {
            data?: Array<{ values?: Array<{ value?: number }>; total_value?: { value?: number } }>;
          } & MetaErrorPayload;
          if (viewsRes.ok) {
            const val = extractInsightMetricValue(viewsJson);
            if (typeof val === "number") reach = val;
          } else if (viewsJson.error?.code === 10) {
            insightsPermissionMissing = true;
          }
        }
      }

      await db.execute(
        "UPDATE campaigns SET ig_likes = ?, ig_comments = ?, ig_reach = ?, ig_permalink = COALESCE(?, ig_permalink) WHERE id = ? AND user_id = ?",
        [likes, comments, reach, permalink, camp.id, user.id]
      );

      totalLikes += likes;
      totalComments += comments;
      totalReach += reach;
      synced++;
    } catch {
      // skip transient errors
    }
  }

  const importedNote = imported > 0 ? ` Imported ${imported} live post(s)/reel(s) from Instagram.` : "";
  let message = `Synced ${synced} live Instagram post(s): ${totalReach.toLocaleString()} Reach, ${totalLikes} Likes, ${totalComments} Comments.${importedNote}`;
  if (insightsPermissionMissing) {
    message = `Synced live Likes (${totalLikes}) & Comments (${totalComments}) across ${synced} live Instagram post(s).${importedNote} Reach/Views require the "instagram_manage_insights" permission on your Meta Access Token (Meta error #10).`;
  } else if (unavailableCount > 0) {
    message += ` (${unavailableCount} deleted/archived post skipped.)`;
  }

  return NextResponse.json({
    synced,
    imported,
    igAccountTotal: igMediaMap.size,
    totalLikes,
    totalComments,
    totalReach,
    unavailableCount,
    insightsPermissionMissing,
    message,
  });
}
