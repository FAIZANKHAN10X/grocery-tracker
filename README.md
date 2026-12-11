<p align="center">
  <img src="public/icons/icon-192.png" width="72" height="72" alt="Grocery Tracker app icon" />
</p>

<h1 align="center">Grocery Tracker</h1>

<p align="center">
  A calm, installable expense and credit tracker for household groceries.<br />
  Log a receipt, record full or partial payments, and always know what you still owe.
</p>

<p align="center">
  <a href="https://github.com/FAIZANKHAN10X/grocery-tracker/actions/workflows/ci.yml"><img src="https://github.com/FAIZANKHAN10X/grocery-tracker/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-blue.svg" alt="License: Apache-2.0" /></a>
  <a href=".nvmrc"><img src="https://img.shields.io/badge/node-24.x-brightgreen.svg" alt="Node 24" /></a>
</p>

Built for one person, not a shop-owner CRM. Runs on Next.js + Supabase and
installs as a PWA.

## Features

- **Receipt-style purchases** — items, quantities, unit prices, stores, dates.
- **Honest balances** — paid, remaining credit, and settlement state per trip.
- **Payments** — full or partial, applied transactionally.
- **Ledger and reports** — outstanding credit, spending by period and store.
- **Search and filters** — by date, store, status, or text.
- **Private by design** — Google sign-in, row-level security, optional allowlist.
- **Installable PWA** — offline app shell; financial data always requires network.
- **Light and dark themes** with a native-feeling motion system.

## Stack

| Layer | Choice |
|-------|--------|
| Framework | Next.js 16 (App Router, Turbopack build) |
| UI | React 19, Tailwind CSS v4, Lucide icons |
| Language | TypeScript (strict) |
| Data & auth | Supabase Postgres, Auth (Google OAuth), RLS |
| Tests | Vitest |
| Hosting | Vercel (or any Node 24 host) |

## Quick start

```bash
git clone https://github.com/FAIZANKHAN10X/grocery-tracker.git
cd grocery-tracker
npm install
cp .env.example .env.local   # fill in your Supabase values
npm run dev                  # http://localhost:3000
```

You need a Supabase project and a Google OAuth client. The full walkthrough —
database migrations, OAuth redirects, allowlist, deployment and verification —
is in **[docs/SELF_HOSTING.md](docs/SELF_HOSTING.md)**.

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build && npm start
```

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase **anon** key (public) |
| `ALLOWED_USER_IDS` | No | Comma-separated Supabase user IDs allowed to use the app |
| `ALLOWED_USER_EMAILS` | No | Comma-separated Google emails allowed to use the app |
| `NEXT_PUBLIC_ACCESS_CONTACT_URL` | No | Optional `http(s):` or `mailto:` shown on `/blocked` |

Environment variables are the only configuration source. There is no in-app
URL/key override.

### Allowlist behaviour

- Set `ALLOWED_USER_IDS` and/or `ALLOWED_USER_EMAILS` to restrict access.
- With **both unset**, the gate is disabled and a warning is logged — intended
  for local development only.
- A signed-in but unapproved account is redirected to `/blocked`.
- If configured, `NEXT_PUBLIC_ACCESS_CONTACT_URL` renders a contact button
  there; unsafe protocols are rejected and unset hides the button.

## Security model

- Browser code uses the **anon** key only. `service_role` is never used, never
  set as `NEXT_PUBLIC_*`, and must never be committed.
- Every table has RLS enabled with `user_id = auth.uid()` policies; ownership
  is forced by trigger on insert.
- Authorization is enforced in the proxy, the server page/layout guard, and
  every server action.
- Multi-step financial writes run as transactional Postgres RPCs.
- The service worker caches the static shell only — never Supabase responses or
  financial data.
- See **[SECURITY.md](SECURITY.md)** for reporting and **[docs/PRIVACY.md](docs/PRIVACY.md)**
  for data handling.

## Routes

| Path | Screen |
|------|--------|
| `/` | Dashboard |
| `/purchases` | Purchases |
| `/purchases/new` | Add purchase |
| `/purchases/:id` | Purchase detail |
| `/ledger` | Credit ledger |
| `/stores` | Stores |
| `/payments` | Payments |
| `/reports` | Reports |
| `/settings` | Settings |
| `/login`, `/blocked` | Public auth screens |

Legacy aliases: `/home` → `/`, `/customers/*` → `/stores`.

## Project structure

```
src/app/         routes, layouts, server actions, route handlers
src/screens/     page-level UI
src/components/  shared UI
src/hooks/       client data/state hooks
src/services/    Supabase and mock data services
src/lib/         auth, Supabase clients, caching, PWA, perf
src/utils/       money and formatting
supabase/        migrations, RLS, RPCs
docs/            setup, architecture, database, testing, design, product
```

## Documentation

- [Self-hosting guide](docs/SELF_HOSTING.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database, RLS and RPCs](docs/DATABASE.md)
- [Testing](docs/TESTING.md)
- [Privacy](docs/PRIVACY.md)
- [FAQ / troubleshooting](docs/FAQ.md)
- [Design system](docs/DESIGN.md)
- [Product scope](docs/PRODUCT.md) · [Product spec](docs/PRODUCT_SPEC.md)
- [Agent handbook](AGENTS.md) for Codex, Claude Code, Gemini/Antigravity, Copilot

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md) first. CI must pass before merge.

## License

Licensed under the [Apache License 2.0](LICENSE). Third-party notices are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
