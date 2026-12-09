import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { ReelScene } from "./db";
import {
  getMediaSearchDirs,
  getPersistentMediaDir,
  isCloudinaryConfigured,
  readMediaAsset,
  saveMediaAsset,
  uploadToCloudinary,
} from "./media-storage";

let renderQueueTail: Promise<void> = Promise.resolve();

function serializeRender<T>(fn: () => Promise<T>): Promise<T> {
  const run = renderQueueTail.then(fn, fn);
  renderQueueTail = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function resolveBgPath(
  bgImageUrl: string | undefined,
  propertyType: "flat" | "plot",
  tempFilesToClean: string[]
): Promise<string> {
  const fallback =
    propertyType === "plot" ? "/images/plot-modern.jpg" : "/images/flat-modern.jpg";
  const chosen = bgImageUrl?.trim() || fallback;

  // If background photo is an external https:// URL (e.g. Cloudinary), download to temp file for Pillow
  if (chosen.startsWith("https://")) {
    try {
      const res = await fetch(chosen);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        const ext = path.extname(new URL(chosen).pathname) || ".jpg";
        const tmpFile = path.join(os.tmpdir(), `bg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}${ext}`);
        fs.writeFileSync(tmpFile, buf);
        tempFilesToClean.push(tmpFile);
        return tmpFile;
      }
    } catch {
      // Fall back to local built-in photo
    }
  }

  const cleanName = path.basename(chosen);
  for (const dir of getMediaSearchDirs()) {
    const candidate = path.join(dir, cleanName);
    if (fs.existsSync(candidate)) return candidate;
  }

  // Check SQLite/PostgreSQL media_assets BLOB storage if file wasn't on disk
  const asset = await readMediaAsset(cleanName);
  if (asset) {
    const tmpFile = path.join(os.tmpdir(), `asset-${Date.now()}-${cleanName}`);
    fs.writeFileSync(tmpFile, asset.buffer);
    tempFilesToClean.push(tmpFile);
    return tmpFile;
  }

  // Fallback built-in image
  const fbName = path.basename(fallback);
  const fbPath = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "images", fbName);
  return fs.existsSync(fbPath) ? fbPath : "";
}

export async function renderCampaignMedia(params: {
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
}): Promise<{ mediaUrl: string; videoUrl: string | null }> {
  return serializeRender(async () => {
    const outDir = getPersistentMediaDir();
    fs.mkdirSync(outDir, { recursive: true });

    const jpgName = `${params.idSlug}.jpg`;
    const outImagePath = path.join(outDir, jpgName);

    const mp4Name = `${params.idSlug}.mp4`;
    const outVideoPath = params.contentType === "reel" ? path.join(outDir, mp4Name) : null;

    const tempFilesToClean: string[] = [];
    try {
      const bgPath = await resolveBgPath(params.bgImageUrl, params.propertyType, tempFilesToClean);
      const reelBgPaths: string[] = [];
      for (const u of params.reelBgUrls || []) {
        const resolved = await resolveBgPath(u, params.propertyType, tempFilesToClean);
        if (resolved) reelBgPaths.push(resolved);
      }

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
        timeout: 120000,
      });

      const parsed = JSON.parse(stdout.trim()) as { image?: string; video?: string | null };

      let mediaUrl = `/api/media/${jpgName}`;
      if (fs.existsSync(outImagePath)) {
        const jpgBuf = fs.readFileSync(outImagePath);
        await saveMediaAsset(jpgName, "image/jpeg", jpgBuf, "generated");
        if (isCloudinaryConfigured()) {
          const cloudUrl = await uploadToCloudinary(jpgBuf, jpgName, "image");
          if (cloudUrl) mediaUrl = cloudUrl;
        }
      }

      let videoUrl: string | null = null;
      if (parsed.video && outVideoPath && fs.existsSync(outVideoPath)) {
        const mp4Buf = fs.readFileSync(outVideoPath);
        await saveMediaAsset(mp4Name, "video/mp4", mp4Buf, "generated");
        videoUrl = `/api/media/${mp4Name}`;
        if (isCloudinaryConfigured()) {
          const cloudVidUrl = await uploadToCloudinary(mp4Buf, mp4Name, "video");
          if (cloudVidUrl) videoUrl = cloudVidUrl;
        }
      }

      return { mediaUrl, videoUrl };
    } finally {
      for (const f of tempFilesToClean) {
        try {
          if (fs.existsSync(f)) fs.unlinkSync(f);
        } catch {
          // Ignore temp cleanup failures
        }
      }
    }
  });
}
