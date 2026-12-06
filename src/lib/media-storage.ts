import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getDb } from "./db";

export const MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

export function getPersistentMediaDir(): string {
  const customDir = process.env.MEDIA_STORAGE_DIR?.trim();
  if (customDir) return customDir;

  const renderDisk = process.env.RENDER_DISK_PATH?.trim();
  if (renderDisk) return path.join(renderDisk, "media");

  return path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "generated");
}

export function getMediaSearchDirs(): string[] {
  const dirs = [
    getPersistentMediaDir(),
    path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "generated"),
    path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "uploads"),
    path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "images"),
  ];
  return Array.from(new Set(dirs));
}

export function saveMediaAsset(
  filename: string,
  mimeType: string,
  buffer: Buffer,
  subDir: "generated" | "uploads" = "generated"
): void {
  const safeName = path.basename(filename);

  // 1. Write to persistent media directory (if configured) and public subfolder
  const targetDirs = new Set<string>([
    getPersistentMediaDir(),
    path.join(/*turbopackIgnore: true*/ process.cwd(), "public", subDir),
  ]);
  for (const dir of targetDirs) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, safeName), buffer);
    } catch {
      // Non-fatal if one directory is read-only; SQLite BLOB backup still persists
    }
  }

  // 2. Persist binary asset inside SQLite media_assets so restarts never lose it
  const db = getDb();
  db.prepare(
    `INSERT INTO media_assets (filename, mime_type, data) VALUES (?, ?, ?)
     ON CONFLICT(filename) DO UPDATE SET mime_type = excluded.mime_type, data = excluded.data`
  ).run(safeName, mimeType, buffer);
}

export function readMediaAsset(filename: string): { buffer: Buffer; mimeType: string } | null {
  const safeName = path.basename(filename);
  const ext = path.extname(safeName).toLowerCase();
  const mimeType = MIME_MAP[ext];
  if (!mimeType) return null;

  // 1. Check disk directories first
  for (const dir of getMediaSearchDirs()) {
    const candidate = path.join(dir, safeName);
    if (fs.existsSync(candidate)) {
      return { buffer: fs.readFileSync(candidate), mimeType };
    }
  }

  // 2. Fallback to SQLite media_assets BLOB and warm disk cache
  const db = getDb();
  const row = db
    .prepare("SELECT mime_type, data FROM media_assets WHERE filename = ?")
    .get(safeName) as { mime_type: string; data: Uint8Array } | undefined;

  if (row?.data) {
    const buf = Buffer.from(row.data);
    try {
      const cacheDir = getPersistentMediaDir();
      fs.mkdirSync(cacheDir, { recursive: true });
      fs.writeFileSync(path.join(cacheDir, safeName), buf);
    } catch {
      // Ignore cache write errors
    }
    return { buffer: buf, mimeType: row.mime_type || mimeType };
  }

  return null;
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );
}

/**
 * Uploads image/video buffer directly to Cloudinary via signed REST API (no extra npm packages)
 * so media remains permanently reachable on public HTTPS CDN across Render sleeps and redeploys.
 */
export async function uploadToCloudinary(
  buffer: Buffer,
  filename: string,
  resourceType: "image" | "video"
): Promise<string | null> {
  if (!isCloudinaryConfigured()) return null;

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY!.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET!.trim();

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "realty-cmo";
  const publicId = path.basename(filename, path.extname(filename));

  // Cloudinary signature requires alphabetical parameter sorting
  const toSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(toSign).digest("hex");

  const mime = MIME_MAP[path.extname(filename).toLowerCase()] || "application/octet-stream";
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buffer)], { type: mime }), filename);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("public_id", publicId);
  form.append("signature", signature);

  try {
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`,
      { method: "POST", body: form }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { secure_url?: string };
    return data.secure_url?.startsWith("https://") ? data.secure_url : null;
  } catch {
    return null;
  }
}
