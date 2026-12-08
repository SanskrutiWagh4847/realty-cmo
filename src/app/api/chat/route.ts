import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  getDb,
  getSettings,
  type CampaignRecord,
  type ChatMessageRecord,
  type DocumentRecord,
  type PropertyRecord,
  type SaleRecord,
} from "@/lib/db";
import { computeSalesForecast } from "@/lib/forecast";
import { generateStrategyChatReply } from "@/lib/gemini";
import { retrieveRagContext, syncWorkspaceRagIndex } from "@/lib/rag";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = await getDb();
  await syncWorkspaceRagIndex(db, user.id);
  const [messages, chunkCounts] = await Promise.all([
    db.queryAll<ChatMessageRecord>(
      "SELECT * FROM chat_messages WHERE user_id = ? ORDER BY id ASC",
      [user.id]
    ),
    db.queryOne<{ total: number | string; docs: number | string }>(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN source_type = 'document' THEN 1 ELSE 0 END) AS docs
       FROM rag_chunks WHERE user_id = ?`,
      [user.id]
    ),
  ]);
  return NextResponse.json({
    messages,
    ragStats: {
      totalChunks: Number(chunkCounts?.total ?? 0),
      docChunks: Number(chunkCounts?.docs ?? 0),
    },
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as { message?: string };
  const userText = body.message?.trim();
  if (!userText) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }

  const db = await getDb();
  const priorMessages = (
    await db.queryAll<Pick<ChatMessageRecord, "role" | "content">>(
      "SELECT role, content FROM chat_messages WHERE user_id = ? ORDER BY id DESC LIMIT 10",
      [user.id]
    )
  ).reverse();

  await db.execute(
    "INSERT INTO chat_messages (user_id, role, content, used_docs_json, ai_source) VALUES (?, 'user', ?, '[]', 'template')",
    [user.id, userText]
  );

  const settings = await getSettings(user.id);
  const properties = await db.queryAll<PropertyRecord>(
    "SELECT * FROM properties WHERE user_id = ? ORDER BY id DESC",
    [user.id]
  );
  const allSales = await db.queryAll<SaleRecord>(
    "SELECT * FROM sales_records WHERE user_id = ? ORDER BY month ASC, id ASC",
    [user.id]
  );
  const campaigns = await db.queryAll<CampaignRecord>(
    "SELECT * FROM campaigns WHERE user_id = ? ORDER BY id DESC LIMIT 12",
    [user.id]
  );
  const safeDocs = await db.queryAll<DocumentRecord>(
    "SELECT * FROM documents WHERE user_id = ? AND scan_status = 'safe' ORDER BY id DESC LIMIT 5",
    [user.id]
  );

  const propertiesSummary = properties
    .map(
      (p) =>
        `- ${p.title} (${p.property_type.toUpperCase()}) in ${p.location}: ${p.area_sqft} sq.ft, ₹${p.price_lakhs}L, status=${p.status}, highlights=${p.highlights}`
    )
    .join("\n");

  // Aggregate channel totals + recent monthly records
  const chTotals = new Map<string, { units: number; rev: number; reach: number }>();
  for (const s of allSales) {
    const cur = chTotals.get(s.channel) || { units: 0, rev: 0, reach: 0 };
    cur.units += Number(s.units_sold);
    cur.rev += Number(s.revenue_lakhs);
    cur.reach += Number(s.ig_reach || 0);
    chTotals.set(s.channel, cur);
  }
  const channelSummary = Array.from(chTotals.entries())
    .sort((a, b) => b[1].rev - a[1].rev)
    .map(([ch, v]) => `  • ${ch}: ${v.units} units, ₹${Math.round(v.rev)}L, IG Reach=${v.reach}`)
    .join("\n");

  const recentSalesLines = allSales
    .slice(-10)
    .reverse()
    .map(
      (s) =>
        `- ${s.month}: ${s.property_type.toUpperCase()} "${s.property_title}" sold ${s.units_sold} units (₹${s.revenue_lakhs}L, Enquiries=${s.enquiries}, Visits=${s.site_visits}, IG Reach=${s.ig_reach}) via ${s.channel}`
    )
    .join("\n");

  const salesSummary = `${recentSalesLines}\nChannel Totals:\n${channelSummary}`;

  const fc = computeSalesForecast(allSales, 3, undefined, campaigns);
  const forecastSummary = fc.hasEnoughData
    ? `${fc.modelBasis}\nNext Quarter Projection: ${fc.nextQuarterUnits} units (₹${fc.nextQuarterRevenueLakhs}L). Funnel: Reach→Enquiry=${fc.reachToEnquiryPct}%, Enquiry→Visit=${fc.enquiryToVisitPct}%, Visit→Booking=${fc.visitToBookingPct}%. Tracked Live IG Insights: ${fc.postInsights.totalTrackedReach} reach, ${fc.postInsights.totalTrackedLikes} likes, ${fc.postInsights.totalTrackedComments} comments. Recommendation: ${fc.recommendedMix}`
    : fc.dataWarning || "Insufficient historical data for regression.";

  const campaignsSummary = campaigns
    .map(
      (c) =>
        `- [${c.status.toUpperCase()} | ${c.content_type.toUpperCase()}] ${c.property_title}: "${c.headline}" (${c.publish_mode || "draft"}, IG Likes=${c.ig_likes || 0}, Comments=${c.ig_comments || 0}, Reach=${c.ig_reach || 0})`
    )
    .join("\n");

  const safeDocsContext = safeDocs
    .map((d, idx) => `[Document: ${d.filename}]\n${d.extracted_text.slice(0, idx === 0 ? 6000 : 2500)}`)
    .join("\n\n");

  const rag = await retrieveRagContext(db, user.id, userText, 10);
  const ragContextText = rag.chunks
    .map(
      (c, i) =>
        `[Source #${i + 1} | ${c.sourceType.toUpperCase()} | ${c.sourceTitle}]\n${c.content}`
    )
    .join("\n\n");

  const { reply, aiSource } = await generateStrategyChatReply({
    userQuestion: userText,
    history: priorMessages,
    settings,
    propertiesSummary,
    salesSummary,
    campaignsSummary,
    forecastSummary,
    safeDocsContext,
    ragContext: ragContextText,
  });

  const citations = rag.chunks.map((c) => ({
    title: c.sourceTitle,
    sourceType: c.sourceType,
    score: c.score,
    snippet: c.snippet,
  }));
  const newId = await db.insertReturningId(
    "INSERT INTO chat_messages (user_id, role, content, used_docs_json, ai_source) VALUES (?, 'assistant', ?, ?, ?)",
    [user.id, reply, JSON.stringify(citations), aiSource]
  );

  const assistantMsg = await db.queryOne<ChatMessageRecord>(
    "SELECT * FROM chat_messages WHERE id = ?",
    [newId]
  );

  return NextResponse.json({ message: assistantMsg, ragStats: rag.stats });
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = await getDb();
  await db.execute("DELETE FROM chat_messages WHERE user_id = ?", [user.id]);
  return NextResponse.json({ cleared: true });
}
