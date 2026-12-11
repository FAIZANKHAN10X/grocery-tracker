# Contributing to Grocery Tracker

Thanks for helping. This is a focused, single-user app, so small, well-tested
changes are preferred over broad rewrites.

## Before you start

- Read [`AGENTS.md`](AGENTS.md) for architecture, invariants, and commands.
- For anything beyond a typo, open an issue describing the problem first.
- Security issues go through [`SECURITY.md`](SECURITY.md), not public issues.

## Development setup

```bash
npm install
cp .env.example .env.local   # add your own Supabase URL + anon key
npm run dev
```

The database schema lives in `supabase/migrations/`. See
[`docs/SELF_HOSTING.md`](docs/SELF_HOSTING.md) for creating a Supabase project
and applying migrations. Do not commit `.env.local` or any key.

## Workflow

1. Fork the repository and create a branch:
   `feat/short-description`, `fix/short-description`, or `docs/short-description`.
2. Make the smallest coherent change.
3. Add or update tests.
4. Run the full checks locally:

   ```bash
   npm run lint
   npx tsc --noEmit
   npm test
   npm run build
   ```

5. Open a pull request. Fill in the template and link the issue.

## What good changes look like

- **Money:** use `src/utils/money.ts` and transactional RPCs; never duplicate
  settlement math in the client.
- **Auth:** keep the proxy, server guard, and action checks intact. Do not
  weaken RLS or the allowlist.
- **Database:** add a new timestamped migration; never edit an applied one.
- **UI:** reuse `src/components/ui` and existing tokens. Preserve the approved
  design direction and both themes.
- **PWA:** never cache Supabase responses or financial data.
- **Docs:** update the relevant doc when behaviour, env vars, or setup changes.

## Commit messages

Use conventional prefixes: `feat:`, `fix:`, `docs:`, `test:`, `chore:`,
`refactor:`. Keep the subject imperative and under ~72 characters.

## Review

CI must pass. A maintainer may ask for changes to scope, tests, or security
handling. By contributing you agree your work is licensed under Apache-2.0.
