import fs from "node:fs";
import path from "node:path";

export interface SqliteStatement {
  run: (...params: unknown[]) => { changes: number; lastInsertRowid: number | bigint };
  get: (...params: unknown[]) => Record<string, unknown> | undefined;
  all: (...params: unknown[]) => Record<string, unknown>[];
}

export interface SqliteDB {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
}

export interface UserRecord {
  id: number;
  full_name: string;
  business_name: string;
  email: string;
  password_hash: string;
  role: string;
  created_at: string;
}

export interface PropertyRecord {
  id: number;
  user_id: number;
  title: string;
  property_type: "flat" | "plot";
  location: string;
  area_sqft: number;
  price_lakhs: number;
  status: "available" | "fast_selling" | "sold_out";
  highlights: string;
  image_url: string;
  created_at: string;
}

export interface SaleRecord {
  id: number;
  user_id: number;
  month: string;
  property_type: "flat" | "plot";
  property_title: string;
  units_sold: number;
  enquiries: number;
  site_visits: number;
  revenue_lakhs: number;
  ig_reach: number;
  ig_posts_count: number;
  channel: string;
  created_at: string;
}

export interface ReelScene {
  sceneNumber: number;
  durationSec: string;
  visualPrompt: string;
  overlayText: string;
  voiceover: string;
}

export interface CampaignRecord {
  id: number;
  user_id: number;
  property_id: number | null;
  property_title: string;
  property_type: "flat" | "plot";
  content_type: "post" | "reel";
  goal: string;
  headline: string;
  subheadline: string;
  spec_badge: string;
  hook: string;
  caption: string;
  hashtags: string;
  cta: string;
  best_time: string;
  audio_vibe: string;
  scenes_json: string;
  media_url: string;
  bg_image_url: string;
  video_url: string | null;
  status: "pending_approval" | "approved" | "published" | "rejected" | "failed";
  scheduled_at: string | null;
  published_at: string | null;
  publish_mode: "live" | "sandbox" | null;
  ig_media_id: string | null;
  ig_permalink: string | null;
  ig_reach: number;
  ig_likes: number;
  ig_comments: number;
  include_contact: number;
  template_style: string;
  aspect_ratio: string;
  error_message: string | null;
  ai_source: "gemini" | "template";
  created_at: string;
}

export interface DocumentRecord {
  id: number;
  user_id: number;
  filename: string;
  mime_type: string;
  size_bytes: number;
  scan_status: "safe" | "blocked";
  risk_score: number;
  scan_findings_json: string;
  extracted_text: string;
  created_at: string;
}

export interface ChatMessageRecord {
  id: number;
  user_id: number;
  role: "user" | "assistant";
  content: string;
  used_docs_json: string;
  ai_source: "gemini" | "template";
  created_at: string;
}

export interface BusinessSettings {
  business_name: string;
  city: string;
  instagram_handle: string;
  whatsapp_number: string;
  target_audience: string;
}

const globalForDb = globalThis as unknown as { __realtyCmoDb?: SqliteDB };

function openDatabase(): SqliteDB {
  const configured = process.env.SQLITE_DB_PATH?.trim();
  const renderDisk = process.env.RENDER_DISK_PATH?.trim();
  const dbPath = configured
    ? path.isAbsolute(configured)
      ? configured
      : path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured)
    : renderDisk
    ? path.join(renderDisk, "realty-cmo.db")
    : path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "realty-cmo.db");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const sqliteMod = (
    process as unknown as { getBuiltinModule?: (id: string) => unknown }
  ).getBuiltinModule?.("node:sqlite") as
    | { DatabaseSync: new (file: string) => SqliteDB }
    | undefined;
  if (!sqliteMod) {
    throw new Error("Built-in node:sqlite requires Node.js 22.5+ or 24+/26+.");
  }
  const { DatabaseSync } = sqliteMod;
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  initSchema(db);
  runMigrations(db);
  seedDefaultWorkspace(db, 1);
  return db;
}

export function getDb(): SqliteDB {
  if (!globalForDb.__realtyCmoDb) {
    globalForDb.__realtyCmoDb = openDatabase();
  }
  return globalForDb.__realtyCmoDb;
}

function initSchema(db: SqliteDB) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      business_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id INTEGER NOT NULL,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      PRIMARY KEY (user_id, key)
    );

    CREATE TABLE IF NOT EXISTS properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      property_type TEXT NOT NULL CHECK(property_type IN ('flat', 'plot')),
      location TEXT NOT NULL,
      area_sqft INTEGER NOT NULL,
      price_lakhs REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'available',
      highlights TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sales_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      month TEXT NOT NULL,
      property_type TEXT NOT NULL CHECK(property_type IN ('flat', 'plot')),
      property_title TEXT NOT NULL,
      units_sold INTEGER NOT NULL,
      enquiries INTEGER NOT NULL,
      site_visits INTEGER NOT NULL,
      revenue_lakhs REAL NOT NULL,
      ig_reach INTEGER NOT NULL DEFAULT 0,
      ig_posts_count INTEGER NOT NULL DEFAULT 0,
      channel TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      property_id INTEGER,
      property_title TEXT NOT NULL,
      property_type TEXT NOT NULL CHECK(property_type IN ('flat', 'plot')),
      content_type TEXT NOT NULL CHECK(content_type IN ('post', 'reel')),
      goal TEXT NOT NULL,
      headline TEXT NOT NULL,
      subheadline TEXT NOT NULL,
      spec_badge TEXT NOT NULL,
      hook TEXT NOT NULL,
      caption TEXT NOT NULL,
      hashtags TEXT NOT NULL,
      cta TEXT NOT NULL,
      best_time TEXT NOT NULL,
      audio_vibe TEXT NOT NULL DEFAULT '',
      scenes_json TEXT NOT NULL DEFAULT '[]',
      media_url TEXT NOT NULL,
      bg_image_url TEXT NOT NULL DEFAULT '',
      video_url TEXT,
      status TEXT NOT NULL DEFAULT 'pending_approval',
      scheduled_at TEXT,
      published_at TEXT,
      publish_mode TEXT,
      ig_media_id TEXT,
      ig_permalink TEXT,
      ig_reach INTEGER NOT NULL DEFAULT 0,
      ig_likes INTEGER NOT NULL DEFAULT 0,
      ig_comments INTEGER NOT NULL DEFAULT 0,
      include_contact INTEGER NOT NULL DEFAULT 1,
      template_style TEXT NOT NULL DEFAULT 'modern_mint',
      aspect_ratio TEXT NOT NULL DEFAULT '1:1',
      error_message TEXT,
      ai_source TEXT NOT NULL DEFAULT 'template',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      scan_status TEXT NOT NULL CHECK(scan_status IN ('safe', 'blocked')),
      risk_score INTEGER NOT NULL DEFAULT 0,
      scan_findings_json TEXT NOT NULL DEFAULT '[]',
      extracted_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      used_docs_json TEXT NOT NULL DEFAULT '[]',
      ai_source TEXT NOT NULL DEFAULT 'template',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      filename TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL,
      data BLOB NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function getTableColumns(db: SqliteDB, table: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return new Set(rows.map((r) => r.name));
}

function runMigrations(db: SqliteDB) {
  for (const tbl of ["properties", "sales_records", "campaigns", "documents", "chat_messages"]) {
    const cols = getTableColumns(db, tbl);
    if (!cols.has("user_id")) {
      db.exec(`ALTER TABLE ${tbl} ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1;`);
    }
  }

  const propCols = getTableColumns(db, "properties");
  if (!propCols.has("image_url")) {
    db.exec("ALTER TABLE properties ADD COLUMN image_url TEXT NOT NULL DEFAULT '';");
  }

  const salesCols = getTableColumns(db, "sales_records");
  if (!salesCols.has("ig_reach")) {
    db.exec("ALTER TABLE sales_records ADD COLUMN ig_reach INTEGER NOT NULL DEFAULT 0;");
  }
  if (!salesCols.has("ig_posts_count")) {
    db.exec("ALTER TABLE sales_records ADD COLUMN ig_posts_count INTEGER NOT NULL DEFAULT 0;");
  }

  const campCols = getTableColumns(db, "campaigns");
  if (!campCols.has("bg_image_url")) {
    db.exec("ALTER TABLE campaigns ADD COLUMN bg_image_url TEXT NOT NULL DEFAULT '';");
  }
  if (!campCols.has("ig_reach")) {
    db.exec("ALTER TABLE campaigns ADD COLUMN ig_reach INTEGER NOT NULL DEFAULT 0;");
  }
  if (!campCols.has("ig_likes")) {
    db.exec("ALTER TABLE campaigns ADD COLUMN ig_likes INTEGER NOT NULL DEFAULT 0;");
  }
  if (!campCols.has("ig_comments")) {
    db.exec("ALTER TABLE campaigns ADD COLUMN ig_comments INTEGER NOT NULL DEFAULT 0;");
  }
  if (!campCols.has("include_contact")) {
    db.exec("ALTER TABLE campaigns ADD COLUMN include_contact INTEGER NOT NULL DEFAULT 1;");
  }
  if (!campCols.has("template_style")) {
    db.exec("ALTER TABLE campaigns ADD COLUMN template_style TEXT NOT NULL DEFAULT 'modern_mint';");
  }
  if (!campCols.has("aspect_ratio")) {
    db.exec("ALTER TABLE campaigns ADD COLUMN aspect_ratio TEXT NOT NULL DEFAULT '1:1';");
  }

  // Copy legacy settings into user_settings for user_id = 1 if empty
  const usCount = db.prepare("SELECT COUNT(*) as c FROM user_settings WHERE user_id = 1").get() as {
    c: number;
  };
  if (usCount.c === 0) {
    const legacy = db.prepare("SELECT key, value FROM settings").all() as Array<{
      key: string;
      value: string;
    }>;
    const ins = db.prepare(
      "INSERT OR IGNORE INTO user_settings (user_id, key, value) VALUES (1, ?, ?)"
    );
    for (const row of legacy) {
      if (row.key !== "auth_secret") ins.run(row.key, row.value);
    }
  }

  db.exec(`
    UPDATE properties SET image_url = '/images/flat-modern.jpg' WHERE property_type = 'flat' AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%.png') AND id = 1;
    UPDATE properties SET image_url = '/images/flat-interior.jpg' WHERE property_type = 'flat' AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%.png');
    UPDATE properties SET image_url = '/images/plot-modern.jpg' WHERE property_type = 'plot' AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%.png');
  `);

  const zeroReach = db
    .prepare("SELECT id, units_sold, enquiries FROM sales_records WHERE ig_reach = 0")
    .all() as Array<{ id: number; units_sold: number; enquiries: number }>;
  const updReach = db.prepare(
    "UPDATE sales_records SET ig_reach = ?, ig_posts_count = ? WHERE id = ?"
  );
  for (const row of zeroReach) {
    const reach = Math.round(row.enquiries * 420 + row.units_sold * 1800);
    const posts = Math.max(4, Math.round(row.units_sold * 1.8));
    updReach.run(reach, posts, row.id);
  }
}

export function seedDefaultWorkspace(db: SqliteDB, userId: number, businessName?: string) {
  const propCount = db
    .prepare("SELECT COUNT(*) as c FROM properties WHERE user_id = ?")
    .get(userId) as { c: number };
  if (propCount.c === 0) {
    const insertProp = db.prepare(
      `INSERT INTO properties (user_id, title, property_type, location, area_sqft, price_lakhs, status, highlights, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertProp.run(
      userId,
      "Skyline Crest 2 BHK Residences",
      "flat",
      "Baner Annex, Pune",
      1120,
      78,
      "fast_selling",
      "RERA Approved, East-West Facing, Rooftop Lounge, 5 min from IT Park",
      "/images/flat-modern.jpg"
    );
    insertProp.run(
      userId,
      "Emerald Grove 3 BHK Sky Suites",
      "flat",
      "Wakad Highway, Pune",
      1480,
      105,
      "available",
      "Corner Ventilation, Private Deck, EV Charging, Possession Dec 2026",
      "/images/flat-interior.jpg"
    );
    insertProp.run(
      userId,
      "GreenMeadow NA Villa Plots",
      "plot",
      "Hinjewadi Phase 3 Corridor",
      2400,
      54,
      "fast_selling",
      "Clear 7/12 Title, Gated Compound, Underground Cabling, Ready for Registry",
      "/images/plot-modern.png".replace(".png", ".jpg")
    );
    insertProp.run(
      userId,
      "Sunridge Highway Plots",
      "plot",
      "Chakan-Talegaon Road",
      1800,
      36,
      "available",
      "PMRDA Sanctioned, 40ft Internal Concrete Road, Zero Hidden Charges",
      "/images/plot-modern.jpg"
    );
  }

  const salesCount = db
    .prepare("SELECT COUNT(*) as c FROM sales_records WHERE user_id = ?")
    .get(userId) as { c: number };
  if (salesCount.c === 0) {
    const insertSale = db.prepare(
      `INSERT INTO sales_records (user_id, month, property_type, property_title, units_sold, enquiries, site_visits, revenue_lakhs, ig_reach, ig_posts_count, channel)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const seedSales: Array<
      [string, "flat" | "plot", string, number, number, number, number, number, number, string]
    > = [
      ["2026-06", "flat", "Skyline Crest 2 BHK Residences", 4, 62, 18, 312, 33200, 7, "Instagram Reels"],
      ["2026-06", "plot", "GreenMeadow NA Villa Plots", 3, 45, 14, 162, 24300, 5, "Meta Lead Ads"],
      ["2026-07", "flat", "Skyline Crest 2 BHK Residences", 5, 74, 21, 390, 40100, 9, "Instagram Reels"],
      ["2026-07", "plot", "Sunridge Highway Plots", 4, 52, 17, 144, 29000, 6, "WhatsApp Broadcast"],
      ["2026-08", "flat", "Emerald Grove 3 BHK Sky Suites", 4, 68, 19, 420, 35800, 8, "Instagram Carousel"],
      ["2026-08", "plot", "GreenMeadow NA Villa Plots", 5, 79, 24, 270, 42200, 9, "Instagram Reels"],
      ["2026-09", "flat", "Skyline Crest 2 BHK Residences", 6, 91, 27, 468, 49000, 11, "Instagram Reels"],
      ["2026-09", "plot", "GreenMeadow NA Villa Plots", 5, 84, 26, 270, 44300, 9, "Referral & Walk-in"],
      ["2026-10", "flat", "Emerald Grove 3 BHK Sky Suites", 7, 112, 34, 735, 59600, 13, "Instagram Reels"],
      ["2026-10", "plot", "Sunridge Highway Plots", 6, 95, 29, 216, 50700, 11, "Meta Lead Ads"],
      ["2026-11", "flat", "Skyline Crest 2 BHK Residences", 8, 128, 39, 624, 68200, 14, "Instagram Reels"],
      ["2026-11", "plot", "GreenMeadow NA Villa Plots", 7, 115, 35, 378, 60900, 12, "Instagram Reels"],
    ];
    for (const row of seedSales) {
      insertSale.run(userId, ...row);
    }
  }

  const docCount = db
    .prepare("SELECT COUNT(*) as c FROM documents WHERE user_id = ?")
    .get(userId) as { c: number };
  if (docCount.c === 0) {
    db.prepare(
      `INSERT INTO documents (user_id, filename, mime_type, size_bytes, scan_status, risk_score, scan_findings_json, extracted_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      userId,
      "Q4_Flats_And_Plots_Launch_Brief.txt",
      "text/plain",
      612,
      "safe",
      0,
      JSON.stringify([
        "Clean MIME/extension check",
        "No malicious scripts or prompt-injection markers found",
      ]),
      "Q4 Real Estate Marketing Playbook: Focus 60% of Instagram Reels on Skyline Crest 2 BHK (zero floor-rise offer) for IT professionals, and 40% on GreenMeadow NA Villa Plots targeting weekend family site visits with clear 7/12 title guarantee. Best conversion offer: Book with Rs 51,000 token and free modular kitchen / stamp duty support."
    );
  }

  const settingsCount = db
    .prepare("SELECT COUNT(*) as c FROM user_settings WHERE user_id = ?")
    .get(userId) as { c: number };
  if (settingsCount.c === 0) {
    const ins = db.prepare("INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?)");
    ins.run(userId, "business_name", businessName || "Horizon Flats & Plots");
    ins.run(userId, "city", "Pune");
    ins.run(userId, "instagram_handle", "@horizon.realty.official");
    ins.run(userId, "whatsapp_number", "+91 98000 11223");
    ins.run(
      userId,
      "target_audience",
      "First-time flat buyers, IT professionals & weekend plot investors"
    );
  }
}

export function getSettings(userId = 1): BusinessSettings {
  const db = getDb();
  const rows = db
    .prepare("SELECT key, value FROM user_settings WHERE user_id = ?")
    .all(userId) as Array<{ key: string; value: string }>;
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    business_name: map.get("business_name") || "Horizon Flats & Plots",
    city: map.get("city") || "Pune",
    instagram_handle: map.get("instagram_handle") || "@horizon.realty.official",
    whatsapp_number: map.get("whatsapp_number") || "+91 98000 11223",
    target_audience: map.get("target_audience") || "Homebuyers & plot investors",
  };
}
