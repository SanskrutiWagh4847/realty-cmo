import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

const MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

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

  const candidates = [
    path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "generated", safeName),
    path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "uploads", safeName),
    path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "images", safeName),
  ];

  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    return NextResponse.json({ error: "Media file not found" }, { status: 404 });
  }

  const data = fs.readFileSync(found);
  return new NextResponse(data, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(data.byteLength),
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
