import type {
  CampaignRecord,
  DbClient,
  DocumentRecord,
  PropertyRecord,
  RagChunkRecord,
  SaleRecord,
} from "./db";

export interface RetrievedRagChunk {
  id: number;
  sourceType: "document" | "property" | "sales" | "campaign";
  sourceId: number;
  sourceTitle: string;
  chunkIndex: number;
  content: string;
  score: number;
  snippet: string;
}

export interface RagRetrievalResult {
  chunks: RetrievedRagChunk[];
  stats: {
    totalChunks: number;
    docChunks: number;
    businessChunks: number;
    usedVector: boolean;
  };
}

const STOP_WORDS = new Set([
  "the", "is", "are", "was", "were", "and", "or", "for", "with", "that", "this",
  "from", "our", "your", "what", "how", "can", "you", "for", "about", "into",
  "will", "have", "has", "all", "based", "give", "make", "tell", "create", "best",
]);

const DOMAIN_SYNONYMS: Record<string, string[]> = {
  flat: ["flats", "apartment", "2bhk", "3bhk", "bhk", "residency", "suites"],
  plot: ["plots", "land", "na", "7/12", "villa", "layout", "pmrda"],
  instagram: ["ig", "reel", "reels", "post", "posts", "reach", "likes", "comments", "hashtag"],
  sales: ["revenue", "units", "sold", "bookings", "enquiries", "visits", "conversion", "funnel"],
  predict: ["prediction", "forecast", "trend", "projection", "growth"],
  price: ["pricing", "lakhs", "budget", "offer", "token", "discount"],
  audience: ["buyer", "buyers", "segment", "targeting", "persona", "investor", "it"],
  calendar: ["plan", "schedule", "weekly", "monthly", "content", "campaign"],
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9₹/\s-]+/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function expandTokens(tokens: string[]): string[] {
  const expanded = new Set(tokens);
  for (const t of tokens) {
    for (const [root, list] of Object.entries(DOMAIN_SYNONYMS)) {
      if (t === root || list.includes(t)) {
        expanded.add(root);
        for (const s of list) expanded.add(s);
      }
    }
  }
  return Array.from(expanded);
}

/**
 * Splits text cleanly along paragraph/sentence boundaries with overlap so uploaded PDFs/CSVs retain full context.
 */
export function chunkText(text: string, maxChars = 680, overlap = 120): string[] {
  const normalized = (text || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const paragraphs = normalized.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let buffer = "";

  const pushWithOverlap = (piece: string) => {
    chunks.push(piece);
    const tail = piece.slice(Math.max(0, piece.length - overlap)).trim();
    return tail;
  };

  for (const para of paragraphs) {
    if (buffer && buffer.length + para.length + 2 > maxChars) {
      const carry = pushWithOverlap(buffer);
      buffer = carry ? `${carry}\n${para}` : para;
      if (buffer.length > maxChars) {
        // Hard wrap extra-long single paragraphs
        let start = 0;
        while (start < buffer.length) {
          const slice = buffer.slice(start, start + maxChars);
          chunks.push(slice.trim());
          if (start + maxChars >= buffer.length) break;
          start += Math.max(100, maxChars - overlap);
        }
        buffer = "";
      }
    } else if (!buffer && para.length > maxChars) {
      let start = 0;
      while (start < para.length) {
        chunks.push(para.slice(start, start + maxChars).trim());
        if (start + maxChars >= para.length) break;
        start += Math.max(100, maxChars - overlap);
      }
      buffer = "";
    } else {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    }
  }

  if (buffer.trim()) {
    chunks.push(buffer.trim());
  }

  return chunks.filter((c) => c.length > 0);
}

async function embedTextWithGemini(text: string): Promise<number[] | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || !text.trim()) return null;

  const models = ["text-embedding-004", "gemini-embedding-001"];
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${encodeURIComponent(
        apiKey
      )}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          content: { parts: [{ text: text.slice(0, 2000) }] },
        }),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { embedding?: { values?: number[] } };
      if (Array.isArray(json.embedding?.values) && json.embedding.values.length > 0) {
        return json.embedding.values;
      }
    } catch {
      // Fall back gracefully to hybrid lexical retrieval
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom > 0 ? Math.max(0, dot / denom) : 0;
}

function computeLexicalScore(
  rawQuery: string,
  baseTokens: string[],
  expandedTokens: string[],
  content: string,
  title: string
): number {
  const lowerContent = content.toLowerCase();
  const lowerTitle = title.toLowerCase();
  const contentTokens = tokenize(content);
  const tfMap = new Map<string, number>();
  for (const tok of contentTokens) {
    tfMap.set(tok, (tfMap.get(tok) || 0) + 1);
  }

  let score = 0;
  let exactHits = 0;
  for (const tok of baseTokens) {
    const tf = tfMap.get(tok) || 0;
    if (tf > 0) {
      exactHits++;
      score += (tf / (tf + 1.4)) * 2.2;
    } else if (lowerContent.includes(tok)) {
      exactHits++;
      score += 1.2;
    }
    if (lowerTitle.includes(tok)) {
      score += 1.4;
    }
  }

  for (const syn of expandedTokens) {
    if (baseTokens.includes(syn)) continue;
    const tf = tfMap.get(syn) || 0;
    if (tf > 0 || lowerContent.includes(syn)) {
      score += 0.55;
    }
  }

  if (baseTokens.length > 1) {
    score += (exactHits / baseTokens.length) * 1.5;
  }
  const cleanQ = rawQuery.trim().toLowerCase();
  if (cleanQ.length >= 6 && lowerContent.includes(cleanQ)) {
    score += 2.5;
  }

  return score;
}

export async function deleteDocumentRagChunks(db: DbClient, userId: number, docId: number) {
  await db.execute(
    "DELETE FROM rag_chunks WHERE user_id = ? AND source_type = 'document' AND source_id = ?",
    [userId, docId]
  );
}

export async function indexSafeDocument(
  db: DbClient,
  userId: number,
  doc: Pick<DocumentRecord, "id" | "filename" | "scan_status" | "extracted_text">
): Promise<number> {
  await deleteDocumentRagChunks(db, userId, doc.id);
  if (doc.scan_status !== "safe" || !doc.extracted_text?.trim()) return 0;

  const chunks = chunkText(doc.extracted_text, 680, 120);
  let inserted = 0;
  for (let i = 0; i < chunks.length; i++) {
    const piece = chunks[i];
    const keywords = tokenize(piece).slice(0, 24).join(" ");
    const vec = i < 10 ? await embedTextWithGemini(`${doc.filename}\n${piece}`) : null;
    await db.execute(
      `INSERT INTO rag_chunks (user_id, source_type, source_id, source_title, chunk_index, content, keywords, embedding_json)
       VALUES (?, 'document', ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        doc.id,
        doc.filename,
        i,
        piece,
        keywords,
        vec ? JSON.stringify(vec) : "",
      ]
    );
    inserted++;
  }
  return inserted;
}

/**
 * Keeps RAG knowledge chunks synchronized with safe documents, property inventory, sales records, and live IG campaigns.
 */
export async function syncWorkspaceRagIndex(db: DbClient, userId: number) {
  // 1. Index any safe documents not yet present in rag_chunks
  const safeDocs = await db.queryAll<DocumentRecord>(
    "SELECT * FROM documents WHERE user_id = ? AND scan_status = 'safe' ORDER BY id ASC",
    [userId]
  );
  const existingDocRows = await db.queryAll<{ source_id: number | string }>(
    "SELECT DISTINCT source_id FROM rag_chunks WHERE user_id = ? AND source_type = 'document'",
    [userId]
  );
  const indexedDocIds = new Set(existingDocRows.map((r) => Number(r.source_id)));
  for (const doc of safeDocs) {
    if (!indexedDocIds.has(doc.id)) {
      await indexSafeDocument(db, userId, doc);
    }
  }

  // 2. Refresh live structured business chunks (properties, sales, campaigns)
  await db.execute(
    "DELETE FROM rag_chunks WHERE user_id = ? AND source_type IN ('property', 'sales', 'campaign')",
    [userId]
  );

  const properties = await db.queryAll<PropertyRecord>(
    "SELECT * FROM properties WHERE user_id = ? ORDER BY id DESC",
    [userId]
  );
  for (const p of properties) {
    const content = `Property Inventory: ${p.title} (${p.property_type.toUpperCase()}) at ${p.location}. Area: ${p.area_sqft} sq.ft, Starting Price: ₹${p.price_lakhs} Lakhs, Status: ${p.status}. Highlights: ${p.highlights}.`;
    await db.execute(
      `INSERT INTO rag_chunks (user_id, source_type, source_id, source_title, chunk_index, content, keywords, embedding_json)
       VALUES (?, 'property', ?, ?, 0, ?, ?, '')`,
      [userId, p.id, p.title, content, tokenize(content).join(" ")]
    );
  }

  const sales = await db.queryAll<SaleRecord>(
    "SELECT * FROM sales_records WHERE user_id = ? ORDER BY month ASC, id ASC",
    [userId]
  );
  if (sales.length > 0) {
    const byMonth = new Map<string, SaleRecord[]>();
    for (const s of sales) {
      const list = byMonth.get(s.month) || [];
      list.push(s);
      byMonth.set(s.month, list);
    }
    let idx = 0;
    for (const [m, rows] of Array.from(byMonth.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
      const units = rows.reduce((a, r) => a + Number(r.units_sold), 0);
      const rev = rows.reduce((a, r) => a + Number(r.revenue_lakhs), 0);
      const reach = rows.reduce((a, r) => a + Number(r.ig_reach || 0), 0);
      const enq = rows.reduce((a, r) => a + Number(r.enquiries), 0);
      const visits = rows.reduce((a, r) => a + Number(r.site_visits), 0);
      const breakdown = rows
        .map(
          (r) =>
            `${r.property_title} (${r.property_type}, ${r.channel}): ${r.units_sold} units, ₹${r.revenue_lakhs}L, IG Reach=${r.ig_reach}`
        )
        .join("; ");
      const content = `Monthly Sales Record (${m}): Total ${units} units sold, ₹${Math.round(
        rev
      )}L revenue, ${enq} enquiries, ${visits} site visits, ${reach} IG Reach. Details: ${breakdown}.`;
      await db.execute(
        `INSERT INTO rag_chunks (user_id, source_type, source_id, source_title, chunk_index, content, keywords, embedding_json)
         VALUES (?, 'sales', ?, ?, ?, ?, ?, '')`,
        [userId, idx + 1, `Sales Summary ${m}`, idx, content, tokenize(content).join(" ")]
      );
      idx++;
    }
  }

  const campaigns = await db.queryAll<CampaignRecord>(
    "SELECT * FROM campaigns WHERE user_id = ? ORDER BY id DESC LIMIT 20",
    [userId]
  );
  for (const c of campaigns) {
    const content = `Instagram ${c.content_type.toUpperCase()} Campaign "${c.property_title}" (${c.property_type}): Status=${c.status} (${c.publish_mode || "draft"}), Headline="${c.headline}", Goal="${c.goal}", CTA="${c.cta}". Live Insights: IG Reach=${c.ig_reach || 0}, Likes=${c.ig_likes || 0}, Comments=${c.ig_comments || 0}.`;
    await db.execute(
      `INSERT INTO rag_chunks (user_id, source_type, source_id, source_title, chunk_index, content, keywords, embedding_json)
       VALUES (?, 'campaign', ?, ?, 0, ?, ?, '')`,
      [userId, c.id, `${c.content_type.toUpperCase()}: ${c.property_title}`, content, tokenize(content).join(" ")]
    );
  }
}

export async function retrieveRagContext(
  db: DbClient,
  userId: number,
  query: string,
  topK = 8
): Promise<RagRetrievalResult> {
  await syncWorkspaceRagIndex(db, userId);

  const allChunks = await db.queryAll<RagChunkRecord>(
    "SELECT * FROM rag_chunks WHERE user_id = ? ORDER BY id ASC",
    [userId]
  );

  const docChunksCount = allChunks.filter((c) => c.source_type === "document").length;
  const businessChunksCount = allChunks.length - docChunksCount;

  if (allChunks.length === 0) {
    return {
      chunks: [],
      stats: { totalChunks: 0, docChunks: 0, businessChunks: 0, usedVector: false },
    };
  }

  const baseTokens = tokenize(query);
  const expandedTokens = expandTokens(baseTokens);

  const hasEmbeddings = allChunks.some((c) => c.embedding_json && c.embedding_json.startsWith("["));
  const queryVec = hasEmbeddings ? await embedTextWithGemini(query) : null;

  const scored = allChunks.map((chunk) => {
    const lexRaw = computeLexicalScore(
      query,
      baseTokens,
      expandedTokens,
      chunk.content,
      chunk.source_title
    );
    const lexNorm = Math.min(1, lexRaw / 6.5);

    let vecSim = 0;
    if (queryVec && chunk.embedding_json && chunk.embedding_json.startsWith("[")) {
      try {
        const parsed = JSON.parse(chunk.embedding_json) as number[];
        vecSim = cosineSimilarity(queryVec, parsed);
      } catch {
        vecSim = 0;
      }
    }

    // Slight freshness boost for safe documents + hybrid vector/lexical blend
    const sourceBonus = chunk.source_type === "document" ? 0.08 : 0.03;
    const score =
      queryVec && vecSim > 0
        ? Math.round((0.55 * vecSim + 0.45 * lexNorm + sourceBonus) * 1000) / 1000
        : Math.round((lexNorm + sourceBonus) * 1000) / 1000;

    const snippet = chunk.content.replace(/\s+/g, " ").slice(0, 170);
    return {
      id: chunk.id,
      sourceType: chunk.source_type,
      sourceId: chunk.source_id,
      sourceTitle: chunk.source_title,
      chunkIndex: chunk.chunk_index,
      content: chunk.content,
      score,
      snippet: snippet.length < chunk.content.length ? `${snippet}...` : snippet,
    } satisfies RetrievedRagChunk;
  });

  scored.sort((a, b) => b.score - a.score);

  const isDocIntent =
    /\b(pdf|doc|document|documents|file|brochure|upload|uploaded|summary|summarize|summarise|overview|extract|read|explain|key points)\b/i.test(
      query
    );

  // Ensure diversity: when user asks about an uploaded PDF/document or summary, include sequential chunks of the latest safe docs first
  const picked: RetrievedRagChunk[] = [];
  const seenIds = new Set<number>();

  if (isDocIntent) {
    const docChunks = scored
      .filter((s) => s.sourceType === "document")
      .sort((a, b) => b.sourceId - a.sourceId || a.chunkIndex - b.chunkIndex);
    for (const item of docChunks.slice(0, Math.min(6, topK))) {
      picked.push(item);
      seenIds.add(item.id);
    }
  } else {
    for (const item of scored.filter((s) => s.sourceType === "document").slice(0, Math.ceil(topK / 2))) {
      picked.push(item);
      seenIds.add(item.id);
    }
  }

  for (const item of scored) {
    if (picked.length >= topK) break;
    if (!seenIds.has(item.id)) {
      picked.push(item);
      seenIds.add(item.id);
    }
  }

  return {
    chunks: picked,
    stats: {
      totalChunks: allChunks.length,
      docChunks: docChunksCount,
      businessChunks: businessChunksCount,
      usedVector: Boolean(queryVec),
    },
  };
}
