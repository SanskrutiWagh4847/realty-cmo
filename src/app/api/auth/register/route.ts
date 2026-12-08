import { NextResponse } from "next/server";
import { getDb, seedDefaultWorkspace, type UserRecord } from "@/lib/db";
import { createSessionToken, getSessionCookieName, hashPassword } from "@/lib/auth";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    fullName?: string;
    businessName?: string;
    email?: string;
    password?: string;
    includeSampleData?: boolean;
  };

  const fullName = body.fullName?.trim();
  const businessName = body.businessName?.trim() || "My Real Estate Agency";
  const email = body.email?.trim().toLowerCase();
  const password = body.password || "";

  if (!fullName || !email || !email.includes("@")) {
    return NextResponse.json({ error: "Valid full name and email are required." }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const existing = await db.queryOne<{ id: number }>("SELECT id FROM users WHERE email = ?", [
    email,
  ]);
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists. Please sign in." },
      { status: 409 }
    );
  }

  const countRow = await db.queryOne<{ c: number | string }>("SELECT COUNT(*) as c FROM users");
  const totalUsers = Number(countRow?.c ?? 0);
  const passwordHash = hashPassword(password);

  const userId = await db.insertReturningId(
    "INSERT INTO users (full_name, business_name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)",
    [fullName, businessName, email, passwordHash, totalUsers === 0 ? "owner" : "client"]
  );

  if (userId === 1) {
    await db.execute(
      `INSERT INTO user_settings (user_id, key, value) VALUES (1, 'business_name', ?)
       ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value`,
      [businessName]
    );
  } else if (body.includeSampleData !== false) {
    await seedDefaultWorkspace(db, userId, businessName);
  } else {
    const sql =
      db.dialect === "postgres"
        ? "INSERT INTO user_settings (user_id, key, value) VALUES (?, 'business_name', ?) ON CONFLICT (user_id, key) DO NOTHING"
        : "INSERT OR IGNORE INTO user_settings (user_id, key, value) VALUES (?, 'business_name', ?)";
    await db.execute(sql, [userId, businessName]);
  }

  const user = await db.queryOne<Omit<UserRecord, "password_hash">>(
    "SELECT id, full_name, business_name, email, role, created_at FROM users WHERE id = ?",
    [userId]
  );

  const token = await createSessionToken(userId);
  const response = NextResponse.json({ user }, { status: 201 });
  response.cookies.set(getSessionCookieName(), token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return response;
}
