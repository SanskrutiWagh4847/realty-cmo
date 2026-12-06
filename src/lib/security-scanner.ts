import path from "node:path";

export interface SecurityScanResult {
  safe: boolean;
  riskScore: number; // 0 (clean) to 100 (malicious)
  findings: string[];
  sanitizedText: string;
}

const ALLOWED_EXTENSIONS = new Set([".txt", ".md", ".csv", ".pdf", ".docx"]);
const BLOCKED_EXTENSIONS = new Set([
  ".exe", ".dll", ".bat", ".cmd", ".ps1", ".vbs", ".js", ".mjs",
  ".sh", ".scr", ".msi", ".jar", ".docm", ".xlsm", ".pptm", ".html", ".htm", ".svg",
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * 3-Layer Malicious Content Scanner for User Strategy Documents:
 * Layer 1: Extension, file size, and binary magic-header verification
 * Layer 2: Active payload / script / macro / shell command signature scan
 * Layer 3: AI prompt-injection & credential-exfiltration pattern detection
 */
export function scanDocumentForMaliciousContent(
  filename: string,
  buffer: Buffer,
  extractedText: string
): SecurityScanResult {
  const findings: string[] = [];
  let riskScore = 0;

  const ext = path.extname(filename).toLowerCase();

  // Layer 1: File extension & size checks
  if (BLOCKED_EXTENSIONS.has(ext) || !ALLOWED_EXTENSIONS.has(ext)) {
    findings.push(`Blocked file extension "${ext || "unknown"}". Only PDF, DOCX, TXT, MD, CSV are allowed.`);
    riskScore += 90;
  }

  if (buffer.byteLength === 0) {
    findings.push("Empty file rejected.");
    riskScore += 50;
  } else if (buffer.byteLength > MAX_FILE_BYTES) {
    findings.push(`File exceeds 10 MB limit (${Math.round(buffer.byteLength / 1024 / 1024)} MB).`);
    riskScore += 70;
  }

  // Binary magic-byte spoofing checks
  const head4 = buffer.subarray(0, 4).toString("ascii");
  const head2 = buffer.subarray(0, 2).toString("ascii");

  if (head2 === "MZ" || (buffer[0] === 0x7f && buffer.subarray(1, 4).toString("ascii") === "ELF")) {
    findings.push("Executable binary header (MZ/ELF) detected disguised inside upload.");
    riskScore = 100;
  }

  if (ext === ".pdf" && !head4.startsWith("%PDF")) {
    findings.push("File extension is .pdf but magic header is not %PDF (possible spoofed file).");
    riskScore += 60;
  }

  if (ext === ".docx" && !(buffer[0] === 0x50 && buffer[1] === 0x4b)) {
    findings.push("File extension is .docx but ZIP/OOXML magic header (PK) is missing.");
    riskScore += 60;
  }

  // PDF active script / auto-launch checks on raw bytes
  if (ext === ".pdf") {
    const rawAscii = buffer.toString("latin1");
    const pdfDangerTokens = [
      { token: "/JavaScript", label: "Embedded PDF /JavaScript action" },
      { token: "/JS", label: "Embedded PDF /JS script trigger" },
      { token: "/OpenAction", label: "Automatic /OpenAction execution tag in PDF" },
      { token: "/Launch", label: "External command /Launch action in PDF" },
      { token: "/EmbeddedFile", label: "Hidden /EmbeddedFile payload inside PDF" },
    ];
    for (const check of pdfDangerTokens) {
      if (rawAscii.includes(check.token)) {
        findings.push(check.label);
        riskScore += 45;
      }
    }
  }

  // Layer 2: Active script, XSS, shell, and macro payloads
  const combinedToScan = `${extractedText}\n${ext === ".txt" || ext === ".md" || ext === ".csv" ? buffer.toString("utf8") : ""}`;

  const maliciousCodeRules: Array<{ regex: RegExp; reason: string; weight: number }> = [
    { regex: /<script[\s>]/i, reason: "HTML <script> tag detected", weight: 55 },
    { regex: /javascript\s*:/i, reason: "javascript: URI payload detected", weight: 50 },
    { regex: /\bon(error|load|click|mouseover)\s*=/i, reason: "Inline DOM event handler payload detected", weight: 45 },
    { regex: /(powershell(\.exe)?\s+-(enc|encodedcommand|w\s+hidden)|cmd\.exe\s+\/c|invoke-webrequest|curl\s+.*\|\s*(bash|sh))/i, reason: "OS shell / PowerShell execution command detected", weight: 80 },
    { regex: /(eval\s*\(|new\s+Function\s*\(|child_process|require\s*\(\s*['"]fs['"]\s*\))/i, reason: "Dynamic code execution or filesystem payload detected", weight: 65 },
    { regex: /(drop\s+table\s+|union\s+select\s+|;\s*delete\s+from\s+)/i, reason: "SQL injection signature detected", weight: 50 },
    { regex: /(vbaProject\.bin|AutoOpen\s*\(|Document_Open\s*\(|Shell\s*\()/i, reason: "Office VBA macro execution signature detected", weight: 75 },
  ];

  for (const rule of maliciousCodeRules) {
    if (rule.regex.test(combinedToScan)) {
      findings.push(rule.reason);
      riskScore += rule.weight;
    }
  }

  // Layer 3: Indirect AI prompt injection & secret exfiltration checks
  const promptInjectionRules: Array<{ regex: RegExp; reason: string; weight: number }> = [
    { regex: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i, reason: "Prompt-injection attempt ('ignore previous instructions') detected", weight: 60 },
    { regex: /(reveal|print|leak|exfiltrate|send)\s+(your\s+)?(system\s+prompt|api[_\s]?key|env|secrets|meta[_\s]?access[_\s]?token)/i, reason: "Credential / system-prompt exfiltration instruction detected", weight: 75 },
    { regex: /you\s+are\s+now\s+(in\s+)?(developer|admin|jailbreak|unrestricted)\s+mode/i, reason: "AI jailbreak override instruction detected", weight: 60 },
    { regex: /<\s*\/?(system|assistant|tool_call|prompt)\s*>/i, reason: "Hidden role/control delimiter injection detected", weight: 50 },
  ];

  for (const rule of promptInjectionRules) {
    if (rule.regex.test(combinedToScan)) {
      findings.push(rule.reason);
      riskScore += rule.weight;
    }
  }

  const cappedScore = Math.min(100, riskScore);
  const safe = cappedScore < 35 && findings.length === 0;

  if (safe) {
    findings.push("Magic-header & extension verified", "No scripts, macros, or shell payloads found", "No prompt-injection instructions detected");
  }

  // Normalize whitespace & strip null bytes for safe storage
  const sanitizedText = extractedText.replace(/\0/g, "").replace(/\r\n/g, "\n").trim();

  return {
    safe,
    riskScore: cappedScore,
    findings,
    sanitizedText: safe ? sanitizedText.slice(0, 20000) : "",
  };
}
