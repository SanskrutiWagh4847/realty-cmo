import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, type CampaignRecord } from "@/lib/db";
import { getRequestOrigin, processDueScheduledCampaigns } from "@/lib/instagram";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const reqOrigin = getRequestOrigin(req);

  const autoPublishedCount = await processDueScheduledCampaigns(user.id, reqOrigin);

  const db = await getDb();
  const campaigns = await db.queryAll<CampaignRecord>(
    "SELECT * FROM campaigns WHERE user_id = ? ORDER BY id DESC",
    [user.id]
  );

  return NextResponse.json({ campaigns, autoPublishedCount });
}
