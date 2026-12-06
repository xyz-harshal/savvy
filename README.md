# Vestron Reels — AI Instagram Reels Vault

A lightweight personal web app that receives Instagram Reels you DM to your secondary Instagram Professional account, categorizes them automatically with **Gemini 2.5 Flash** (using caption, your note, and thumbnail), stores them in **Neon Postgres**, and lets you browse, search, and watch previews from anywhere.

## Stack
- **Next.js** (App Router + API Routes on Vercel)
- **Neon** (`@neondatabase/serverless` Postgres)
- **Google Gemini API** (`@google/genai` with `gemini-2.5-flash`)
- **Meta Instagram Messaging Webhook** (`/api/webhook`)

---

## 1. Local Setup

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Fill in your keys in `.env.local`:
   - `DATABASE_URL`: Create a free Postgres project at [console.neon.tech](https://console.neon.tech) and copy the connection string. (The `reels` table is created automatically on first request, or you can run `db/schema.sql` manually.)
   - `GEMINI_API_KEY`: Create a free API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
   - `SITE_PIN`: Choose a PIN/password for your personal dashboard.
   - `SESSION_SECRET`: Any random 32+ character string.
   - `META_VERIFY_TOKEN`: Any secret string you'll paste into Meta's Webhook setup.
   - `META_APP_SECRET`: From Meta Developer Dashboard → App Settings → Basic.
3. Run locally:
   ```bash
   npm run dev
   ```

---

## 2. Deploy to Vercel

1. Push this repo to GitHub and import it in [vercel.com](https://vercel.com).
2. Add all environment variables from `.env.local` in **Vercel → Project Settings → Environment Variables**.
3. Deploy and note your live HTTPS URL (e.g. `https://your-app.vercel.app`).

---

## 3. Connect Your Instagram Bot (Meta Developer Dashboard)

1. Switch your secondary Instagram account to a **Professional account** (Creator or Business) and enable **Allow access to messages** in Instagram **Settings → Messages and story replies → Message controls**.
2. Go to [developers.facebook.com](https://developers.facebook.com), create an App, and add the **Instagram** product (**Instagram API with Instagram Login**).
3. Keep the app in **Development Mode**, add your bot account (and your personal account) under **App Roles → Testers**, and complete the OAuth login / token generation for your bot account.
4. Under **Instagram → Webhooks**:
   - **Callback URL:** `https://your-app.vercel.app/api/webhook`
   - **Verify Token:** The exact `META_VERIFY_TOKEN` you set in Vercel
   - Click **Verify and Save**, then subscribe to **`messages`**.
5. DM any Reel from your personal Instagram account to your bot account—it will appear in your Vestron dashboard within seconds!
