# Phase 6 — Design System 2.0 foundation and Home

Status: **implemented locally, awaiting visual approval. Not committed, pushed
or deployed.**

Base: `1aec724 fix: complete phase 5 functional and accessibility pass`

No dependencies, SQL, migrations, RPC, auth, caching or financial behaviour
changed. No new financial features. The elastic bottom-navigation motion was not
touched.

## 1. Scope

This phase establishes the System Ledger world and rebuilds Home only.

- Replaced the emerald/warm-paper tokens with a cobalt-led, iOS-grouped system.
- Recoloured the app mark, favicon and install icons to the same cobalt squircle.
- Replaced Plus Jakarta Sans with the platform system stack.
- Removed the persistent brand top bar; brand remains on login, blocked and
  Settings surfaces.
- Added `Money`, `ScreenHeader` and `Group`; retuned Card, Button, Input,
  Select, SegmentedControl, StatCard, EmptyState, ErrorState and skeletons.
- Rebuilt Home: outstanding balance lead, period-scoped spent / paid / trips
  strip, needs-attention list, recent-trips list. Removed the Home shortcut
  grid; every destination remains reachable from the dock and Settings.
- Preserved the full INR formatter, date-range scope, all routes and financial
  data sources.
- Rewrote `DESIGN.md`; added `PRODUCT.md`.

Other screens inherit the tokens and shared primitives but keep their existing
layouts until the Home direction is approved.

## 2. Key implementation notes

### Accent

Cobalt `#0f4fb5` light / `#8ab4ff` dark was chosen over ink blue. It keeps
7.48:1 on white (light) and 8.15:1 on `#1c1c1e` (dark), while avoiding the
archival-navy read of `#1f3a8a`. One tint only; no gradients.

### Money

`Money` calls the single INR formatter and splits only the final paise group
for display at `0.7em`. The visible split is `aria-hidden`; a visually hidden
full formatted string is the accessible name, so a screen reader reads
“₹1,234.50” rather than “₹1,234 point 50”. Tight inline metrics can opt out of
the split so the paise stay full-size.

### Scroll-edge signature

`ScreenHeader` places the large title in normal flow and a fixed 48px frosted
toolbar above it. Two IntersectionObserver sentinels 24px apart provide
hysteresis:

- scrolling down condenses when the title bottom leaves the viewport;
- scrolling up expands only after 24px of title is visible again.

There is no scroll listener and no rAF. Only opacity changes. The compact bar is
`aria-hidden`, so the screen keeps one accessible title and does not duplicate
the hero amount for assistive tech.

### Material

Only the scroll-edge toolbar is frosted. The dock stays opaque because it is
transformed every frame; animating a backdrop filter there is the more
expensive choice. Recipe: opaque fallback, then
`backdrop-filter: blur(16px) saturate(160%)` at 82% white / 85% dark.
`prefers-reduced-transparency: reduce` removes the filter and paints the opaque
surface. `prefers-contrast: more` strengthens text and divider tokens.

### Surfaces

Light: white rows on `#f2f2f7`. Dark: `#1c1c1e` rows around true black. Grouped
containers are 24px with a 1px divider inset to the text column (16px default).
Cards are flat: no border, no shadow. `--shadow-card` is `none`.

## 3. Verification

| Check | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `npm run lint` | pass |
| `npm test` | 18 files, 240 tests pass |
| `npm run build` | pass (Next.js 16.4.6, 16 routes) |
| Impeccable `detect` on changed UI source | 0 anti-patterns; 3 advisory notes |

The three advisory notes are the pre-existing spring easings in the approved
elastic dock and sheet motion (`--ease-spring`, `slide-up-spring`). They are
retained because the dock contract is out of scope for this phase.

Impeccable’s source scan uses regex matching; element-level tiny-text and
low-contrast rules did not run. A rendered scan of the public `/login` and
`/blocked` pages also found 0 anti-patterns, with four advisory notes (the three
spring easings plus one pre-existing single-word last line on `/blocked`).
Authenticated Home cannot be scanned without a sign-in. Contrast was therefore
checked by computing every token pair directly.

### Contrast (WCAG AA)

| Pair | Light | Dark |
|---|---:|---:|
| ink on surface | 21.00 | 17.01 |
| ink-muted on surface | 7.54 | 10.10 |
| ink-subtle on surface | 5.23 | 5.22 |
| ink-subtle on canvas | 4.69 | 6.44 |
| brand-600 on surface | 7.48 | 8.15 |
| white / on-brand on brand-600 | 7.48 | 9.05 |
| success on success-soft | 5.13 | 6.60 |
| warning on warning-soft | 4.53 | 6.39 |
| danger on danger-soft | 4.54 | 4.93 |
| ink-muted on frosted bar over black | 4.94 | — |
| ink-muted on frosted bar over cobalt | 5.61 | — |
| ink on frosted bar (worst) | 13.75 | 10.67 |

Lowest normal-text pair is `ink-subtle` on light canvas at 4.69:1, and the
lowest pair inside the scroll-edge bar is `ink-muted` over black content at
4.94:1. Large money display pairs are all above 5:1. The compact bar prints the
amount in solid `ink` rather than the warning/success tone so it cannot fall
below AA over arbitrary frosted content.

## 4. Not verified here — manual pre-release

The authenticated Home screen cannot be rendered by the agent: the app is
single-user gated with Google OAuth and no isolated profile or screenshot flow
is permitted. Static analysis cannot prove visual quality or real-device
performance. The following remain outstanding:

- Home at 360, 390 and desktop widths, light and dark.
- Scroll-edge hysteresis and flicker at the exact threshold on a real device.
- The signature amount’s legibility over the frosted bar at both themes.
- Reduced transparency and reduced motion on iOS/Android.
- Safari and ProMotion 120Hz dock performance and GPU layer counts.
- Touch targets and one-handed reach on hardware.
- Authenticated skeleton → content handoff with no vertical jump.
- The metric strip stacks to three rows below 375px so long amounts are never
  clipped; confirm the stacked form at 320px.

The Pre-release checklist contains the corresponding release gates.
