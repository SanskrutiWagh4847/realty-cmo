import path from "node:path";
import JSZip from "jszip";

/**
 * Extracts readable text from TXT, MD, CSV, DOCX, and uncompressed/stream PDFs
 * without relying on native C++ bindings.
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
    // Lightweight PDF text stream extractor for standard text PDFs
    const raw = buffer.toString("latin1");
    const chunks: string[] = [];
    const literalRegex = /\(([^()\\]{2,300})\)/g;
    let match: RegExpExecArray | null;
    while ((match = literalRegex.exec(raw)) !== null) {
      const candidate = match[1].replace(/[^\x20-\x7E\n]/g, " ").trim();
      if (candidate.length >= 3 && /[a-zA-Z]{2,}/.test(candidate)) {
        chunks.push(candidate);
      }
      if (chunks.length > 1500) break;
    }
    return chunks.join(" ");
  }

  return "";
}
