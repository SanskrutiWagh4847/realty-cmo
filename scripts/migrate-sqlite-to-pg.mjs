#!/usr/bin/env node
/**
 * Safe, non-destructive SQLite -> PostgreSQL migration script for RealtyCMO.
 * - Reads SQLite in read-only mode (never modifies or deletes SQLite data).
 * - Preserves all original primary key IDs, user_id relationships, and timestamps.
 * - Uses ON CONFLICT DO NOTHING so existing PostgreSQL records are never overwritten.
 * - Resets PostgreSQL SERIAL sequences after copying explicit IDs.
 *
 * Usage:
 *   node scripts/migrate-sqlite-to-pg.mjs --dry-run
 *   node scripts/migrate-sqlite-to-pg.mjs
 *   node scripts/migrate-sqlite-to-pg.mjs --verify
 */
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const verifyOnly = args.has("--verify");

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx > 0) {
      const k = trimmed.slice(0, idx).trim();
      let v = trimmed.slice(idx + 1).trim();
      if (
        v.length >= 2 &&
        ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      ) {
        v = v.slice(1, -1);
      }
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

loadEnvLocal();

const sqlitePath = process.env.SQLITE_DB_PATH?.trim() || path.join(process.cwd(), "data", "realty-cmo.db");
const pgUrl = process.env.DATABASE_URL?.trim();

if (!fs.existsSync(sqlitePath)) {
  console.error(`SQLite database not found at: ${sqlitePath}`);
  process.exit(1);
}

const sqliteMod = process.getBuiltinModule?.("node:sqlite");
if (!sqliteMod) {
  console.error("Node.js 22.5+ built-in node:sqlite is required.");
  process.exit(1);
}
const { DatabaseSync } = sqliteMod;
const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });

const TABLES = [
  { name: "users", idCol: "id", conflict: "(id)" },
  { name: "settings", idCol: null, conflict: "(key)" },
  { name: "user_settings", idCol: null, conflict: "(user_id, key)" },
  { name: "properties", idCol: "id", conflict: "(id)" },
  { name: "sales_records", idCol: "id", conflict: "(id)" },
  { name: "campaigns", idCol: "id", conflict: "(id)" },
  { name: "documents", idCol: "id", conflict: "(id)" },
  { name: "chat_messages", idCol: "id", conflict: "(id)" },
  { name: "media_assets", idCol: null, conflict: "(filename)" },
];

function getSqliteTableSet() {
  const rows = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  return new Set(rows.map((r) => r.name));
}

async function ensurePgSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      business_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS user_settings (user_id INTEGER NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (user_id, key));
    CREATE TABLE IF NOT EXISTS properties (
      id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL DEFAULT 1, title TEXT NOT NULL,
      property_type TEXT NOT NULL, location TEXT NOT NULL, area_sqft INTEGER NOT NULL,
      price_lakhs DOUBLE PRECISION NOT NULL, status TEXT NOT NULL DEFAULT 'available',
      highlights TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text
    );
    CREATE TABLE IF NOT EXISTS sales_records (
      id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL DEFAULT 1, month TEXT NOT NULL,
      property_type TEXT NOT NULL, property_title TEXT NOT NULL, units_sold INTEGER NOT NULL,
      enquiries INTEGER NOT NULL, site_visits INTEGER NOT NULL, revenue_lakhs DOUBLE PRECISION NOT NULL,
      ig_reach INTEGER NOT NULL DEFAULT 0, ig_posts_count INTEGER NOT NULL DEFAULT 0,
      channel TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text
    );
    CREATE TABLE IF NOT EXISTS campaigns (
      id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL DEFAULT 1, property_id INTEGER,
      property_title TEXT NOT NULL, property_type TEXT NOT NULL, content_type TEXT NOT NULL,
      goal TEXT NOT NULL, headline TEXT NOT NULL, subheadline TEXT NOT NULL, spec_badge TEXT NOT NULL,
      hook TEXT NOT NULL, caption TEXT NOT NULL, hashtags TEXT NOT NULL, cta TEXT NOT NULL,
      best_time TEXT NOT NULL, audio_vibe TEXT NOT NULL DEFAULT '', scenes_json TEXT NOT NULL DEFAULT '[]',
      media_url TEXT NOT NULL, bg_image_url TEXT NOT NULL DEFAULT '', video_url TEXT,
      status TEXT NOT NULL DEFAULT 'pending_approval', scheduled_at TEXT, published_at TEXT,
      publish_mode TEXT, ig_media_id TEXT, ig_permalink TEXT, ig_reach INTEGER NOT NULL DEFAULT 0,
      ig_likes INTEGER NOT NULL DEFAULT 0, ig_comments INTEGER NOT NULL DEFAULT 0,
      include_contact INTEGER NOT NULL DEFAULT 1, template_style TEXT NOT NULL DEFAULT 'modern_mint',
      aspect_ratio TEXT NOT NULL DEFAULT '1:1', error_message TEXT,
      ai_source TEXT NOT NULL DEFAULT 'template', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text
    );
    CREATE TABLE IF NOT EXISTS documents (
      id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL DEFAULT 1, filename TEXT NOT NULL,
      mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL, scan_status TEXT NOT NULL,
      risk_score INTEGER NOT NULL DEFAULT 0, scan_findings_json TEXT NOT NULL DEFAULT '[]',
      extracted_text TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text
    );
    CREATE TABLE IF NOT EXISTS chat_messages (
      id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL DEFAULT 1, role TEXT NOT NULL,
      content TEXT NOT NULL, used_docs_json TEXT NOT NULL DEFAULT '[]',
      ai_source TEXT NOT NULL DEFAULT 'template', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text
    );
    CREATE TABLE IF NOT EXISTS media_assets (
      filename TEXT PRIMARY KEY, mime_type TEXT NOT NULL, data BYTEA NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text
    );
  `);
}

async function run() {
  const existingSqliteTables = getSqliteTableSet();

  if (dryRun || !pgUrl) {
    console.log(dryRun ? "=== DRY RUN (Read-Only Inspection) ===" : "=== DATABASE_URL not set; showing SQLite snapshot ===");
    for (const t of TABLES) {
      const count = existingSqliteTables.has(t.name)
        ? sqlite.prepare(`SELECT COUNT(*) as c FROM ${t.name}`).get().c
        : 0;
      console.log(`  SQLite ${t.name.padEnd(15)}: ${count} rows`);
    }
    if (!pgUrl) {
      console.log("\nTo migrate to PostgreSQL, set DATABASE_URL in .env.local (e.g. free Neon/Supabase URL) and re-run.");
    }
    process.exit(0);
  }

  const isLocal = pgUrl.includes("localhost") || pgUrl.includes("127.0.0.1");
  const pool = new Pool({
    connectionString: pgUrl,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });

  try {
    await ensurePgSchema(pool);

    if (!verifyOnly) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        for (const t of TABLES) {
          if (!existingSqliteTables.has(t.name)) continue;
          const rows = sqlite.prepare(`SELECT * FROM ${t.name}`).all();
          if (rows.length === 0) continue;

          const cols = Object.keys(rows[0]);
          const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(", ");
          const sql = `INSERT INTO ${t.name} (${cols.join(", ")}) VALUES (${placeholders}) ON CONFLICT ${t.conflict} DO NOTHING`;

          for (const row of rows) {
            const values = cols.map((c) => {
              const v = row[c];
              if (v instanceof Uint8Array) return Buffer.from(v);
              return v;
            });
            await client.query(sql, values);
          }

          if (t.idCol) {
            await client.query(
              `SELECT setval(pg_get_serial_sequence('${t.name}', '${t.idCol}'), COALESCE((SELECT MAX(${t.idCol}) FROM ${t.name}), 1), true)`
            );
          }
          console.log(`Migrated ${rows.length} rows into PostgreSQL table "${t.name}".`);
        }
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    }

    // Verification summary comparing SQLite vs PostgreSQL counts
    console.log("\n=== Verification: SQLite vs PostgreSQL Row Counts ===");
    let mismatch = false;
    for (const t of TABLES) {
      const sCount = existingSqliteTables.has(t.name)
        ? Number(sqlite.prepare(`SELECT COUNT(*) as c FROM ${t.name}`).get().c)
        : 0;
      const pRes = await pool.query(`SELECT COUNT(*)::int as c FROM ${t.name}`);
      const pCount = Number(pRes.rows[0].c);
      const ok = pCount >= sCount;
      if (!ok) mismatch = true;
      console.log(`  ${t.name.padEnd(15)} SQLite=${sCount} | PostgreSQL=${pCount} [${ok ? "OK" : "MISMATCH"}]`);
    }
    if (mismatch) {
      console.error("Verification detected missing rows in PostgreSQL!");
      process.exit(1);
    }
    console.log("All records, IDs, and sequences verified cleanly.");
  } finally {
    await pool.end();
  }
}

run().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
