import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, type DocumentRecord } from "@/lib/db";
import { extractDocumentText } from "@/lib/document-parser";
import { deleteDocumentRagChunks, indexSafeDocument, syncWorkspaceRagIndex } from "@/lib/rag";
import { scanDocumentForMaliciousContent } from "@/lib/security-scanner";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = await getDb();
  const documents = await db.queryAll<DocumentRecord>(
    "SELECT * FROM documents WHERE user_id = ? ORDER BY id DESC",
    [user.id]
  );
  const chunkCountRow = await db.queryOne<{ c: number | string }>(
    "SELECT COUNT(*) as c FROM rag_chunks WHERE user_id = ? AND source_type = 'document'",
    [user.id]
  );
  return NextResponse.json({ documents, indexedDocChunks: Number(chunkCountRow?.c ?? 0) });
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

    const db = await getDb();
    const newId = await db.insertReturningId(
      `INSERT INTO documents (user_id, filename, mime_type, size_bytes, scan_status, risk_score, scan_findings_json, extracted_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id,
        file.name,
        file.type || "application/octet-stream",
        buffer.byteLength,
        scan.safe ? "safe" : "blocked",
        scan.riskScore,
        JSON.stringify(scan.findings),
        scan.sanitizedText,
      ]
    );

    const doc = await db.queryOne<DocumentRecord>("SELECT * FROM documents WHERE id = ?", [newId]);
    let chunksIndexed = 0;
    if (doc && scan.safe) {
      chunksIndexed = await indexSafeDocument(db, user.id, doc);
      await syncWorkspaceRagIndex(db, user.id);
    }

    const extractedChars = doc?.extracted_text?.trim().length ?? 0;
    return NextResponse.json(
      {
        document: doc,
        scan,
        chunksIndexed,
        extractedChars,
        message: !scan.safe
          ? "Unsafe or suspicious content detected! File blocked and excluded from AI memory."
          : extractedChars > 0
          ? `Verified safe and ready (${extractedChars.toLocaleString()} characters indexed). You can now ask for summaries or any details from "${file.name}".`
          : `Verified safe, though "${file.name}" appears to have little or no selectable text (try a text-based PDF/DOCX/TXT if scanned).`,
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
  const db = await getDb();
  await deleteDocumentRagChunks(db, user.id, id);
  await db.execute("DELETE FROM documents WHERE id = ? AND user_id = ?", [id, user.id]);
  return NextResponse.json({ deleted: true });
}
