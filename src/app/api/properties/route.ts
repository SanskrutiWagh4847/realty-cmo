import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, type PropertyRecord } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = await getDb();
  const rows = await db.queryAll<PropertyRecord>(
    "SELECT * FROM properties WHERE user_id = ? ORDER BY id DESC",
    [user.id]
  );
  return NextResponse.json({ properties: rows });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as {
    title?: string;
    property_type?: "flat" | "plot";
    location?: string;
    area_sqft?: number;
    price_lakhs?: number;
    status?: string;
    highlights?: string;
    image_url?: string;
  };

  if (!body.title?.trim() || !body.location?.trim()) {
    return NextResponse.json({ error: "Title and location are required." }, { status: 400 });
  }

  const pType = body.property_type === "plot" ? "plot" : "flat";
  const area = Math.max(100, Number(body.area_sqft) || 1000);
  const price = Math.max(1, Number(body.price_lakhs) || 50);
  const status = ["available", "fast_selling", "sold_out"].includes(body.status || "")
    ? body.status!
    : "available";
  const imgUrl =
    body.image_url?.trim() ||
    (pType === "plot" ? "/images/plot-modern.jpg" : "/images/flat-modern.jpg");

  const db = await getDb();
  const newId = await db.insertReturningId(
    `INSERT INTO properties (user_id, title, property_type, location, area_sqft, price_lakhs, status, highlights, image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.id,
      body.title.trim(),
      pType,
      body.location.trim(),
      area,
      price,
      status,
      (body.highlights || "").trim(),
      imgUrl,
    ]
  );

  const created = await db.queryOne<PropertyRecord>("SELECT * FROM properties WHERE id = ?", [
    newId,
  ]);
  return NextResponse.json({ property: created }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "Missing property id." }, { status: 400 });
  const db = await getDb();
  await db.execute("DELETE FROM properties WHERE id = ? AND user_id = ?", [id, user.id]);
  return NextResponse.json({ deleted: true });
}
