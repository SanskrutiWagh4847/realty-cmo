import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, getSettings, type CampaignRecord, type PropertyRecord } from "@/lib/db";
import { generateCampaignContent } from "@/lib/gemini";
import { renderCampaignMedia } from "@/lib/media-render";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
  const body = (await req.json()) as {
    mode?: "inventory" | "custom";
    propertyId?: number;
    customSocietyName?: string;
    customPropertyType?: "flat" | "plot";
    customLocation?: string;
    customAreaSqft?: number;
    customPriceLakhs?: number;
    customHighlights?: string;
    customImageUrl?: string;
    reelBgUrls?: string[];
    customHeadline?: string;
    customCta?: string;
    includeContact?: boolean;
    templateStyle?: "modern_mint" | "luxury_dark" | "split_card" | "bold_offer";
    aspectRatio?: "1:1" | "4:5";
    audioMode?: "ambient" | "silent";
    contentType?: "post" | "reel";
    goal?: string;
    tone?: string;
    customOffer?: string;
  };

  const db = await getDb();
  const settings = await getSettings(user.id);

  let property: PropertyRecord | undefined;

  if (body.mode === "custom" || body.customSocietyName?.trim()) {
    const pType = body.customPropertyType === "plot" ? "plot" : "flat";
    const defaultImg = pType === "plot" ? "/images/plot-modern.jpg" : "/images/flat-modern.jpg";
    property = {
      id: 0,
      user_id: user.id,
      title: body.customSocietyName?.trim() || "Custom Real Estate Project",
      property_type: pType,
      location: body.customLocation?.trim() || settings.city,
      area_sqft: Math.max(100, Number(body.customAreaSqft) || 1200),
      price_lakhs: Math.max(1, Number(body.customPriceLakhs) || 65),
      status: "available",
      highlights:
        body.customHighlights?.trim() || "RERA Approved, Prime Connectivity, Ready for Site Visit",
      image_url: body.customImageUrl?.trim() || defaultImg,
      created_at: new Date().toISOString(),
    };
  } else {
    property = body.propertyId
      ? await db.queryOne<PropertyRecord>(
          "SELECT * FROM properties WHERE id = ? AND user_id = ?",
          [body.propertyId, user.id]
        )
      : await db.queryOne<PropertyRecord>(
          "SELECT * FROM properties WHERE user_id = ? ORDER BY id ASC LIMIT 1",
          [user.id]
        );
  }

  if (!property) {
    return NextResponse.json(
      { error: "Select a property or enter your society name & details." },
      { status: 400 }
    );
  }

  const contentType = body.contentType === "reel" ? "reel" : "post";
  const goal = body.goal?.trim() || "Book Weekend Site Visits";
  const tone = body.tone?.trim() || "Trustworthy & Modern";
  const customOffer = body.customOffer?.trim() || "";
  const includeContact = false;
  const templateStyle = body.templateStyle || "modern_mint";
  const aspectRatio = contentType === "reel" ? "9:16" : body.aspectRatio === "4:5" ? "4:5" : "1:1";
  const audioMode = body.audioMode === "silent" ? "silent" : "ambient";

  const generated = await generateCampaignContent({
    property,
    contentType,
    goal,
    tone,
    customOffer,
    includeContact,
    settings,
  });

  const finalHeadline = body.customHeadline?.trim() || generated.headline;
  const finalCta = body.customCta?.trim() || generated.cta;
  const bgImageUrl =
    body.customImageUrl?.trim() ||
    property.image_url ||
    (property.property_type === "plot" ? "/images/plot-modern.jpg" : "/images/flat-modern.jpg");

  const highlightsList = property.highlights
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean);

  const slug = `${contentType}-${property.id || "custom"}-${Date.now()}`;
  const rendered = await renderCampaignMedia({
    idSlug: slug,
    contentType,
    propertyType: property.property_type,
    businessName: settings.business_name,
    propertyTitle: property.title,
    headline: finalHeadline,
    subheadline: generated.subheadline,
    specBadge: generated.specBadge,
    cta: finalCta,
    location: property.location,
    bgImageUrl,
    reelBgUrls: body.reelBgUrls,
    templateStyle,
    aspectRatio,
    audioMode,
    highlights: highlightsList,
    scenes: generated.scenes,
  });

  const newId = await db.insertReturningId(
    `INSERT INTO campaigns (
      user_id, property_id, property_title, property_type, content_type, goal,
      headline, subheadline, spec_badge, hook, caption, hashtags, cta,
      best_time, audio_vibe, scenes_json, media_url, bg_image_url, video_url,
      include_contact, template_style, aspect_ratio, status, ai_source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval', ?)`,
    [
      user.id,
      property.id || null,
      property.title,
      property.property_type,
      contentType,
      goal,
      finalHeadline,
      generated.subheadline,
      generated.specBadge,
      generated.hook,
      generated.caption,
      generated.hashtags,
      finalCta,
      generated.bestTime,
      audioMode === "ambient" && contentType === "reel"
        ? "Warm Ambient Pad + Transitions"
        : generated.audioVibe,
      JSON.stringify(generated.scenes),
      rendered.mediaUrl,
      bgImageUrl,
      rendered.videoUrl,
      includeContact ? 1 : 0,
      templateStyle,
      aspectRatio,
      generated.aiSource,
    ]
  );

  const created = await db.queryOne<CampaignRecord>("SELECT * FROM campaigns WHERE id = ?", [newId]);
  return NextResponse.json({ campaign: created }, { status: 201 });
  } catch (err) {
    console.error("[campaigns/generate] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate campaign media." },
      { status: 500 }
    );
  }
}
