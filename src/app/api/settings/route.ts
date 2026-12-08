import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, getSettings } from "@/lib/db";
import { getRequestOrigin, isMetaLiveConfigured } from "@/lib/instagram";

function buildSafeIntegrationsStatus(
  dialect: "postgres" | "sqlite",
  reqOrigin?: string
) {
  return {
    database:
      dialect === "postgres"
        ? "PostgreSQL Cloud Database Connected"
        : "Local Workspace Database Connected",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    meta: isMetaLiveConfigured(reqOrigin),
  };
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const reqOrigin = getRequestOrigin(req);
  const db = await getDb();
  const settings = await getSettings(user.id);

  return NextResponse.json(
    {
      settings,
      integrations: buildSafeIntegrationsStatus(db.dialect, reqOrigin),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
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
  }>;

  const db = await getDb();
  const upsertSql = `INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?)
     ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value`;

  const fields = [
    "business_name",
    "city",
    "instagram_handle",
    "target_audience",
  ] as const;

  for (const f of fields) {
    if (typeof body[f] === "string" && body[f]!.trim()) {
      await db.execute(upsertSql, [user.id, f, body[f]!.trim()]);
    }
  }

  const reqOrigin = getRequestOrigin(req);
  return NextResponse.json(
    {
      settings: await getSettings(user.id),
      integrations: buildSafeIntegrationsStatus(db.dialect, reqOrigin),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
