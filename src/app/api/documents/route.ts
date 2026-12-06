import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { extractDocumentText } from "@/lib/document-parser";
import { scanDocumentForMaliciousContent } from "@/lib/security-scanner";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const documents = db
    .prepare("SELECT * FROM documents WHERE user_id = ? ORDER BY id DESC")
    .all(user.id);
  return NextResponse.json({ documents });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const extracted = await extractDocumentText(file.name, buffer);
    const scan = scanDocumentForMaliciousContent(file.name, buffer, extracted);

    const db = getDb();
    const res = db
      .prepare(
        `INSERT INTO documents (user_id, filename, mime_type, size_bytes, scan_status, risk_score, scan_findings_json, extracted_text)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        user.id,
        file.name,
        file.type || "application/octet-stream",
        buffer.byteLength,
        scan.safe ? "safe" : "blocked",
        scan.riskScore,
        JSON.stringify(scan.findings),
        scan.sanitizedText
      );

    const doc = db.prepare("SELECT * FROM documents WHERE id = ?").get(res.lastInsertRowid);

    return NextResponse.json(
      {
        document: doc,
        scan,
        message: scan.safe
          ? "Document verified SAFE and added to AI CMO strategy memory."
          : "Malicious or suspicious content detected! Document was BLOCKED and quarantined from AI memory.",
      },
      { status: scan.safe ? 201 : 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process document." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const db = getDb();
  db.prepare("DELETE FROM documents WHERE id = ? AND user_id = ?").run(id, user.id);
  return NextResponse.json({ deleted: true });
}
