# SmartLife — Personal Productivity Ecosystem

SmartLife is a free-tier-friendly, offline-capable Progressive Web App (PWA) for personal task management, habit tracking, goal tracking, rule-based daily planning, gamification, and productivity analytics.

## Tech Stack (100% Free Development & Deployment)

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4
- **Charts & Icons:** Recharts + Lucide React
- **Offline & PWA:** Dexie.js (IndexedDB) + `vite-plugin-pwa` (Workbox)
- **Backend / Auth / DB / Storage:** Supabase Free Tier (PostgreSQL + RLS + Auth + Storage)
- **Hosting:** Vercel Hobby (Free Tier)

## Local Development Setup ($0)

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Create a free Supabase project**
   - Sign in at [supabase.com](https://supabase.com) and create a free project.
   - In the Supabase SQL Editor, run the two migrations in order:
     1. `supabase/migrations/20261130000001_initial_schema.sql`
     2. `supabase/migrations/20261130000002_rls_functions_storage.sql`
   - (Alternative if you have Docker Desktop: run `npx supabase start` and `npx supabase db reset`).

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase project's **Settings → API** page. Never put the `service_role` key in `.env`.

4. **Start the dev server**
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start Vite development server
- `npm run typecheck` — Run strict TypeScript check (`tsc -b --noEmit`)
- `npm run lint` — Run `oxlint` across `src` and `tests`
- `npm run test` — Run Vitest unit & offline queue tests
- `npm run build` — Build production bundle + Workbox service worker (`dist/`)

## Free Deployment to Vercel

1. Push this repository to GitHub (free).
2. Import the repository in [vercel.com](https://vercel.com) using the **Hobby (Free)** plan.
3. Add Environment Variables in Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_URL` (your `https://<project>.vercel.app` URL)
4. Deploy. `vercel.json` handles SPA routing and security headers automatically.
5. In Supabase **Authentication → URL Configuration**, add your Vercel URL (`https://<project>.vercel.app/**`) to **Redirect URLs**.
