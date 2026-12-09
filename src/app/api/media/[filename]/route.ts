import path from "node:path";
import { NextResponse } from "next/server";
import { getDb, getSettings, type CampaignRecord, type ReelScene } from "@/lib/db";
import { renderCampaignMedia } from "@/lib/media-render";
import { MIME_MAP, readMediaAsset } from "@/lib/media-storage";

function parseScenesSafe(json: string): ReelScene[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const inflightRecovery = new Map<string, Promise<void>>();

export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const safeName = path.basename(filename);
  const ext = path.extname(safeName).toLowerCase();
  const contentType = MIME_MAP[ext];
  if (!contentType) {
    return NextResponse.json({ error: "Unsupported media type" }, { status: 400 });
  }

  let asset = await readMediaAsset(safeName);

  if (!asset && (ext === ".jpg" || ext === ".mp4")) {
    let pending = inflightRecovery.get(safeName);
    if (!pending) {
      pending = (async () => {
        const db = await getDb();
        const camp = await db.queryOne<CampaignRecord>(
          "SELECT * FROM campaigns WHERE media_url LIKE ? OR video_url LIKE ? LIMIT 1",
          [`%${safeName}`, `%${safeName}`]
        );

        if (camp) {
          const settings = await getSettings(camp.user_id || 1);
          const idSlug = path.basename(safeName, ext);
          await renderCampaignMedia({
            idSlug,
            contentType: camp.content_type,
            propertyType: camp.property_type,
            businessName: settings.business_name,
            propertyTitle: camp.property_title,
            headline: camp.headline,
            subheadline: camp.subheadline,
            specBadge: camp.spec_badge,
            cta: camp.cta,
            location: settings.city,
            bgImageUrl: camp.bg_image_url,
            templateStyle: camp.template_style || "modern_mint",
            aspectRatio: camp.aspect_ratio || "1:1",
            scenes: parseScenesSafe(camp.scenes_json),
          });
        }
      })().finally(() => {
        inflightRecovery.delete(safeName);
      });
      inflightRecovery.set(safeName, pending);
    }
    await pending;
    asset = await readMediaAsset(safeName);
  }

  if (!asset) {
    return NextResponse.json({ error: "Media file not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(asset.buffer), {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType || contentType,
      "Content-Length": String(asset.buffer.byteLength),
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
