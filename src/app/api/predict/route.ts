import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, type CampaignRecord, type SaleRecord } from "@/lib/db";
import { computeSalesForecast } from "@/lib/forecast";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const horizon = Math.min(9, Math.max(3, Number(searchParams.get("horizon")) || 3));
  const reachParam = Number(searchParams.get("reach"));
  const plannedReach = reachParam > 0 ? Math.min(500000, Math.max(5000, reachParam)) : undefined;

  const db = await getDb();
  const [records, campaigns] = await Promise.all([
    db.queryAll<SaleRecord>(
      "SELECT * FROM sales_records WHERE user_id = ? ORDER BY month ASC",
      [user.id]
    ),
    db.queryAll<CampaignRecord>(
      "SELECT * FROM campaigns WHERE user_id = ? ORDER BY id DESC",
      [user.id]
    ),
  ]);

  const summary = computeSalesForecast(records, horizon, plannedReach, campaigns);
  return NextResponse.json(summary, { headers: { "Cache-Control": "no-store" } });
}
