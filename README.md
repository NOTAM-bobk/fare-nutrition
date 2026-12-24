# Fare — AI Nutrition Tracker

**Fare** (“nutrition made clear”) is a responsive AI nutrition tracker inspired by Cal AI. Photograph a meal, describe it in words, or pick from a food library; Fare estimates the items, portions, and nutrients so you can review, correct, and save them in a few seconds. Built with React, TypeScript, Tailwind CSS, Supabase, and Cloudflare Pages.

> Nutrition estimates are educational starting points, not medical advice. Fare does not prescribe calorie deficits, and it turns calorie targets off for minors.

## Features

- **Accounts & onboarding** — email/password sign-up and sign-in, email confirmation, password reset, persistent sessions, protected routes, and a six-step onboarding flow that builds gentle starting targets from age, body data, activity level, goal, diet preferences, and allergies.
- **Scan a meal** — take a photo (mobile camera capture), upload JPEG/PNG/WEBP, or type a description. Review each identified food, edit names, adjust grams (nutrition recalculates), remove mistakes, add missing foods, set meal type and time, and save.
- **Food library & manual entry** — searchable library of common foods and dishes with calories, macros, fiber, and micronutrients; favorites; custom foods; saved meals built from multiple foods; one-tap re-add.
- **Diary & history** — day-by-day log with previous/next navigation and a calendar picker, meal detail sheets, edit or delete entries, macro breakdowns, and water history with quick-add and custom amounts.
- **Dashboard & goals** — daily progress for calories, protein, carbs, fat, fiber, and water; logout/undo; suggested targets; toggle any goal on or off; metric/imperial units.
- **Insights** — 7/14/30-day and custom ranges, calorie and per-nutrient trend charts (protein, carbs, fat, fiber, water), macro distribution, logging rhythm, most-logged foods, meal timing, and consistency insights.
- **Fare Coach** — a context-aware assistant that reads your diary, goals, preferences, and allergies. With no AI key it uses a built-in rule-based coach; with a key it calls a server-side model.
- **Settings & privacy** — profile, preferences, allergies, time zone, units, theme (light/dark/system), JSON/CSV/PDF export, remove meal photos, clear food history, and permanent account deletion.
- **Demo mode** — “Explore the demo” loads two weeks of sample meals in `localStorage`, no account needed.

## Tech stack

React 19 · TypeScript · Vite 8 · Tailwind CSS v4 · React Router 7 · Supabase (Auth, Postgres + RLS, Storage) · Recharts · Framer Motion · lucide-react · Radix Dialog/Switch · Cloudflare Pages + Pages Functions · Vitest.

## Quick start

Requirements: Node 20+ and npm, plus a Supabase project.

```bash
npm install
cp .env.example .env.local   # then fill in the two VITE_ values
npm run dev                  # http://localhost:3000
```

### 1. Create the Supabase schema

Open your Supabase project → **SQL Editor**, paste the contents of
[`supabase/migrations/202612230001_initial_schema.sql`](supabase/migrations/202612230001_initial_schema.sql), and run it (or use `supabase db push` with the Supabase CLI).

That migration creates:

- `profiles`, `nutrition_goals`, `food_entries`, `food_ingredients`, `water_entries`, `saved_foods`, `saved_meals`, `chat_messages`
- Row Level Security on every table, scoped to `auth.uid()`
- A trigger that bootstraps a profile and default goals for each new user
- A `delete_my_account()` RPC that permanently removes the signed-in user
- A **private** `meal-photos` storage bucket with per-user folder policies

### 2. Configure Supabase Auth URLs

In Supabase → **Authentication → URL Configuration**:

- **Site URL:** `http://localhost:3000` for local development (change it to your deployed URL before launch)
- **Redirect URLs:** add `http://localhost:3000/**` (and later `https://<your-domain>/**`)

Email sign-up is enabled by default. Supabase's built-in email sender is rate-limited and intended for testing; configure custom SMTP before launch.

**Google sign-in (optional):** enable the Google provider in Supabase → **Authentication → Providers** and add your Google OAuth client ID and secret. Fare checks the project's enabled providers at runtime and shows the “Continue with Google” button automatically once Google is enabled. Add `https://<your-domain>/auth/callback` to both Supabase's redirect URLs and the Google console's authorized redirect URI (`https://<project-ref>.supabase.co/auth/v1/callback`). Until then, the app shows email/password and demo entry only.

### 3. Environment variables

| Variable | Where it lives | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env.local` / Cloudflare build variables | Supabase project URL (safe to expose) |
| `VITE_SUPABASE_ANON_KEY` | `.env.local` / Cloudflare build variables | Supabase publishable/anon key (safe to expose; RLS protects data) |
| `AI_API_KEY` | Cloudflare Pages secret / `.dev.vars` | Optional server-side AI provider key. **Never** put this in a `VITE_` variable |
| `AI_BASE_URL` | Cloudflare Pages env / `.dev.vars` | OpenAI-compatible base URL (default `https://api.openai.com/v1`) |
| `AI_MODEL` | Cloudflare Pages env / `.dev.vars` | Model name (default `gpt-4o-mini`; use a vision-capable model for photo scans) |

Never expose a Supabase `service_role` key in this app.

## Optional AI (Cloudflare Pages Functions)

The `functions/api/` folder contains:

- `POST /api/analyze` — image (JPEG/PNG/WEBP data URL) and/or text description → structured meal items with portions and nutrients
- `POST /api/assistant` — question + compact diary context → coach reply
- `GET /api/health` — service status and whether AI is configured

**Without `AI_API_KEY`:** these routes return `503 AI_NOT_CONFIGURED` and the app transparently falls back to:

- a built-in text estimator (food library matching, counts, grams, ounces, slices, preparation names, generic labelled estimates for unknown foods)
- a color-palette plate template for photos, clearly labelled as a guess
- a rule-based Fare Coach that answers from the user's actual diary and respects diet preferences and allergies

**With `AI_API_KEY`:** photos and descriptions are analyzed by an OpenAI-compatible vision model, and the coach uses the model with the user's diary context. Responses are validated and clamped server-side. If the provider fails or times out, the app falls back to the built-in estimator/coach.

The AI routes apply a best-effort per-IP rate limit per Cloudflare isolate (12 meal analyses and 30 coach replies per minute). For a hard global limit, add a Cloudflare WAF rate-limiting rule in front of `/api/*`.

To use AI while testing Pages Functions locally, create `.dev.vars` (git-ignored):

```bash
AI_API_KEY=your-key
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

## Deploy to Cloudflare Pages

The app is a static Vite SPA in `dist/` with Pages Functions in `functions/`, SPA fallback in `public/_redirects`, and security/cache headers in `public/_headers`. The repo pins Node `22.23.4` (`.nvmrc`), installs devDependencies even when Cloudflare sets `NODE_ENV=production` (`.npmrc`), and enables `nodejs_compat` for Functions in `wrangler.toml`.

### Option A — Wrangler direct upload

```bash
npx wrangler login
npm run cf:deploy        # builds, then deploys dist/ + functions/ to the fare-nutrition Pages project
```

- The Vite build reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `.env.local` (or your shell environment) and bakes them into the static bundle. These are publishable values, protected by RLS.
- Add runtime secrets to the Pages project so `/api/*` can use AI (optional):

```bash
npx wrangler pages secret put AI_API_KEY --project-name fare-nutrition
npx wrangler pages secret put AI_BASE_URL --project-name fare-nutrition
npx wrangler pages secret put AI_MODEL --project-name fare-nutrition
```

### Option B — Git integration

Connect the repository in Cloudflare → **Workers & Pages → Create → Pages → Connect to Git**:

- Production branch: `main`
- Framework preset: Vite (or none)
- Build command: `npm run build`
- Build output directory: `dist` (also set by `pages_build_output_dir` in `wrangler.toml`)
- Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (and optionally `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`) under **Settings → Variables and Secrets** for Production (and Preview if wanted). `functions/` is deployed automatically.

### After the first deploy

1. In Supabase → **Authentication → URL Configuration**, set **Site URL** to `https://<your-project>.pages.dev` (or your custom domain) and add `https://<your-project>.pages.dev/**` to **Redirect URLs**. Without this, confirmation and password-reset emails redirect to `localhost:3000`.
2. Open `/api/health` on the deployed site to confirm Functions are live and whether AI is configured.
3. Optional: add a custom domain in Cloudflare Pages, then add that domain to Supabase's Site URL/Redirect URLs.

Local Pages preview (static + Functions + `.dev.vars`):

```bash
npm run cf:dev           # http://localhost:3000
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on `0.0.0.0:3000` |
| `npm run build` | Type-check and build the production SPA into `dist/` |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | TypeScript check for the app |
| `npm test` | Vitest unit tests (nutrition math, meal analysis, coach routing, Pages Functions + rate limiting) |
| `npx tsc -p functions/tsconfig.json` | Type-check the Cloudflare Pages Functions |
| `npm run cf:dev` | Build and run Cloudflare Pages locally with Functions |
| `npm run cf:deploy` | Build and deploy to Cloudflare Pages with Wrangler |

## Project structure

```
src/
  components/        UI primitives, app shell, food browser/picker, meal detail sheet, date navigator
  context/           AppContext (auth, cloud + demo persistence, CRUD, coach)
  lib/               analyzer, foodDatabase, nutrition, assistant, cloud, supabase, demoData, images, export
  pages/             Login, AuthCallback, ResetPassword, Onboarding, Dashboard, Scanner, Diary, Goals, Analytics, Assistant, Settings, NotFound
  styles.css         Tailwind v4 theme, fonts, light/dark tokens
functions/api/       Cloudflare Pages Functions: analyze, assistant, health, shared utilities
supabase/migrations/ PostgreSQL schema, RLS, triggers, account deletion RPC, storage policies
public/              Static images, _headers, _redirects
functions/           Cloudflare Pages Functions (deployed automatically)
tests/               Vitest tests
```

## Data, privacy & safety

- **Isolation:** every personal row is protected by RLS (`auth.uid()`), and meal photos live in a private bucket under `<user-id>/`. Images are viewed through short-lived signed URLs.
- **Demo mode:** an “Explore the demo” account runs entirely in `localStorage` under `fare-demo-v1`. Leave it from Settings → Sign out or delete demo data.
- **Account deletion:** removes the auth user, cascading profile, diary, goals, saved items, chat, and meal photos.
- **Exports:** JSON (profile, goals, meals, water), CSV (nutrition rows), and a printable PDF report are generated in the browser and never uploaded.
- **Estimates:** built-in values come from a curated food library; AI estimates and generic fallbacks are labelled as estimates. Allergen filtering is a guide — always check packaging and ask when eating out.
- **Coach scope:** educational, habit-focused guidance only; it does not diagnose or treat conditions and does not encourage restrictive eating.
