# Phase 8 — Native interactions and motion

Status: **implemented locally, awaiting visual approval. Not pushed, merged or
deployed. Phase 9 not started.**

Base: `5aff3e7 feat(design): extend System Ledger across working screens`

No financial logic, authentication, SQL, migrations, RPC, RLS, query/caching or
route changes. No dependencies added. No screen composition or System Ledger
identity changed. The elastic dock's spring integrator, scroll-minimisation
driver, indicator geometry, hit-target separation, hit areas and hidden-route
re-entry were not modified.

## 1. Audit findings

| Finding | Action |
|---|---|
| `Page` used `animate-page` with a transform. The Ledger's settlement bar is `position: fixed` inside it, so the transform transiently became its containing block on every mount. | Removed the page entrance entirely. Content now paints immediately. |
| Button press used `active:scale-[0.97]` while its transition list named `transform`; `scale` is an independent property, so the press/release was not actually transitioned. | Added the shared `.tap` rule that transitions `scale` plus colour, with a faster press than release. |
| Sheet keyframes used `both`, retaining `translateY(0)` as a permanent transform (extra layer, unnecessary containing block). | Sheet/backdrop entrances use `backwards`; the transform is dropped after the animation. |
| Segmented control swapped the active background instantly; no continuity between selections. | Added a transform-only percentage thumb. No measurement, no width animation. |
| Refresh dimming and skeleton timing were untokenized (`transition-opacity`, bare `animate-pulse`). | Tokenized the refresh fade; skeleton pulses are consistently `motion-safe`. |
| Overlay backdrop appeared with a hard cut while the panel animated. | Backdrop fades over 150ms; the sheet rises 14px over 300ms with a decelerating drawer curve. |
| Ledger selection state and bulk bar appeared with no transition, and the check mark popped. | Selection card and fixed bar get short fade/rise entrances; check mark gets a 150ms scale/fade. |
| Selection-mode controls animate no rows during filtering/paging (already good). | Preserved. |
| Scroll-edge toolbar already uses two IntersectionObserver sentinels with a 24px dead zone. | Preserved; only the duration was moved to the motion token. |
| Elastic dock already keeps React out of the frame loop and writes CSS variables from one rAF. | Preserved unchanged. |

Skeleton blocks each pulse independently. They are opacity-only, bounded by the
viewport, short-lived, and `motion-safe`; this was accepted rather than adding a
second animation architecture or shimmer.

## 2. Motion language

Tokens in `src/index.css`:

| Token | Value | Use |
|---|---|---|
| `--ease-spring` | `cubic-bezier(.34,1.56,.64,1)` | Protected dock springs; login card pop |
| `--ease-out-quart` | `cubic-bezier(.25,1,.5,1)` | Press release, thumb, selection, bars |
| `--ease-out-quint` | `cubic-bezier(.22,1,.36,1)` | General deceleration |
| `--ease-drawer` | `cubic-bezier(.32,.72,0,1)` | Sheets (no overshoot) |
| `--ease-standard` | `cubic-bezier(.2,0,0,1)` | Refresh opacity changes |
| `--duration-press` | `90ms` | Press-in |
| `--duration-fast` | `150ms` | Colour, backdrop, check |
| `--duration-base` | `220ms` | Selection card, bars, thumb |
| `--duration-sheet` | `300ms` | Sheet rise |

- **Press**: `.tap` scales to `0.96` on the `scale` property, 90ms in and 150ms
  out, with colour/opacity on the same clock. Applied to buttons, icon buttons
  and small pills. Full-width list rows use tonal feedback only (60ms active
  duration) so nothing distorts under the finger.
- **Selection**: the segmented thumb is positioned with
  `width: calc(100% / n)` and `translateX(index * 100%)`. Rapid selections
  retarget from the current computed transform. The active/inactive text colour
  transitions over 150ms.
- **Surfaces**: overlay backdrops fade; sheets rise 14px and decelerate. The
  Ledger selection card fades over 4px; the fixed settlement bar rises 10px.
  All use `backwards` fill.
- **Route transitions**: none. A full-screen fade or slide would either delay
  useful content or conflict with browser navigation and fixed descendants.
  Navigation is instant, matching the native expectation.
- **Loading**: refresh dims cached content to 70% over 220ms
  `--ease-standard`; skeletons keep stable geometry and only pulse under
  `motion-safe`.

## 3. Performance

- Every new animation uses `transform`/`scale`/`opacity`. Nothing animates
  width, height, inset, blur or filter.
- No new `requestAnimationFrame`, scroll listener, `IntersectionObserver` or
  measurement loop. The segmented thumb and page geometry are percentage-based.
- No continuous idle animation is added. After entrances settle,
  `document.getAnimations()` reports none on the instrumented public page.
- No `will-change` was added. The dock's existing declarations are unchanged.
- No new dependency, UA detection or feature-gated motion path.

Frame-budget targets for manual review (not measurements): 16.67ms at 60Hz,
11.11ms at 90Hz, 8.33ms at 120Hz.

## 4. Accessibility and scope protection

- `prefers-reduced-motion: reduce`: removes page/sheet/selection/rise/check
  animations, the segmented thumb transition and the press scale. Colour,
  opacity, focus and state feedback remain. The dock snaps and never
  auto-minimises, as before.
- `prefers-reduced-transparency` and `prefers-contrast` overrides are unchanged.
- Focus trapping, focus restoration, scroll locking, submission guards and
  Escape/backdrop rules in `Overlay` are unchanged.
- Keyboard radiogroup behaviour, the roving tab stop and 44px targets are
  unchanged.
- Auth, schema/RPC/RLS, services, caching, validation and financial actions are
  untouched.
- Dock geometry, physics, hit targets, clearance, minimisation and re-entry are
  untouched.

## 5. Verification

| Check | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `npm run lint` | pass |
| `npm test` | 19 files, 248 tests pass |
| `npm run build` | pass (Next.js 16.4.6, all routes) |
| Elastic navigation regression tests (`spring`, `dockMotion`) | pass, unchanged |
| New motion tests (`motion.test.ts`, segmented thumb) | 8 tests pass |
| Impeccable `detect --changed` | 0 anti-patterns; 2 intentional spring advisories |
| Impeccable `detect` on all components/screens/layouts/app/CSS | 0 anti-patterns; same 2 advisories |
| Graphify `update .` | refreshed (AST-only) |

The two advisories are the protected dock `--ease-spring` token and the login
card pop. They are intentional and were not removed to silence the scanner.

### Non-authenticated browser instrumentation

A headless Chrome probe loaded the public `/login` page (no authentication, no
stored profile) and read computed styles:

| Probe | Result |
|---|---|
| Idle animations after entrance (900ms) | `[]` |
| `main` transform | `none` |
| `.tap` transition property | `scale, background-color, color, border-color, box-shadow, opacity` |
| Pressed after 70ms | `scale: 0.960`, `:active` true |
| Released after 250ms | `scale: none`, `:active` false |
| Emulated `prefers-reduced-motion: reduce` | entrance animation `none`; transition list loses `scale` |
| Reduced-motion press | `:active` true, `scale: none` |

This proves the press plumbing, reduced-motion override and idle state in a
real browser engine. It is **computed-style instrumentation**, not a frame-time
measurement, and the login page does not contain the dock, ledger selection,
segmented thumb or sheets.

## 6. Not verified here — manual pre-release

- Authenticated screens at 320/360/390/420 and desktop, light and dark.
- Segmented thumb continuity under rapid tapping and keyboard arrow changes on
  device.
- Sheet entrance with the keyboard open, safe areas and the dock.
- Ledger selection/bulk-bar entrance while the fixed bar is visible; no jump.
- Press feedback and scroll behaviour on low-end Android and older Safari.
- Frame timings on 60/90/120Hz hardware; GPU layer counts; memory.
- Skeleton → content handoff on each route; no flash or replay.
- Reduced motion, reduced transparency and increased contrast on hardware.

Impeccable's source scan is regex-based; element-level tiny-text and contrast
rules did not run. The finish-reviewer sub-agent workflow was unavailable in
this harness, so review was performed in-thread alongside `detect` — a degraded
review, not the full agent pass.
