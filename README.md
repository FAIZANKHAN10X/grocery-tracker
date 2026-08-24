# Grocery Tracker

Personal grocery expense and credit tracker. Log what you buy, what you paid, and what you still owe — optionally by store.

> **Audience:** One person (not a shop-owner CRM).  
> **Stack:** Next.js (App Router) · TypeScript · Tailwind CSS v4 · Supabase

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in values
npm run dev                  # http://localhost:3000
```

```bash
npm run build
npm start
```

```bash
npm run lint
```

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase **anon** (public) key |

Copy `.env.example` → `.env.local`. Never commit real keys.

Environment variables are the **only** configuration source — the Settings
page shows a read-only integration status card and intentionally offers no
URL/key override.

## Deploy on Vercel

1. Import this repo into a Vercel project (Next.js is auto-detected).
2. Set **Environment Variables** for Production (and Preview if desired):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Deploy. Build command: `next build` (default).

No custom server, serverless functions, or service_role key are required.

## Security assumptions

- This app uses the **browser Supabase client** with the **anon** key only.
- **Authentication (Google) and Row Level Security (RLS) are live**: every
  table carries own-data policies (`user_id = auth.uid()`), ownership is
  forced by trigger on insert, and `claim_unowned_data()` permanently refuses
  to run once any row is owned (migration C).
- Multi-step writes (payments, purchase + items, settlement resyncs) run as
  **transactional Postgres RPCs**, so money math cannot tear mid-flight.
- `NEXT_PUBLIC_*` values are embedded in the client bundle. Anyone who can load the site can see them.
- Treat production data accordingly: this is a single-user setup; a second
  Google account can neither see nor claim your rows.

### Never use the service_role key

The **service_role** key bypasses RLS and has full database access. It must:

- **Never** appear in frontend code
- **Never** be set as a `NEXT_PUBLIC_*` variable
- **Never** be committed to git
- **Never** be configured in this app’s Vercel env for client use

Only the **anon** key belongs in this repository’s runtime.

### Current limitations

- Google sign-in only (no email/password)  
- Offline **data editing** not supported (PWA shell works offline; Supabase needs network)  
- Row Level Security scopes data per signed-in user  

### Auth (Google)

1. Enable Google provider in Supabase Auth.  
2. Add redirect URL: `https://YOUR_DOMAIN/auth/callback` (and `http://localhost:3000/auth/callback` for local).  
3. Apply SQL in order (do **not** skip A):  
   - **A** `20260801180000_auth_ownership_columns.sql` — `user_id`, trigger, indexes, claim RPCs (**no RLS**)  
   - Sign in with Google → **Assign Data** if prompted (claim unowned rows)  
   - Confirm no rows remain with `user_id IS NULL`  
   - **B** `20260801180100_auth_enable_rls.sql` — enable RLS + ownership policies  
4. Applying B before claiming would hide legacy unowned rows from normal table reads.

## Progressive Web App (PWA)

- Installable on Android Chrome, desktop Chrome, and iOS Safari (Add to Home Screen).
- Manifest: `/manifest.webmanifest` · theme `#0f766e` · standalone display.
- Service worker caches **static shell/assets only** — never Supabase API responses or financial data.
- Test install with a **production** build (`npm run build && npm start`); the SW does not register in `next dev`.

## Architecture

```
UI → hooks → @/services → services/supabase (live)
                       → services/mock (retained, not default)
```

- Routes: `src/app/**`
- Screens: `src/screens/**`
- Domain: Purchase · Payment · Store · LedgerSummary

## Routes

| Path | Screen |
|------|--------|
| `/` | Dashboard |
| `/purchases` | Purchases |
| `/purchases/new` | Add purchase |
| `/purchases/:purchaseId` | Purchase detail |
| `/ledger` | Credit ledger |
| `/stores` | Stores |
| `/payments` | Payments |
| `/reports` | Reports |
| `/settings` | Settings / More |

Legacy redirects: `/home` → `/`, `/customers/*` → `/stores`.

See `SKILL.md` for product rules and coding conventions.
