# RealtyCMO — Complete Technical & Functional Project Documentation

**Project Directory:** `C:\Users\admin\.gemini\antigravity\scratch\realty-cmo`  
**Application Name:** RealtyCMO (AI Chief Marketing Officer for Real Estate — Flats & Plots)  
**Architecture Type:** Full-Stack Monolithic Web Application (Next.js App Router + Node.js SQLite + Python Media Engine + Gemini AI + Meta Instagram Graph API)

---

## 1. Complete Technology Stack & Exact Versions

### Frontend & Full-Stack Framework
- **Next.js `16.5.0`** (App Router with Turbopack)
- **React `19.3.1` & React DOM `19.3.1`**
- **TypeScript `7.0.2`** (strict mode enabled in `tsconfig.json`)
- **Tailwind CSS `4.3.5`** (`@tailwindcss/postcss`) — Architectural Slate (`#0F172A` / `#020617`) & Emerald (`#10B981` / `#059669`) UI theme
- **Lucide React `1.88.0`** — UI icon library

### Backend, Database & Security
- **Node.js `26.1.0`** runtime
- **Built-in SQLite (`node:sqlite` `DatabaseSync`)** loaded via `process.getBuiltinModule("node:sqlite")` (WAL mode + Foreign Keys enabled, stored at `./data/realty-cmo.db`)
- **Built-in `node:crypto`** — `scryptSync` salted password hashing + HMAC-SHA256 signed `HttpOnly` session cookies (`realty_cmo_session`)
- **JSZip `3.10.2`** — Pure-JS `.docx` (`word/document.xml`) text extraction

### Media Rendering & AI / Social Integrations
- **Python `3.14.2`**
- **Pillow (`PIL` `12.1.0`)** — Server-side 1080×1080 (`1:1`), 1080×1350 (`4:5`), and 1080×1920 (`9:16`) JPEG poster compositor (`scripts/render_media.py`)
- **`imageio-ffmpeg` `0.8.2`** — Bundled `ffmpeg` binary stitching multi-photo Reel scenes with `xfade` transitions + synthesized warm ambient chord audio (`.wav` → AAC) into H.264 `.mp4` Reels (`yuv420p`, `+faststart`)
- **Google Gemini REST API (`gemini-3.5-flash-lite`)** with automatic fallback chain (`gemini-3.5-flash-lite` → `gemini-flash-latest` → `gemini-2.5-flash-lite`) + grounded local template fallback
- **Meta Instagram Graph API (`v21.0`)** — Two-step container creation (`/{ig-user-id}/media`) + status polling + publishing (`/{ig-user-id}/media_publish`) + live Insights sync (`like_count`, `comments_count`, `reach`)

### Deployment
- **Docker (`Dockerfile` + `.dockerignore`)** — `node:22-bookworm-slim` base image installing Python 3, `pillow`, and `imageio-ffmpeg` for cloud hosting (Render.com, Hugging Face Spaces, Railway).

---

## 2. Complete File Structure (`realty-cmo/`)

### Configuration & Root Files
- `package.json` — Scripts (`dev`, `build`, `start`, `typecheck`) & dependencies
- `next.config.ts` — Enables `serverExternalPackages: ["node:sqlite"]` and `images.unoptimized: true`
- `tsconfig.json` — TypeScript configuration with `@/*` path alias
- `postcss.config.mjs` — Tailwind v4 PostCSS plugin
- `.env.local` / `.env.example` — Environment variables (`GEMINI_API_KEY`, `GEMINI_MODEL`, `SQLITE_DB_PATH`, `INSTAGRAM_DEMO_MODE`, `META_APP_ID`, `META_APP_SECRET`, `META_IG_USER_ID`, `META_ACCESS_TOKEN`, `PUBLIC_BASE_URL`)
- `Dockerfile` & `.dockerignore` — Containerized production deployment

### Core Libraries (`src/lib/`)
1. `src/lib/db.ts` — SQLite connection singleton, schema creation (`8` tables), automatic column migrations, and per-user workspace seeding (`seedDefaultWorkspace`).
2. `src/lib/auth.ts` — Password hashing (`scryptSync` + 16-byte random salt + `timingSafeEqual`), HMAC-SHA256 7-day session cookie creation/verification, `getSessionUser()`.
3. `src/lib/gemini.ts` — Multi-model Gemini REST client (`callGemini`), `generateCampaignContent` (JSON structured Post/Reel generator with no-contact toggle), and `generateStrategyChatReply` (multi-turn strategy chatbot grounded in inventory, sales, and safe docs).
4. `src/lib/media-render.ts` — Node-to-Python bridge invoking `scripts/render_media.py` with `PYTHONUTF8=1` and returning `/api/media/...` URLs.
5. `src/lib/instagram.ts` — `isMetaLiveConfigured()`, `ensureMetaCompatibleMedia()` (auto-upgrades legacy `.svg` to `.jpg`/`.mp4`), `publishCampaignToInstagram()`, and `processDueScheduledCampaigns()` scheduler worker.
6. `src/lib/forecast.ts` — `aggregateMonthlySales()` + `fitMultivariateUnitsModel()` (3×3 Ordinary Least Squares regression with ridge stabilization) + Pearson correlation $r$ + funnel conversion ratios + interactive reach simulator.
7. `src/lib/document-parser.ts` — Text extraction for `.txt`, `.md`, `.csv`, `.docx` (`jszip`), and `.pdf` (text stream literal parser).
8. `src/lib/security-scanner.ts` — 3-layer malicious document scanner (magic headers/extensions, active script/macro/shell signatures, and AI prompt-injection/exfiltration detection).

### Python Media Engine (`scripts/`)
- `scripts/render_media.py` — Pillow + `imageio-ffmpeg` compositor supporting 4 Poster styles (`modern_mint`, `split_card`, `luxury_dark`, `bold_offer`), `1:1` & `4:5` ratios, up to 3 amenity chips, multi-photo `xfade` MP4 Reel transitions, and pure-Python stereo ambient synth audio (`generate_ambient_wav`).

### API Routes (`src/app/api/`) — 14 Endpoints
1. `GET /api/health` — Public health check (DB status, Gemini configured boolean, Meta live status, row counts)
2. `POST /api/auth/register` — Registers client user (`user_id = 1` inherits existing workspace; `id > 1` gets isolated workspace)
3. `POST /api/auth/login` — Verifies `scrypt` password and sets `HttpOnly` session cookie
4. `POST /api/auth/logout` — Clears session cookie
5. `GET /api/auth/me` — Returns current authenticated user or `null`
6. `GET / POST / DELETE /api/properties` — CRUD for user's Flats & Plots inventory
7. `GET / POST /api/sales` — Sales analytics aggregation (KPIs, monthly Flats vs Plots revenue, channel ROI, IG reach) + log new sale
8. `GET /api/predict?horizon=3|6&reach=...` — Multivariate OLS sales forecast + funnel metrics
9. `GET /api/campaigns` — Runs `processDueScheduledCampaigns(user.id)` and lists campaigns
10. `POST /api/campaigns/generate` — Generates Post (`.jpg`) or Reel (`.mp4` + `.jpg` cover) in `pending_approval` state
11. `PATCH / DELETE /api/campaigns/[id]` — Supports `re_render`, `update_copy`, `attach_media`, `approve_publish`, `approve_schedule`, `reject`, and delete
12. `POST /api/campaigns/sync-insights` — Fetches live `like_count`, `comments_count`, and `reach` from Meta Graph API for published live posts
13. `GET / POST / DELETE /api/documents` — Lists scanned documents, uploads + runs 3-layer security scan, deletes documents
14. `GET / POST / DELETE /api/chat` — Multi-turn AI CMO chat grounded in `SAFE` documents + inventory + sales, plus clear chat
15. `GET / POST /api/settings` — Reads/updates per-user business profile and locally writes `GEMINI_API_KEY` / Meta keys into `.env.local`
16. `POST /api/upload-image` — Uploads custom society/plot photos (`.jpg`, `.jpeg`, `.png`, `.webp`, max 8 MB) to `public/uploads/`
17. `GET /api/media/[filename]` — Publicly serves generated `.jpg`/`.mp4` and uploaded photos with exact `Content-Type` headers (for browser preview & Meta Graph API ingestion)

### Frontend Components (`src/components/` & `src/app/`)
- `src/app/page.tsx` — Auth gate, dark Architectural Slate sidebar, real-time top status bar (20s polling + manual Sync), and tab router
- `src/components/AuthView.tsx` — Login & Register screen with real-estate gallery
- `src/components/OverviewTab.tsx` — Hero 3-photo showcase, 4 KPI cards, clickable portfolio cards, and module shortcuts
- `src/components/ContentStudioTab.tsx` — Custom Society / Saved Property mode, 4 design styles, `1:1`/`4:5`, no-contact toggle, multi-photo Reel picker, custom photo upload, Approval Queue with live poster editor & MP4 video player, and Scheduled/Failed/Published history with Retry & View on IG
- `src/components/SalesAnalysisTab.tsx` — Revenue & IG Reach KPIs, Flats vs Plots stacked bar chart, channel ROI, bookings table, and Log Sale form
- `src/components/PredictSalesTab.tsx` — Multivariate model explanation card, Pearson $r$, Reach-to-Booking funnel stats, Planned Monthly IG Reach slider (`30K`–`250K`), and 3/6-month forecast bars
- `src/components/ChatbotDocsTab.tsx` — Drag/upload document scanner with clean vs malicious demo buttons, security findings cards, and multi-turn Gemini chatbot
- `src/components/SetupTab.tsx` — Integration status cards, local API Key saver, Business Profile editor, and Flats/Plots Inventory manager with photo thumbnails

---

## 3. Database Schema (`data/realty-cmo.db`)

1. **`users`**: `id`, `full_name`, `business_name`, `email` (UNIQUE), `password_hash`, `role`, `created_at`
2. **`user_settings`**: `(user_id, key)` PK, `value` (`business_name`, `city`, `instagram_handle`, `whatsapp_number`, `target_audience`)
3. **`settings`**: `key` PK, `value` (stores system `auth_secret`)
4. **`properties`**: `id`, `user_id`, `title`, `property_type` (`flat|plot`), `location`, `area_sqft`, `price_lakhs`, `status`, `highlights`, `image_url`, `created_at`
5. **`sales_records`**: `id`, `user_id`, `month`, `property_type`, `property_title`, `units_sold`, `enquiries`, `site_visits`, `revenue_lakhs`, `ig_reach`, `ig_posts_count`, `channel`, `created_at`
6. **`campaigns`**: `id`, `user_id`, `property_id`, `property_title`, `property_type`, `content_type` (`post|reel`), `goal`, `headline`, `subheadline`, `spec_badge`, `hook`, `caption`, `hashtags`, `cta`, `best_time`, `audio_vibe`, `scenes_json`, `media_url`, `bg_image_url`, `video_url`, `status`, `scheduled_at`, `published_at`, `publish_mode`, `ig_media_id`, `ig_permalink`, `ig_reach`, `ig_likes`, `ig_comments`, `include_contact`, `template_style`, `aspect_ratio`, `error_message`, `ai_source`, `created_at`
7. **`documents`**: `id`, `user_id`, `filename`, `mime_type`, `size_bytes`, `scan_status` (`safe|blocked`), `risk_score`, `scan_findings_json`, `extracted_text`, `created_at`
8. **`chat_messages`**: `id`, `user_id`, `role` (`user|assistant`), `content`, `used_docs_json`, `ai_source`, `created_at`
