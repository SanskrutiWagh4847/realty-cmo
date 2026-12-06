# RealtyCMO — AI Chief Marketing Officer for Flats & Plots

A simple, minimal web application acting as an AI Chief Marketing Officer (CMO) for real estate businesses selling **Flats** and **Plots**.

## Core Modules
1. **Content Campaign Studio (Main Task)**: Generates branded Instagram **Posts** and **9:16 Reels** for your flats & plots. Every generated Post/Reel enters an **Approval Queue** waiting for user approval, and then uploads automatically to your Instagram profile (via Meta Instagram Graph API, or Sandbox Mode locally).
2. **Sales Analysis**: Tracks revenue, units sold across Flats vs Plots, site-visit conversion rates, and top channels.
3. **Predict Sales**: Forecasts the next 3–6 months of Flat & Plot sales with an interactive marketing reach simulator.
4. **CMO Strategy Chatbot & Malicious Document Scanner**: Accepts strategy PDF, DOCX, TXT, and CSV files, scans them through a 3-layer security scanner (magic-byte check, active script/macro/shell detection, prompt-injection blocking), and grounds marketing advice only in **SAFE** documents.

---

## Requirements Setup Guide

### 1. Database Support
- **Local / VS Code (Ready out-of-the-box):** Uses built-in Node.js SQLite (`node:sqlite`), automatically creating `./data/realty-cmo.db` on first run with sample Flats & Plots data. No external DB installation needed.
- **Production Upgrade (Optional):** Swap `src/lib/db.ts` queries to PostgreSQL (e.g. Supabase or Neon) when deploying to multiple team members.

### 2. Google Gemini API Key
1. Go to [Google AI Studio](https://aistudio.google.com/apikey) and sign in with your Google account.
2. Click **Create API Key** and copy the key (`AIza...`).
3. Open `.env.local` in VS Code and paste:
   ```env
   GEMINI_API_KEY=your_key_here
   GEMINI_MODEL=gemini-2.5-flash
   ```
*(If left empty, the app runs in Local Smart Template mode so you can still test all flows.)*

### 3. Meta for Developers Account (Auto-Upload to Instagram)
Meta only allows automated publishing to **Instagram Business** or **Creator** accounts linked to a **Facebook Page**:
1. Switch your Instagram account to **Professional → Business** in Instagram mobile settings, and link it to a Facebook Page you manage.
2. Go to [Meta for Developers](https://developers.facebook.com/) → **My Apps** → **Create App** → choose **Other** → **Business**.
3. Add the **Instagram Graph API** (or Facebook Login for Business) product.
4. Request/enable permissions: `instagram_basic`, `instagram_content_publish`, `pages_show_list`, `instagram_manage_insights`.
5. In **Graph API Explorer**, generate a Long-Lived User/Page Access Token and fetch your `instagram_business_account` ID (`META_IG_USER_ID`).
6. Because Meta's servers must download your exported Post `.png` or Reel video over HTTPS, run a tunnel like `ngrok http 3000` during local testing and put that `https://...` URL in `PUBLIC_BASE_URL`.
7. Update `.env.local`:
   ```env
   INSTAGRAM_DEMO_MODE=false
   META_APP_ID=your_app_id
   META_APP_SECRET=your_app_secret
   META_IG_USER_ID=your_ig_business_user_id
   META_ACCESS_TOKEN=your_long_lived_token
   PUBLIC_BASE_URL=https://your-ngrok-url.ngrok-free.app
   ```

---

## Run in VS Code
1. Open VS Code → **File → Open Folder...** → select `realty-cmo`.
2. Open Terminal in VS Code (`Ctrl + ~`).
3. Install dependencies (if not already installed):
   ```bash
   npm install
   ```
4. Start the app:
   ```bash
   npm run dev
   ```
5. Open **http://localhost:3000** in your browser.
