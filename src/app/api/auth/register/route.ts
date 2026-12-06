import { NextResponse } from "next/server";
import { getDb, seedDefaultWorkspace } from "@/lib/db";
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

  const db = getDb();
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists. Please sign in." },
      { status: 409 }
    );
  }

  const totalUsers = (db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c;
  const passwordHash = hashPassword(password);

  const res = db
    .prepare(
      "INSERT INTO users (full_name, business_name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)"
    )
    .run(fullName, businessName, email, passwordHash, totalUsers === 0 ? "owner" : "client");

  const userId = Number(res.lastInsertRowid);

  // If this is the very first user (id = 1), preserve any existing workspace data & update business_name
  if (userId === 1) {
    db.prepare(
      `INSERT INTO user_settings (user_id, key, value) VALUES (1, 'business_name', ?)
       ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value`
    ).run(businessName);
  } else if (body.includeSampleData !== false) {
    seedDefaultWorkspace(db, userId, businessName);
  } else {
    db.prepare(
      "INSERT OR IGNORE INTO user_settings (user_id, key, value) VALUES (?, 'business_name', ?)"
    ).run(userId, businessName);
  }

  const user = db
    .prepare("SELECT id, full_name, business_name, email, role, created_at FROM users WHERE id = ?")
    .get(userId);

  const token = createSessionToken(userId);
  const response = NextResponse.json({ user }, { status: 201 });
  response.cookies.set(getSessionCookieName(), token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return response;
}
