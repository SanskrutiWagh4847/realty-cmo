import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  getDb,
  getSettings,
  type ChatMessageRecord,
  type DocumentRecord,
  type PropertyRecord,
  type SaleRecord,
} from "@/lib/db";
import { generateStrategyChatReply } from "@/lib/gemini";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const messages = db
    .prepare("SELECT * FROM chat_messages WHERE user_id = ? ORDER BY id ASC")
    .all(user.id);
  return NextResponse.json({ messages });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as { message?: string };
  const userText = body.message?.trim();
  if (!userText) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }

  const db = getDb();
  const priorMessages = db
    .prepare("SELECT role, content FROM chat_messages WHERE user_id = ? ORDER BY id DESC LIMIT 10")
    .all(user.id)
    .reverse() as unknown as Array<Pick<ChatMessageRecord, "role" | "content">>;

  db.prepare(
    "INSERT INTO chat_messages (user_id, role, content, used_docs_json, ai_source) VALUES (?, 'user', ?, '[]', 'template')"
  ).run(user.id, userText);

  const settings = getSettings(user.id);
  const properties = db
    .prepare("SELECT * FROM properties WHERE user_id = ?")
    .all(user.id) as unknown as PropertyRecord[];
  const sales = db
    .prepare("SELECT * FROM sales_records WHERE user_id = ? ORDER BY month DESC LIMIT 8")
    .all(user.id) as unknown as SaleRecord[];
  const safeDocs = db
    .prepare(
      "SELECT * FROM documents WHERE user_id = ? AND scan_status = 'safe' ORDER BY id DESC LIMIT 5"
    )
    .all(user.id) as unknown as DocumentRecord[];

  const propertiesSummary = properties
    .map(
      (p) =>
        `- ${p.title} (${p.property_type.toUpperCase()}) in ${p.location}: ${p.area_sqft} sq.ft, ₹${p.price_lakhs}L, status=${p.status}, highlights=${p.highlights}`
    )
    .join("\n");

  const salesSummary = sales
    .map(
      (s) =>
        `- ${s.month}: ${s.property_type.toUpperCase()} "${s.property_title}" sold ${s.units_sold} units (₹${s.revenue_lakhs}L, IG Reach=${s.ig_reach}) via ${s.channel}`
    )
    .join("\n");

  const safeDocsContext = safeDocs
    .map((d) => `[Document: ${d.filename}]\n${d.extracted_text.slice(0, 2500)}`)
    .join("\n\n");

  const { reply, aiSource } = await generateStrategyChatReply({
    userQuestion: userText,
    history: priorMessages,
    settings,
    propertiesSummary,
    salesSummary,
    safeDocsContext,
  });

  const usedDocNames = safeDocs.map((d) => d.filename);
  const res = db
    .prepare(
      "INSERT INTO chat_messages (user_id, role, content, used_docs_json, ai_source) VALUES (?, 'assistant', ?, ?, ?)"
    )
    .run(user.id, reply, JSON.stringify(usedDocNames), aiSource);

  const assistantMsg = db
    .prepare("SELECT * FROM chat_messages WHERE id = ?")
    .get(res.lastInsertRowid);

  return NextResponse.json({ message: assistantMsg });
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getDb();
  db.prepare("DELETE FROM chat_messages WHERE user_id = ?").run(user.id);
  return NextResponse.json({ cleared: true });
}
