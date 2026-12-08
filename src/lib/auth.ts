import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, type UserRecord } from "./db";

const SESSION_COOKIE = "realty_cmo_session";

async function getAuthSecret(): Promise<string> {
  if (process.env.AUTH_SECRET?.trim()) return process.env.AUTH_SECRET.trim();
  const db = await getDb();
  const row = await db.queryOne<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'auth_secret'"
  );
  if (row?.value) return row.value;

  const generated = crypto.randomBytes(32).toString("hex");
  const sql =
    db.dialect === "postgres"
      ? "INSERT INTO settings (key, value) VALUES ('auth_secret', ?) ON CONFLICT (key) DO NOTHING"
      : "INSERT OR IGNORE INTO settings (key, value) VALUES ('auth_secret', ?)";
  await db.execute(sql, [generated]);
  return generated;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export async function createSessionToken(userId: number): Promise<string> {
  const secret = await getAuthSecret();
  const exp = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export async function verifySessionToken(token: string): Promise<number | null> {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const secret = await getAuthSecret();
  const expectedSig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid: number;
      exp: number;
    };
    if (!parsed.uid || Date.now() > parsed.exp) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<Omit<UserRecord, "password_hash"> | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const uid = await verifySessionToken(token);
  if (!uid) return null;

  const db = await getDb();
  const user = await db.queryOne<Omit<UserRecord, "password_hash">>(
    "SELECT id, full_name, business_name, email, role, created_at FROM users WHERE id = ?",
    [uid]
  );
  return user || null;
}

export function getSessionCookieName() {
  return SESSION_COOKIE;
}
