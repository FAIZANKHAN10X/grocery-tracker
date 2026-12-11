# Testing

Tests use [Vitest](https://vitest.dev) in a Node environment and live next to
the code they cover (`*.test.ts`, `*.test.tsx` under `src/`).

```bash
npm test              # run all tests once
npm run test:watch    # watch mode
npx vitest run src/utils/money.test.ts   # one file
```

CI runs install, lint, type generation, typecheck, all tests, and a production
build on every pull request (`.github/workflows/ci.yml`).

## What is covered

| Area | Examples |
|------|----------|
| Money and settlement | `src/utils/money.test.ts`, `src/services/financial-invariants.test.ts` |
| Server actions and auth gates | `src/app/actions/actions.test.ts`, `src/lib/request-gate.test.ts` |
| Allowlist | `src/lib/auth/allowlist.test.ts` |
| Services / Supabase | `src/services/supabase/*.test.ts`, `src/services/integration.workflows.test.ts` |
| PWA and service worker | `src/lib/pwa.test.ts`, `src/lib/pwa/update-state.test.ts` |
| UI primitives | `src/components/ui/*.test.tsx` |
| Utilities | `src/utils/*.test.ts` |

## Financial golden cases

`docs/verification/FINANCIAL-GOLDEN.md` defines the expected totals for a small
set of purchases with partial payments. Keep these consistent when changing
money or settlement code. The invariant tests assert that paid amounts never
exceed totals and that balances reconcile.

## Adding tests

- Prefer behaviour over implementation details.
- Test server actions and RPC callers with a mocked Supabase client rather than
  a live database.
- Add a regression test with every bug fix that touches money, auth, caching,
  or PWA update behaviour.
- Never weaken an auth, allowlist, or money assertion to make a test pass.

## Manual QA

Run the production build (`npm run build && npm start`) before browser or PWA
checks; the service worker does not register in development. The verification
checklist in [SELF_HOSTING.md](SELF_HOSTING.md#6-run-and-verify-locally) covers
sign-in, the allowlist, money arithmetic, and PWA endpoints. Real-device
installation remains a manual check.
