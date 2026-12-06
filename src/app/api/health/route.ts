import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { isMetaLiveConfigured } from "@/lib/instagram";

export async function GET() {
  const db = getDb();
  const counts = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM properties) AS properties,
        (SELECT COUNT(*) FROM sales_records) AS sales,
        (SELECT COUNT(*) FROM campaigns) AS campaigns,
        (SELECT COUNT(*) FROM documents WHERE scan_status = 'safe') AS safe_docs`
    )
    .get();

  return NextResponse.json({
    status: "ok",
    database: "sqlite (node:sqlite)",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    meta: isMetaLiveConfigured(),
    counts,
  });
}
