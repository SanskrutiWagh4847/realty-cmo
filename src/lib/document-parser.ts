import path from "node:path";
import zlib from "node:zlib";
import JSZip from "jszip";

function decodePdfLiteral(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = raw[i + 1];
    if (!next) break;
    i++;
    if (next === "n") out += "\n";
    else if (next === "r") out += "\r";
    else if (next === "t") out += "\t";
    else if (next === "b") out += "\b";
    else if (next === "f") out += "\f";
    else if (next === "(" || next === ")" || next === "\\") out += next;
    else if (next >= "0" && next <= "7") {
      let oct = next;
      if (raw[i + 1] >= "0" && raw[i + 1] <= "7") oct += raw[++i];
      if (raw[i + 1] >= "0" && raw[i + 1] <= "7") oct += raw[++i];
      out += String.fromCharCode(parseInt(oct, 8));
    } else if (next === "\r" || next === "\n") {
      if (next === "\r" && raw[i + 1] === "\n") i++;
    } else {
      out += next;
    }
  }
  return out;
}

function decodePdfHex(hexRaw: string): string {
  const hex = hexRaw.replace(/\s+/g, "");
  if (hex.length < 2) return "";
  const bytes: number[] = [];
  for (let i = 0; i + 1 < hex.length; i += 2) {
    const val = parseInt(hex.slice(i, i + 2), 16);
    if (!Number.isNaN(val)) bytes.push(val);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    // UTF-16BE
    let out = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      const code = (bytes[i] << 8) | bytes[i + 1];
      if (code >= 32 || code === 10 || code === 9) out += String.fromCharCode(code);
    }
    return out;
  }
  return bytes
    .filter((b) => b === 10 || b === 13 || b === 9 || (b >= 32 && b <= 126))
    .map((b) => String.fromCharCode(b))
    .join("");
}

function extractTextFromPdfStream(streamText: string): string {
  const pieces: string[] = [];
  let i = 0;
  const len = streamText.length;

  while (i < len) {
    const ch = streamText[i];

    // Skip PDF comments
    if (ch === "%") {
      while (i < len && streamText[i] !== "\n" && streamText[i] !== "\r") i++;
      continue;
    }

    // Literal string (...)
    if (ch === "(") {
      let depth = 1;
      let start = i + 1;
      let cur = "";
      i++;
      while (i < len && depth > 0) {
        const c = streamText[i];
        if (c === "\\") {
          cur += streamText.slice(start, i) + c + (streamText[i + 1] || "");
          i += 2;
          start = i;
          continue;
        }
        if (c === "(") depth++;
        else if (c === ")") depth--;
        if (depth === 0) {
          cur += streamText.slice(start, i);
          i++;
          break;
        }
        i++;
      }
      const decoded = decodePdfLiteral(cur).replace(/[^\x20-\x7E\n\t₹]/g, " ");
      if (decoded.trim()) pieces.push(decoded);
      continue;
    }

    // Hex string <...> (not dictionary <<...>>)
    if (ch === "<" && streamText[i + 1] !== "<") {
      const closeIdx = streamText.indexOf(">", i + 1);
      if (closeIdx > i + 1 && closeIdx - i < 2000) {
        const hexBody = streamText.slice(i + 1, closeIdx);
        if (/^[0-9a-fA-F\s]+$/.test(hexBody)) {
          const decoded = decodePdfHex(hexBody);
          if (decoded.trim()) pieces.push(decoded);
        }
        i = closeIdx + 1;
        continue;
      }
    }

    // Add spacing/linebreaks around common text-positioning operators
    if (
      (ch === "T" &&
        (streamText[i + 1] === "d" ||
          streamText[i + 1] === "D" ||
          streamText[i + 1] === "*" ||
          streamText[i + 1] === "m")) ||
      ch === "\n"
    ) {
      pieces.push(" ");
    }
    i++;
  }

  return pieces
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function extractPdfViaStreams(buffer: Buffer): string {
  const results: string[] = [];
  let cursor = 0;

  while (cursor < buffer.length) {
    const streamIdx = buffer.indexOf("stream", cursor, "latin1");
    if (streamIdx === -1) break;

    let dataStart = streamIdx + 6;
    if (buffer[dataStart] === 0x0d && buffer[dataStart + 1] === 0x0a) dataStart += 2;
    else if (buffer[dataStart] === 0x0a || buffer[dataStart] === 0x0d) dataStart += 1;
    else {
      cursor = streamIdx + 6;
      continue;
    }

    const endIdx = buffer.indexOf("endstream", dataStart, "latin1");
    if (endIdx === -1) break;

    const rawSlice = buffer.subarray(dataStart, endIdx);
    cursor = endIdx + 9;

    const candidates: string[] = [];
    try {
      const inflated = zlib.inflateSync(rawSlice);
      candidates.push(inflated.toString("latin1"));
    } catch {
      try {
        const inflatedRaw = zlib.inflateRawSync(rawSlice);
        candidates.push(inflatedRaw.toString("latin1"));
      } catch {
        // Also try uncompressed stream slice
        candidates.push(rawSlice.toString("latin1"));
      }
    }

    for (const content of candidates) {
      if (!content.includes("BT") && !content.includes("Tj") && !content.includes("TJ")) {
        continue;
      }
      const text = extractTextFromPdfStream(content);
      if (text.length >= 4 && /[a-zA-Z0-9]{2,}/.test(text)) {
        results.push(text);
      }
    }
  }

  if (results.length > 0) {
    return results.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  // Fallback literal-string scan on uncompressed PDFs
  const raw = buffer.toString("latin1");
  const chunks: string[] = [];
  const literalRegex = /\(([^()\\]{2,300})\)/g;
  let match: RegExpExecArray | null;
  while ((match = literalRegex.exec(raw)) !== null) {
    const candidate = decodePdfLiteral(match[1]).replace(/[^\x20-\x7E\n]/g, " ").trim();
    if (candidate.length >= 3 && /[a-zA-Z]{2,}/.test(candidate)) {
      chunks.push(candidate);
    }
    if (chunks.length > 1500) break;
  }
  return chunks.join(" ").trim();
}

async function extractPdfWithGeminiFallback(buffer: Buffer): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || buffer.byteLength > 6 * 1024 * 1024) return "";

  const configured = process.env.GEMINI_MODEL?.trim() || "gemini-flash-lite-latest";
  const candidates = Array.from(
    new Set([configured, "gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-flash-latest"])
  );

  const b64 = buffer.toString("base64");
  for (const model of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: "Extract all readable text, headings, prices, areas, dates, bullet points, and tables from this PDF document verbatim in clean plain text. Do not invent information.",
                  },
                  {
                    inline_data: {
                      mime_type: "application/pdf",
                      data: b64,
                    },
                  },
                ],
              },
            ],
            generationConfig: { temperature: 0.1 },
          }),
        }
      );
      if (!res.ok) continue;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const txt = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
      if (txt.length >= 20) return txt;
    } catch {
      // Try next candidate
    } finally {
      clearTimeout(timer);
    }
  }
  return "";
}

/**
 * Extracts readable text from TXT, MD, CSV, DOCX, and both compressed (FlateDecode) and scanned PDFs.
 */
export async function extractDocumentText(filename: string, buffer: Buffer): Promise<string> {
  const ext = path.extname(filename).toLowerCase();

  if (ext === ".txt" || ext === ".md" || ext === ".csv") {
    return buffer.toString("utf8");
  }

  if (ext === ".docx") {
    try {
      const zip = await JSZip.loadAsync(buffer);
      const docXml = await zip.file("word/document.xml")?.async("string");
      if (!docXml) return "";
      return docXml
        .replace(/<\/w:p>/g, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/\s+\n/g, "\n")
        .replace(/[ \t]{2,}/g, " ")
        .trim();
    } catch {
      return "";
    }
  }

  if (ext === ".pdf") {
    const streamText = extractPdfViaStreams(buffer);
    if (streamText.length >= 80) {
      return streamText;
    }
    // Scanned/image PDF or custom font CMap: fall back to Gemini PDF reading if available
    const aiText = await extractPdfWithGeminiFallback(buffer);
    return aiText.length > streamText.length ? aiText : streamText;
  }

  return "";
}
