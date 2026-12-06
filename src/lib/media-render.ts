import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { ReelScene } from "./db";

function resolveBgPath(bgImageUrl?: string, propertyType?: "flat" | "plot"): string {
  const fallback =
    propertyType === "plot" ? "/images/plot-modern.jpg" : "/images/flat-modern.jpg";
  const chosen = bgImageUrl && bgImageUrl.startsWith("/") ? bgImageUrl : fallback;

  const cleanName = path.basename(chosen);
  const candidates = [
    path.join(/*turbopackIgnore: true*/ process.cwd(), "public", chosen.replace(/^\/+/, "")),
    path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "uploads", cleanName),
    path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "images", cleanName),
    path.join(/*turbopackIgnore: true*/ process.cwd(), "public", fallback.replace(/^\/+/, "")),
  ];
  return candidates.find((p) => fs.existsSync(p)) || "";
}

export function renderCampaignMedia(params: {
  idSlug: string;
  contentType: "post" | "reel";
  propertyType: "flat" | "plot";
  businessName: string;
  propertyTitle: string;
  headline: string;
  subheadline: string;
  specBadge: string;
  cta: string;
  location: string;
  bgImageUrl?: string;
  reelBgUrls?: string[];
  templateStyle?: string;
  aspectRatio?: string;
  audioMode?: string;
  highlights?: string[];
  scenes?: ReelScene[];
}): { mediaUrl: string; videoUrl: string | null } {
  const outDir = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "generated");
  fs.mkdirSync(outDir, { recursive: true });

  const jpgName = `${params.idSlug}.jpg`;
  const outImagePath = path.join(outDir, jpgName);

  const mp4Name = `${params.idSlug}.mp4`;
  const outVideoPath = params.contentType === "reel" ? path.join(outDir, mp4Name) : null;

  const bgPath = resolveBgPath(params.bgImageUrl, params.propertyType);
  const reelBgPaths = (params.reelBgUrls || [])
    .map((u) => resolveBgPath(u, params.propertyType))
    .filter(Boolean);

  const scriptPath = path.join(/*turbopackIgnore: true*/ process.cwd(), "scripts", "render_media.py");

  const inputPayload = JSON.stringify({
    contentType: params.contentType,
    propertyType: params.propertyType,
    businessName: params.businessName,
    propertyTitle: params.propertyTitle,
    headline: params.headline,
    subheadline: params.subheadline,
    specBadge: params.specBadge,
    cta: params.cta,
    location: params.location,
    bgImagePath: bgPath,
    reelBgPaths: reelBgPaths.length > 0 ? reelBgPaths : [bgPath],
    templateStyle: params.templateStyle || "modern_mint",
    aspectRatio: params.aspectRatio || "1:1",
    audioMode: params.audioMode || "ambient",
    highlights: params.highlights || [],
    outImagePath,
    outVideoPath,
    scenes: params.scenes || [],
  });

  const stdout = execFileSync("python", [scriptPath], {
    input: inputPayload,
    encoding: "utf8",
    env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" },
    timeout: 100000,
  });

  const parsed = JSON.parse(stdout.trim()) as { image?: string; video?: string | null };
  return {
    mediaUrl: `/api/media/${jpgName}`,
    videoUrl: parsed.video ? `/api/media/${mp4Name}` : null,
  };
}
