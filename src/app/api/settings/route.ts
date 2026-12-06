import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, getSettings } from "@/lib/db";
import { isMetaLiveConfigured } from "@/lib/instagram";

function maskSecret(val?: string): string | null {
  const s = val?.trim();
  if (!s) return null;
  if (s.length <= 8) return "••••";
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

function updateEnvLocal(updates: Record<string, string>) {
  const envPath = path.join(/*turbopackIgnore: true*/ process.cwd(), ".env.local");
  const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  const lines = existing.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const map = new Map<string, string>();
  for (const line of lines) {
    const idx = line.indexOf("=");
    if (idx > 0) {
      map.set(line.slice(0, idx).trim(), line.slice(idx + 1).trim());
    }
  }
  for (const [k, v] of Object.entries(updates)) {
    map.set(k, v);
    process.env[k] = v;
  }
  const out = Array.from(map.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  fs.writeFileSync(envPath, out + "\n", "utf8");
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const proto = req.headers.get("x-forwarded-proto") || "https";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const reqOrigin = host ? `${proto}://${host}` : undefined;

  const settings = getSettings(user.id);
  return NextResponse.json({
    settings,
    integrations: {
      database: "SQLite (./data/realty-cmo.db)",
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      geminiKeyMasked: maskSecret(process.env.GEMINI_API_KEY),
      geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      meta: isMetaLiveConfigured(reqOrigin),
    },
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as Partial<{
    business_name: string;
    city: string;
    instagram_handle: string;
    whatsapp_number: string;
    target_audience: string;
    geminiApiKey: string;
    metaAccessToken: string;
    metaIgUserId: string;
    publicBaseUrl: string;
    instagramDemoMode: boolean;
  }>;

  const db = getDb();
  const upsert = db.prepare(
    `INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?)
     ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value`
  );

  const fields = [
    "business_name",
    "city",
    "instagram_handle",
    "whatsapp_number",
    "target_audience",
  ] as const;

  for (const f of fields) {
    if (typeof body[f] === "string" && body[f]!.trim()) {
      upsert.run(user.id, f, body[f]!.trim());
    }
  }

  const envUpdates: Record<string, string> = {};
  if (body.geminiApiKey?.trim()) envUpdates.GEMINI_API_KEY = body.geminiApiKey.trim();
  if (body.metaAccessToken?.trim()) envUpdates.META_ACCESS_TOKEN = body.metaAccessToken.trim();
  if (body.metaIgUserId?.trim()) envUpdates.META_IG_USER_ID = body.metaIgUserId.trim();
  if (body.publicBaseUrl?.trim()) envUpdates.PUBLIC_BASE_URL = body.publicBaseUrl.trim();
  if (typeof body.instagramDemoMode === "boolean") {
    envUpdates.INSTAGRAM_DEMO_MODE = body.instagramDemoMode ? "true" : "false";
  }

  if (Object.keys(envUpdates).length > 0) {
    updateEnvLocal(envUpdates);
  }

  return NextResponse.json({
    settings: getSettings(user.id),
    integrations: {
      database: "SQLite (./data/realty-cmo.db)",
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      geminiKeyMasked: maskSecret(process.env.GEMINI_API_KEY),
      geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      meta: isMetaLiveConfigured(),
    },
  });
}
