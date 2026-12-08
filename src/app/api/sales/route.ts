import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, type SaleRecord } from "@/lib/db";
import { aggregateMonthlySales } from "@/lib/forecast";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = await getDb();
  const records = await db.queryAll<SaleRecord>(
    "SELECT * FROM sales_records WHERE user_id = ? ORDER BY month DESC, id DESC",
    [user.id]
  );

  const monthly = aggregateMonthlySales(records);

  let totalRevenueLakhs = 0;
  let flatUnits = 0;
  let plotUnits = 0;
  let flatRevenueLakhs = 0;
  let plotRevenueLakhs = 0;
  let totalEnquiries = 0;
  let totalSiteVisits = 0;
  let totalIgReach = 0;

  const channelMap = new Map<
    string,
    { channel: string; units: number; revenueLakhs: number; enquiries: number; igReach: number }
  >();

  for (const r of records) {
    totalRevenueLakhs += Number(r.revenue_lakhs);
    totalEnquiries += Number(r.enquiries);
    totalSiteVisits += Number(r.site_visits);
    totalIgReach += Number(r.ig_reach || 0);
    if (r.property_type === "flat") {
      flatUnits += Number(r.units_sold);
      flatRevenueLakhs += Number(r.revenue_lakhs);
    } else {
      plotUnits += Number(r.units_sold);
      plotRevenueLakhs += Number(r.revenue_lakhs);
    }

    const ch = channelMap.get(r.channel) || {
      channel: r.channel,
      units: 0,
      revenueLakhs: 0,
      enquiries: 0,
      igReach: 0,
    };
    ch.units += Number(r.units_sold);
    ch.revenueLakhs += Number(r.revenue_lakhs);
    ch.enquiries += Number(r.enquiries);
    ch.igReach += Number(r.ig_reach || 0);
    channelMap.set(r.channel, ch);
  }

  const totalUnits = flatUnits + plotUnits;
  const conversionPct =
    totalSiteVisits > 0 ? Math.round((totalUnits / totalSiteVisits) * 1000) / 10 : 0;

  const channels = Array.from(channelMap.values()).sort(
    (a, b) => b.revenueLakhs - a.revenueLakhs
  );

  return NextResponse.json({
    records,
    monthly,
    channels,
    kpis: {
      totalRevenueLakhs: Math.round(totalRevenueLakhs),
      totalUnits,
      flatUnits,
      plotUnits,
      flatRevenueLakhs: Math.round(flatRevenueLakhs),
      plotRevenueLakhs: Math.round(plotRevenueLakhs),
      totalEnquiries,
      totalSiteVisits,
      totalIgReach,
      conversionPct,
      topChannel: channels[0]?.channel || "Instagram Reels",
    },
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as {
    month?: string;
    property_type?: "flat" | "plot";
    property_title?: string;
    units_sold?: number;
    enquiries?: number;
    site_visits?: number;
    revenue_lakhs?: number;
    ig_reach?: number;
    ig_posts_count?: number;
    channel?: string;
  };

  const month = body.month && /^\d{4}-\d{2}$/.test(body.month) ? body.month : "2026-12";
  const pType = body.property_type === "plot" ? "plot" : "flat";
  const title = body.property_title?.trim() || (pType === "flat" ? "Flat Booking" : "Plot Booking");
  const units = Math.max(0, Number(body.units_sold) || 0);
  const enquiries = Math.max(0, Number(body.enquiries) || 0);
  const visits = Math.max(0, Number(body.site_visits) || 0);
  const revenue = Math.max(0, Number(body.revenue_lakhs) || 0);
  const igReach = Math.max(0, Number(body.ig_reach) || 0);
  const igPosts = Math.max(0, Number(body.ig_posts_count) || 1);
  const channel = body.channel?.trim() || "Instagram Reels";

  const db = await getDb();
  const newId = await db.insertReturningId(
    `INSERT INTO sales_records (user_id, month, property_type, property_title, units_sold, enquiries, site_visits, revenue_lakhs, ig_reach, ig_posts_count, channel)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [user.id, month, pType, title, units, enquiries, visits, revenue, igReach, igPosts, channel]
  );

  const created = await db.queryOne<SaleRecord>("SELECT * FROM sales_records WHERE id = ?", [
    newId,
  ]);
  return NextResponse.json({ record: created }, { status: 201 });
}
