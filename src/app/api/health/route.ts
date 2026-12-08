import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getRequestOrigin, isInstagramDemoMode, isMetaLiveConfigured } from "@/lib/instagram";

export async function GET(req: Request) {
  const db = await getDb();
  const row = await db.queryOne<{
    properties: number | string;
    sales: number | string;
    campaigns: number | string;
    safe_docs: number | string;
  }>(
    `SELECT
      (SELECT COUNT(*) FROM properties) AS properties,
      (SELECT COUNT(*) FROM sales_records) AS sales,
      (SELECT COUNT(*) FROM campaigns) AS campaigns,
      (SELECT COUNT(*) FROM documents WHERE scan_status = 'safe') AS safe_docs`
  );

  const reqOrigin = getRequestOrigin(req);

  return NextResponse.json(
    {
      status: "ok",
      database:
        db.dialect === "postgres" ? "postgresql (pg)" : "sqlite (node:sqlite)",
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      instagramDemoMode: isInstagramDemoMode(),
      meta: isMetaLiveConfigured(reqOrigin),
      counts: {
        properties: Number(row?.properties ?? 0),
        sales: Number(row?.sales ?? 0),
        campaigns: Number(row?.campaigns ?? 0),
        safe_docs: Number(row?.safe_docs ?? 0),
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
