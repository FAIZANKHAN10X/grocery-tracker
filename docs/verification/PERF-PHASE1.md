# Phase 1 — Authentication and bootstrap optimisation

Status: **implemented locally, awaiting approval**. No commit, push, merge or
deployment was performed. No Phase 2 work was started.

Date: 2026-12-04
Branch: `feat/nav-motion` (HEAD `8542d23`, 6 commits ahead of
`origin/feat/nav-motion`)
Baseline: Phase 0 authenticated production report in
`docs/verification/PERF-PHASE0.md`

## 1. Scope

Phase 1 removes avoidable auth overhead and the client rendering gate without
weakening access control:

- one request-scoped server auth resolution shared by the protected layout and
  pages in the same RSC render;
- server-side authorisation for every protected route, including the three
  routes that previously had no server check;
- independent authorisation inside every server action, including the
  allowlist check;
- a non-blocking client session boundary seeded with the server-authorised
  identity;
- session lifecycle handling for expired/revoked sessions and sign-out.

Not changed: Google OAuth configuration, authorised accounts, environment
variables, database policies/migrations, RLS, navigation layout, PWA/service
worker, skeletons and UI design.

## 2. Implementation summary

### P1.1 — Shared server auth

New `src/lib/auth/allowlist.ts` contains the single allowlist rule previously
embedded in the proxy. Both the proxy and the server render tree import it.

New `src/lib/supabase/server-auth.ts` provides:

- `getRequestAuth()` — `React.cache()` wrapper around `createClient()` +
  `auth.getUser()`. It resolves to `{ supabase, user }` or `null` and fails
  closed on errors.
- `decideAuth()` — pure rule returning `allowed`, `unauthenticated` or
  `blocked`.
- `requireAllowedUser()` — page/layout guard; redirects to `/login` or
  `/blocked`.
- `requireAllowedUserForAction()` — action guard; returns a typed failure
  instead of redirecting.

The protected layout and every `(app)` page call `requireAllowedUser()`. Inside
one RSC render the layout and page share the cached result, so the allowlist
and `getUser()` work is not repeated per component. The proxy still performs
its own validation: `cache()` does not cross the proxy/RSC boundary.

### P1.2 — Remove the client SSR gate

- `src/app/(app)/layout.tsx` is now an async server component. It authorises the
  request, seeds `AuthProvider` with `{ id, email }`, and wraps the app in
  `SessionBoundary`.
- `src/components/auth/RequireAuth.tsx` was deleted. The old
  “Checking session…” / “Redirecting to sign in…” gate no longer blocks the
  server-rendered shell.
- `src/contexts/AuthProvider.tsx` accepts `initialUser`, starts unblocked when
  seeded, exposes `ready`, and hydrates the full session in the background with
  `getSession()` + `onAuthStateChange`.
- `AuthProvider` moved out of the root layout. A new `(public)` route group
  layout provides an unseeded provider for `/login` and `/blocked`; `/offline`
  and the not-found page do not depend on auth.
- `AccountHeader` falls back to the email local-part while metadata hydrates.

### P1.3 — Session lifecycle

- New `POST /auth/signout` route: same-origin check, best-effort remote
  revocation, always clears auth cookies, `Cache-Control: no-store`.
- Client `signOut()` prefers the server route, falls back to the browser client
  when offline, clears local scope when remote revocation fails, and then
  verifies `getSession() === null` before treating sign-out as complete.
- New `GET /auth/session` route returns only `allowed` / `unauthenticated` /
  `blocked` with `no-store` — never an id, email, token or timing.
- `SessionBoundary` revalidates on window focus / tab visibility (throttled to
  once per 60 s), clears the local session and redirects on `unauthenticated`,
  and routes to `/blocked` on `blocked`.

### P1.4 — Independent enforcement and query gating

- Every protected page, including `/purchases/new`, `/settings` and
  `/purchases/[purchaseId]`, now calls `requireAllowedUser()` on the server.
- `createPurchase`, `updatePurchase`, `deletePurchase`, `createPayment`,
  `deletePayment` and `settlePurchases` call
  `requireAllowedUserForAction()` before input/service work. A blocked account
  is rejected before any service call.
- `useAsync` gained an optional `enabled` flag. Data screens hold their first
  client fetch until the browser session is ready, while still rendering the
  server-seeded payload. The flag defaults to `true`, so callers that do not
  pass it are unaffected.
- `ClaimUnownedDataDialog` and the settings Supabase health probe wait for
  `ready` before querying. Add Purchase disables submission until ready.

## 3. Auth request flow

### Before

Document request:

1. Proxy `getUser()` — JWT validation with Supabase Auth + allowlist.
2. Page `createClient()` + `getUser()` — second JWT validation.
3. Server streams HTML, but `(app)/layout.tsx` wraps `AppLayout` in the client
   `RequireAuth` gate. `AuthProvider` starts `loading = true`, so the user sees
   “Checking session…” until the browser reads its session.
4. Client screens mount and can fire data queries independently of that gate.

Server action: `createClient()` + `getUser()` only; no allowlist check.

### After

Document request:

1. Proxy `getUser()` — unchanged single validation + shared allowlist.
2. RSC layout `requireAllowedUser()` → one `getUser()`; the page’s
   `requireAllowedUser()` reuses the cached result in the same render.
3. Server streams the app shell with the authorised identity already seeded.
   `SessionBoundary` sees the user and renders children immediately.
4. Background `getSession()` hydrates the full session and flips `ready`; data
   screens then run their normal client fetches. The server-seeded data is
   already on screen.

Server action: `requireAllowedUserForAction()` → independent `getUser()` +
allowlist; blocked/expired requests return a typed failure before the service.

### Validation counts

| Path | Before | After |
| --- | --- | --- |
| Document navigation | 2 `getUser()` (proxy + page) + client gate | 2 `getUser()` (proxy + one cached RSC call) + no client gate |
| Client navigation (RSC) | 2 `getUser()` (proxy + page) | 2 `getUser()` (proxy + one cached RSC call) |
| Server action | 1 `getUser()`, no allowlist | 1 `getUser()` + allowlist |
| Client `getSession()` | local cookie read | local cookie read, in background |

Phase 1 does **not** reduce the number of network validations per document
request. It removes the client-side blocking gate, makes the server guard safe
to call from multiple components without multiplying validations, and closes
the missing allowlist check in actions. The earlier “one validation per
document request” claim is withdrawn: React `cache()` is scoped to one RSC
render and cannot dedupe the proxy.

## 4. Changed files

New:

- `src/lib/auth/allowlist.ts`
- `src/lib/auth/allowlist.test.ts`
- `src/lib/supabase/server-auth.ts`
- `src/lib/supabase/server-auth.test.ts`
- `src/components/auth/SessionBoundary.tsx`
- `src/app/(public)/layout.tsx`
- `src/app/auth/session/route.ts`
- `src/app/auth/signout/route.ts`

Moved (URLs unchanged):

- `src/app/login/*` → `src/app/(public)/login/*`
- `src/app/blocked/*` → `src/app/(public)/blocked/*`

Deleted:

- `src/components/auth/RequireAuth.tsx`

Modified:

- `src/lib/supabase/middleware.ts`
- `src/contexts/AuthProvider.tsx`
- `src/app/layout.tsx`
- `src/app/(app)/layout.tsx`
- `src/app/(app)/page.tsx`
- `src/app/(app)/purchases/page.tsx`
- `src/app/(app)/purchases/new/page.tsx`
- `src/app/(app)/purchases/[purchaseId]/page.tsx`
- `src/app/(app)/ledger/page.tsx`
- `src/app/(app)/payments/page.tsx`
- `src/app/(app)/stores/page.tsx`
- `src/app/(app)/reports/page.tsx`
- `src/app/(app)/settings/page.tsx`
- `src/app/actions/purchases.ts`
- `src/app/actions/payments.ts`
- `src/app/actions/ledger.ts`
- `src/hooks/useAsync.ts`
- `src/screens/DashboardPage.tsx`
- `src/screens/PurchasesPage.tsx`
- `src/screens/CreditLedgerPage.tsx`
- `src/screens/PaymentsPage.tsx`
- `src/screens/StoresPage.tsx`
- `src/screens/ReportsPage.tsx`
- `src/screens/PurchaseDetailPage.tsx`
- `src/screens/AddPurchasePage.tsx`
- `src/components/settings/AccountHeader.tsx`
- `src/components/settings/SupabaseStatusSection.tsx`
- `src/components/auth/ClaimUnownedDataDialog.tsx`
- `src/app/(app)/server.test.ts`
- `src/app/actions/actions.test.ts`

Phase 0 instrumentation files (`src/lib/perf.ts`, `src/components/perf/*`,
`scripts/*`, services timing changes, verification JSON) remain from Phase 0
and are not part of the Phase 1 behavioural change.

## 5. Security verification

Runtime checks were executed against a local production build
(`next start`) with no real session, a bogus auth cookie, and a structurally
valid but expired/unsignable auth cookie. No credentials, real tokens or user
data were used.

| Check | Result |
| --- | --- |
| Unauthenticated `/`, `/purchases`, `/ledger`, `/payments`, `/reports`, `/stores`, `/settings`, `/purchases/new`, `/purchases/:id` | `307` → `/login`; redirect body contains only the target path |
| Bogus auth cookie on `/purchases` | `307` → `/login` |
| Expired-shaped auth cookie on `/purchases` | `307` → `/login?reason=expired` and `Set-Cookie` clearing the stale auth cookie |
| `/auth/session` without or with a bogus cookie | `200` `{"status":"unauthenticated"}`, `Cache-Control: no-store`, no identity fields |
| `POST /auth/signout` without a session | `200` `{"remoteRevoked":false}`, `no-store` |
| `POST /auth/signout` with a foreign `Origin` | `403`, `no-store` |
| Public `/login`, `/blocked`, `/offline` | `200` |
| Page guard: no user / validation throw | redirects to `/login`; test asserts no data access |
| Page guard: authenticated non-allowlisted | redirects to `/blocked` |
| Action guard: no user / validation throw | typed failure; service not called |
| Action guard: authenticated non-allowlisted | typed failure; service not called |
| Action guard: allowed | delegates with the request-scoped server client |
| Allowlist matching | id or case-insensitive email, exact match only; no partial match |
| RLS / data isolation | migrations unchanged: owner policies on `stores`, `purchases`, `purchase_items`, `payments`; owner trigger still forces `user_id = auth.uid()`; no service-role key introduced |

RLS isolation was verified statically (policies and migrations are unchanged).
No database credentials or service-role key were used, and no live
cross-account query was executed.

Security properties retained:

- Access remains restricted to the authorised account; the proxy still
  validates and gates every non-public path.
- Protected pages enforce independently of the proxy and of the persistent
  layout.
- Server actions enforce independently and reject blocked accounts before any
  data work.
- Expired/revoked sessions fail closed on the next server request and stale
  auth cookies are cleared.
- No protected content is served to unauthenticated users; no auth bypass or
  service-role key was added.
- Sign-out verifies local session removal instead of assuming success.

## 6. Regression results

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | pass |
| `npm run lint` | pass |
| `npm test` | 11 files, **146 tests passed** (127 before Phase 1) |
| `npm run build` | pass; all protected routes dynamic, `/login` and `/blocked` static, `/auth/session` and `/auth/signout` present |

Build route table:

```text
ƒ /                    ƒ /ledger             ƒ /payments
ƒ /purchases           ƒ /purchases/[id]     ƒ /purchases/new
ƒ /reports             ƒ /settings           ƒ /stores
○ /login               ○ /blocked            ○ /offline
ƒ /auth/callback       ƒ /auth/session       ƒ /auth/signout
ƒ Proxy (Middleware)
```

Existing navigation is untouched: `AppLayout` and its navigation components
were not modified, and moving `/login` and `/blocked` into a route group keeps
their public URLs unchanged.

## 7. Performance position

No new production measurement was taken, so **no production improvement is
claimed**. The Phase 0 authenticated baseline remains the comparison point:
meaningful content roughly 2.0–2.5 s on data routes, 0.52–0.57 s on Add
Purchase/Settings, and an SPA data skeleton around 1.4 s median.

The expected effect of Phase 1 is earlier first paint on authenticated document
loads because the client “Checking session…” gate is gone and the server-
rendered shell is seeded with the authorised identity. Confirming that effect
requires a new authenticated production run, which is outside the permitted
Phase 1 verification because it needs a real Google session / browser profile.

## 8. Remaining limitations

- The proxy and the RSC render still each call `getUser()`: two network
  validations per document request. The optional proxy→RSC header handoff
  (P1.1b) was not implemented and needs separate approval.
- `cache()` deduplication is per RSC render only. Server actions validate
  independently by design.
- `/purchases/[purchaseId]` still loads its data on the client after
  hydration (now gated on `ready`); it is not server-rendered.
- No automated authenticated browser verification was possible under the
  constraints (no Google sign-in, no isolated Chrome profile, no credential
  access). Real allowed-user SSR, refresh-token rotation, revoked-access
  focus handling and sign-out were not exercised end-to-end in a browser.
- The focus/visibility recheck is throttled to once per 60 s and is not a
  background timer. An idle visible tab may keep already-rendered content
  until the next navigation or focus; new data is still denied by RLS and
  action checks. This is a stale-render window, not an access bypass.
- RLS was verified statically, not by executing queries as two live accounts.
- The allowlist is enforced in the app request path (proxy, RSC guard, action
  guard), not in Postgres. A non-allowlisted user who calls the Supabase API
  directly with a valid token is still subject to RLS, which only exposes rows
  owned by `auth.uid()`. `claim_unowned_data` remains `SECURITY DEFINER` and
  unchanged; tightening that boundary would require a database policy change
  outside Phase 1.
- If `ALLOWED_USER_IDS` and `ALLOWED_USER_EMAILS` are both unset, the gate is
  disabled for local development (existing behaviour, logged). Production
  configuration was not changed.
- `/login` is statically cached; signed-in visitors are redirected by the
  proxy on navigation and by the client provider. No protected content is in
  that page.
- No commit, push, merge or deployment was performed; the production
  deployment is still the Phase 0 build.

## 9. Reversibility

Each part can be reverted independently:

- delete `src/lib/auth/allowlist.ts`, `src/lib/supabase/server-auth.ts` and the
  two new route handlers; restore the proxy’s inline allowlist and the pages’
  original `createClient()` + `getUser()` blocks;
- restore `RequireAuth.tsx` and the original `(app)/layout.tsx`; move
  `/login` and `/blocked` back out of `(public)`;
- remove `initialUser`/`ready` usage and the `enabled` option; `enabled`
  defaults to `true`, so screens can drop it without behavioural change;
- revert the action guards to `createClient()` + `getUser()`.

No database migration, environment variable or OAuth setting was changed, so
there is no data or configuration rollback.
