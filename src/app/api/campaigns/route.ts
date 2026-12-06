import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { processDueScheduledCampaigns } from "@/lib/instagram";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const proto = req.headers.get("x-forwarded-proto") || "https";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const reqOrigin = host ? `${proto}://${host}` : undefined;

  const autoPublishedCount = await processDueScheduledCampaigns(user.id, reqOrigin);

  const db = getDb();
  const campaigns = db
    .prepare("SELECT * FROM campaigns WHERE user_id = ? ORDER BY id DESC")
    .all(user.id);

  return NextResponse.json({ campaigns, autoPublishedCount });
}
