import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, getSettings, type CampaignRecord, type ReelScene } from "@/lib/db";
import { publishCampaignToInstagram } from "@/lib/instagram";
import { renderCampaignMedia } from "@/lib/media-render";
import { isCloudinaryConfigured, saveMediaAsset, uploadToCloudinary } from "@/lib/media-storage";

function parseScenesSafe(json: string): ReelScene[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const campId = Number(id);
  if (!campId) {
    return NextResponse.json({ error: "Invalid campaign ID" }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM campaigns WHERE id = ? AND user_id = ?")
    .get(campId, user.id) as CampaignRecord | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  const body = (await req.json()) as {
    action?:
      | "approve_publish"
      | "approve_schedule"
      | "reject"
      | "update_copy"
      | "re_render"
      | "attach_media";
    property_title?: string;
    headline?: string;
    subheadline?: string;
    spec_badge?: string;
    cta?: string;
    caption?: string;
    hashtags?: string;
    bg_image_url?: string;
    template_style?: string;
    aspect_ratio?: string;
    scheduledAt?: string;
    mediaBase64?: string;
    mediaExt?: "png" | "webm" | "mp4";
  };

  const nextTitle = body.property_title?.trim() || existing.property_title;
  const nextHeadline = body.headline?.trim() || existing.headline;
  const nextSub = body.subheadline?.trim() || existing.subheadline;
  const nextBadge = body.spec_badge?.trim() || existing.spec_badge;
  const nextCta = body.cta?.trim() || existing.cta;
  const nextCaption = body.caption !== undefined ? body.caption : existing.caption;
  const nextHashtags = body.hashtags !== undefined ? body.hashtags : existing.hashtags;
  const nextBg = body.bg_image_url?.trim() || existing.bg_image_url;
  const nextStyle = body.template_style?.trim() || existing.template_style || "modern_mint";
  const nextRatio = body.aspect_ratio?.trim() || existing.aspect_ratio || "1:1";

  db.prepare(
    `UPDATE campaigns
     SET property_title = ?, headline = ?, subheadline = ?, spec_badge = ?, cta = ?, caption = ?, hashtags = ?, bg_image_url = ?, template_style = ?, aspect_ratio = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    nextTitle,
    nextHeadline,
    nextSub,
    nextBadge,
    nextCta,
    nextCaption,
    nextHashtags,
    nextBg,
    nextStyle,
    nextRatio,
    campId,
    user.id
  );

  if (body.action === "re_render") {
    const settings = getSettings(user.id);
    const slug = `${existing.content_type}-${campId}-${Date.now()}`;
    const rendered = await renderCampaignMedia({
      idSlug: slug,
      contentType: existing.content_type,
      propertyType: existing.property_type,
      businessName: settings.business_name,
      propertyTitle: nextTitle,
      headline: nextHeadline,
      subheadline: nextSub,
      specBadge: nextBadge,
      cta: nextCta,
      location: settings.city,
      bgImageUrl: nextBg,
      templateStyle: nextStyle,
      aspectRatio: nextRatio,
      scenes: parseScenesSafe(existing.scenes_json),
    });
    db.prepare("UPDATE campaigns SET media_url = ?, video_url = ? WHERE id = ? AND user_id = ?").run(
      rendered.mediaUrl,
      rendered.videoUrl,
      campId,
      user.id
    );
    const updated = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campId);
    return NextResponse.json({
      campaign: updated,
      message: "Poster & Reel media re-rendered with your custom details.",
    });
  }

  if (body.action === "attach_media" && body.mediaBase64) {
    const ext = body.mediaExt === "webm" || body.mediaExt === "mp4" ? body.mediaExt : "png";
    const cleaned = body.mediaBase64.replace(/^data:[^;]+;base64,/, "");
    const buf = Buffer.from(cleaned, "base64");
    const filename = `campaign-${campId}-export.${ext}`;
    const mime = ext === "png" ? "image/png" : ext === "mp4" ? "video/mp4" : "video/webm";
    saveMediaAsset(filename, mime, buf, "generated");
    let urlPath = `/api/media/${filename}`;
    if (isCloudinaryConfigured()) {
      const cloudUrl = await uploadToCloudinary(buf, filename, ext === "png" ? "image" : "video");
      if (cloudUrl) urlPath = cloudUrl;
    }

    if (ext === "png") {
      db.prepare("UPDATE campaigns SET media_url = ? WHERE id = ? AND user_id = ?").run(
        urlPath,
        campId,
        user.id
      );
    } else {
      db.prepare("UPDATE campaigns SET video_url = ? WHERE id = ? AND user_id = ?").run(
        urlPath,
        campId,
        user.id
      );
    }
    const updated = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campId);
    return NextResponse.json({ campaign: updated });
  }

  if (body.action === "reject") {
    db.prepare("UPDATE campaigns SET status = 'rejected' WHERE id = ? AND user_id = ?").run(
      campId,
      user.id
    );
    const updated = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campId);
    return NextResponse.json({ campaign: updated });
  }

  if (body.action === "approve_schedule") {
    const sched = body.scheduledAt || new Date(Date.now() + 3600_000).toISOString();
    db.prepare(
      "UPDATE campaigns SET status = 'approved', scheduled_at = ?, error_message = NULL WHERE id = ? AND user_id = ?"
    ).run(sched, campId, user.id);
    const updated = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campId);
    return NextResponse.json({
      campaign: updated,
      message: "Approved and queued for automatic upload to Instagram.",
    });
  }

  if (body.action === "approve_publish") {
    const fresh = db
      .prepare("SELECT * FROM campaigns WHERE id = ? AND user_id = ?")
      .get(campId, user.id) as unknown as CampaignRecord;

    const proto = req.headers.get("x-forwarded-proto") || "https";
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const reqOrigin = host ? `${proto}://${host}` : undefined;

    const outcome = await publishCampaignToInstagram(fresh, reqOrigin);
    if (outcome.ok) {
      db.prepare(
        `UPDATE campaigns
         SET status = 'published', published_at = ?, publish_mode = ?, ig_media_id = ?, ig_permalink = ?, error_message = NULL
         WHERE id = ? AND user_id = ?`
      ).run(
        new Date().toISOString(),
        outcome.mode,
        outcome.igMediaId,
        outcome.igPermalink,
        campId,
        user.id
      );
      const updated = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campId);
      return NextResponse.json({ campaign: updated, message: outcome.message });
    } else {
      db.prepare(
        "UPDATE campaigns SET status = 'failed', error_message = ? WHERE id = ? AND user_id = ?"
      ).run(outcome.message, campId, user.id);
      const updated = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campId);
      return NextResponse.json(
        { campaign: updated, error: outcome.message },
        { status: 502 }
      );
    }
  }

  const updated = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campId);
  return NextResponse.json({ campaign: updated, message: "Saved changes." });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const campId = Number(id);
  if (!campId) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  const db = getDb();
  db.prepare("DELETE FROM campaigns WHERE id = ? AND user_id = ?").run(campId, user.id);
  return NextResponse.json({ deleted: true });
}
