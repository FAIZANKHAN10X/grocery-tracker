# Grocery Tracker

Personal grocery expense and credit tracker. Log what you buy, what you paid, and what you still owe — optionally by store.

> **Status:** Frontend foundation with mock services. Supabase not integrated yet.  
> **Audience:** One person (not a shop-owner CRM).

## Stack

- React + TypeScript + Vite
- Tailwind CSS v4
- React Router
- Lucide React
- Service layer ready for Supabase swap

## Quick start

```bash
npm install
npm run dev
```

```bash
npm run build
```

## Architecture

```
UI → hooks → @/services → mock (today) | Supabase (future)
```

Domain: **Purchase · Payment · Store · LedgerSummary**

## Routes

| Path | Screen |
|------|--------|
| `/` | Dashboard |
| `/purchases` | Purchases |
| `/purchases/new` | Add purchase |
| `/ledger` | Credit ledger |
| `/stores` | Stores |
| `/payments` | Payments |
| `/reports` | Reports |
| `/settings` | Settings / More |

See `SKILL.md` for product rules and coding conventions.
