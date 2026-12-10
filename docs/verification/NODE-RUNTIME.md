# Node runtime alignment — 24.x

Decided: 2026-12-02
Target: **Node 24.x**

## Why

- Node 20 reached end of life on 2026-04-30.
- `@supabase/supabase-js` 2.110.0 dropped Node 20; the installed 2.111.0 already declares `node >=22`.
- Next 16.4.6 requires `node >=20.9`; Vitest 4.1.12 supports `^20 || ^22 || >=24`; Vite 7.3.8 requires `^20.19 || >=22.12`.
- Local development is Node 24.16.0 and `@types/node` is 24.x, so 24 keeps runtime and types aligned.
- Vercel supports 22.x, 24.x and 26.x.

## Changes

| File | Change |
|---|---|
| `.nvmrc` | `24` |
| `.github/workflows/ci.yml` | `node-version: 24` |
| `package.json` | `"engines": { "node": "24.x" }` |

No dependency versions changed in this phase.

## Verification on Node 24.16.0

| Check | Result |
|---|---|
| `npm ci` | PASS |
| `npm run lint` | PASS |
| `npx tsc --noEmit` | PASS |
| `npm test` | PASS — 88 tests |
| `npm run build` | PASS — route table unchanged |

## v5.0.0 Vercel resolution

`package.json` declares `"engines": { "node": "24.x" }`. Current Vercel
documentation says a valid `engines.node` major overrides the project Node.js
selection, so the dashboard does not need a separate change. Verify the actual
build's Node version in its Vercel log. The project setting and a deployment
were not inspected or changed for this release preparation.
