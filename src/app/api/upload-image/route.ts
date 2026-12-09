import path from "node:path";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  isCloudinaryConfigured,
  MIME_MAP,
  saveMediaAsset,
  uploadToCloudinary,
} from "@/lib/media-storage";

const ALLOWED_IMG_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!ALLOWED_IMG_EXTS.has(ext)) {
      return NextResponse.json(
        { error: "Only .jpg, .jpeg, .png, and .webp property photos are allowed." },
        { status: 400 }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.byteLength > 8 * 1024 * 1024) {
      return NextResponse.json({ error: "Image must be under 8 MB." }, { status: 400 });
    }

    const filename = `prop-${Date.now()}${ext}`;
    const mime = MIME_MAP[ext] || "image/jpeg";
    await saveMediaAsset(filename, mime, buf, "uploads");

    let imageUrl = `/api/media/${filename}`;
    if (isCloudinaryConfigured()) {
      const cloudUrl = await uploadToCloudinary(buf, filename, "image");
      if (cloudUrl) imageUrl = cloudUrl;
    }

    return NextResponse.json({ url: imageUrl, imageUrl }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Image upload failed." },
      { status: 500 }
    );
  }
}
