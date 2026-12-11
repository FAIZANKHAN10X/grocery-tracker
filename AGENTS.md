# AGENTS.md

Canonical engineering handbook for anyone (human or agent) working on Grocery
Tracker. Read this before changing code. Other agent files (`CLAUDE.md`,
`GEMINI.md`, `.github/copilot-instructions.md`) point here.

## What this project is

A single-user grocery expense and credit tracker: log purchases (receipts with
items), record payments, and see what is still owed per store. Built as an
installable PWA. It is **not** a multi-tenant CRM or point-of-sale system.

- **Stack:** Next.js 16 App Router · React 19 · TypeScript · Tailwind CSS v4 ·
  Supabase (Postgres, Auth, RLS)
- **Runtime:** Node 24 (`engines` + `.nvmrc`)
- **Deploy target:** Vercel (default Next.js build, Turbopack)

## Commands

```bash
npm install          # install dependencies
cp .env.example .env.local   # then fill in Supabase values
npm run dev          # local dev server (http://localhost:3000)
npm run lint         # ESLint
npx tsc --noEmit     # type check (next typegen first if routes changed)
npm test             # Vitest (all tests)
npm run build        # production build
npm start            # serve the production build
```

The service worker does **not** register in `next dev`; test PWA behaviour with
`npm run build && npm start`.

## Environment

| Variable | Required | Notes |
|----------|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Public anon key only |
| `ALLOWED_USER_IDS` | no | Comma-separated Supabase user IDs |
| `ALLOWED_USER_EMAILS` | no | Comma-separated Google emails (case-insensitive) |
| `NEXT_PUBLIC_ACCESS_CONTACT_URL` | no | `http(s):` or `mailto:` shown on `/blocked` |

If **both** allowlist variables are unset the private-app gate is disabled and
a warning is logged. Production deployments should set at least one. Never use
or commit a `service_role` key.

## Architecture map

```
src/app/**            routes, layouts, server actions, route handlers
src/screens/**        page-level UI composition
src/components/**     reusable UI (ui/, settings/, lists/, overlays/)
src/hooks/**          client state and data hooks
src/services/**       data access (supabase/ live, mock/ dev only)
src/lib/**            auth, supabase clients, caching, perf, PWA helpers
src/utils/**          money, formatting, cn
src/types/**          domain types
supabase/migrations/  database schema, RLS, triggers, RPCs
```

Data flow: **page → screen → hook → `@/services` → Supabase**. UI never imports
seed data, the Supabase client, or mock internals directly.

- Money is stored as integer minor units and rounded through `src/utils/money.ts`.
- Multi-step writes (purchase + items, payments, settlement) go through
  transactional Postgres RPCs, not client-side loops.
- Domain rows are snake_case in Postgres and mapped to camelCase types in
  `src/services/supabase/mappers.ts`.

## Invariants — do not break

1. **Money math** stays cent-exact and transactional. Do not move settlement or
   payment writes into the client.
2. **RLS stays enabled** on every user table; policies scope rows to
   `user_id = auth.uid()`. Ownership is forced by trigger on insert.
3. **Authorization is enforced three times:** proxy/middleware, server layout/
   page guard, and each server action. Never rely on the layout alone.
4. **Anon key only** in the browser. No service-role key in code, env, or logs.
5. **Protected routes** redirect unauthenticated users to `/login` and
   non-allowlisted users to `/blocked`. Keep both paths intact.
6. **PWA shell caching** must never cache Supabase responses or financial data.
7. **Design system** tokens and the approved Velto-derived layouts are
   intentional; do not restyle screens as part of unrelated work.

## Where to change what

| Task | Start here |
|------|------------|
| Add/modify a screen | `src/app/(app)/<route>/page.tsx` + `src/screens/` |
| Add a data operation | `src/services/supabase/`, then a server action if it writes |
| Change schema / RLS / RPC | new file in `supabase/migrations/` (never edit applied ones) |
| Auth or allowlist | `src/lib/auth/`, `src/lib/supabase/`, `src/app/auth/` |
| PWA / service worker | `public/sw.js`, `src/lib/pwa*`, `public/manifest.webmanifest` |
| Design tokens | `src/index.css`, `src/velto.css`, `docs/DESIGN.md` |
| Product rules | `docs/PRODUCT.md`, `docs/PRODUCT_SPEC.md` |

## Testing

- Vitest, node environment, files colocated as `*.test.ts` / `*.test.tsx`.
- Financial golden cases: `docs/verification/FINANCIAL-GOLDEN.md`.
- CI (`.github/workflows/ci.yml`) runs install, lint, typegen, typecheck,
  tests, and a production build on every PR.

Add or update tests for behaviour changes. Do not weaken auth, allowlist, or
money assertions to make a test pass.

## Conventions

- TypeScript strict; prefer explicit types at boundaries.
- Tailwind v4 utilities; shared components in `src/components/ui`.
- Keep server-only code out of client components (`"use client"` boundary).
- Small, focused commits; conventional prefixes (`feat:`, `fix:`, `docs:`).
- Update docs when behaviour, env vars, or setup steps change.

## Documentation index

| Doc | Purpose |
|-----|---------|
| `README.md` | Overview and quickstart |
| `docs/SELF_HOSTING.md` | Deploy an independent instance from scratch |
| `docs/ARCHITECTURE.md` | Layers and data flow |
| `docs/DATABASE.md` | Schema, RLS, RPCs, migration order |
| `docs/TESTING.md` | Test strategy and commands |
| `docs/PRIVACY.md` | Data handling |
| `docs/FAQ.md` | Troubleshooting |
| `CONTRIBUTING.md` | Contribution workflow |
| `SECURITY.md` | Vulnerability reporting |
| `docs/DESIGN.md` | Visual system |
| `docs/PRODUCT.md`, `docs/PRODUCT_SPEC.md` | Product scope and rules |
