# Design — Grocery Tracker

## Approved Home and shared dock

The rendered [Velto prototype](https://newminds.studio/velto-app) is the primary
visual reference for Home and future screen work. The
[illustrated case study](https://newminds.studio/concept-velto) explains its
financial hierarchy and interactions. The approved Grocery Tracker
implementation below is canonical. Apply it to other screens as each screen is
approved. The System Ledger sections that follow describe the earlier surfaces
still in use across the app.

### Visual language

- **Hierarchy.** Use one dominant financial figure. Home leads with all-time
  credit and keeps date-filtered activity in its own sage panel. Owing and
  settled share the same balance surface and have explicit text. Volt marks
  the primary action. Attention and recent trips read as a continuous list
  on the canvas, with amounts aligned at the trailing edge.
- **Type.** Home and dock use locally served Manrope variable, weights
  400–800, with the system stack as fallback. The Home title is 32px mobile
  and 42px desktop, section titles are 22px, row titles and amounts are 14px,
  and row metadata is 11px. Large INR amounts use tabular numerals, weight
  600, and muted paise at 0.56em. Preserve the shared formatter, Indian
  grouping, and the single full amount exposed to assistive technology.
- **Spacing.** Home is a single column at phone widths with 22px gutters
  (16px below 360px). At 900px it splits into a balance and activity column
  and a receipt feed, within a 1104px maximum page width. Receipt rows are
  at least 68px high. Keep the section rhythm and service-driven order in
  the approved layout.
- **Materials.** Use a solid 29px-radius forest balance panel with quiet
  contour lines, a 22px sage activity surface, and 14px hero actions with
  44px targets. Outline Lucide icons sit in 42px tiles with 15px corners
  on standard-width receipts. Thin rules separate rows. The shared dock has
  one rounded 68px platter, a 54px tonal selection capsule, 22px Lucide
  icons, and 11px Manrope labels. A directional rim and soft ambient shadow
  define its edge.
- **Components.** Keep one clear action on the lead panel and use a quieter
  secondary action where needed. Use the keyboard-operable segmented
  control for period changes and retain labeled payment states in rows.
  Skeletons mirror the loaded columns and surfaces. The dock retains its
  four layers, spring physics, selection travel, and stable hit targets.

### Core tokens

The CSS defines the exact values. This table shows the main relationships.

| Role | Light | Dark |
|---|---|---|
| Canvas / primary ink | `#f4f6f0` / `#142e27` | `#101d18` / `#edf3e8` |
| Supporting ink / divider | `#51655b` / `#d6e0d3` | `#adbeaf` / `#33473c` |
| Balance / balance ink | `#142f28` / `#f1f7ec` | `#1f3b30` / `#f1f7ec` |
| Activity panel / icon tile | `#e1eace` / `#e6ece2` | `#283d2d` / `#263b30` |
| Primary action / action ink | `#d5fc65` / `#152e23` | `#d5fc65` / `#152e23` |
| Dock opaque base / selection | `#edf2e9` / `#d4e2d1` | `#22362c` / `#3f5a49` |
| Owed / paid text | `#80511f` / `#356149` | `#e9bc83` / `#b2d5b4` |

### Dock material hierarchy

1. **Optical.** Eligible Chromium profiles use the same-origin
   [rim distortion map](public/images/dock-lens-map.png) once it decodes.
   The clipped material layer combines SVG displacement with 1.5px blur and
   a 50% theme tint. The light filter lifts the darkest backdrop tones and
   the dark filter caps the brightest tones to keep labels legible. Selection,
   icons, labels and hit targets sit outside the filter.
2. **Frost.** The same platter uses 12px CSS backdrop blur and a stronger
   theme tint while the map loads, if it fails, or on other browsers with
   backdrop blur. The optical gate checks for a Chromium profile and CSS
   filter support, and excludes iOS browsers and iPad desktop mode.
3. **Opaque.** Use the theme base when blur is unavailable or the browser
   does not report `no-preference` for both reduced transparency and
   increased contrast. Increased contrast adds a clearer rim and selection
   outline. Forced colors use system colors and a visible selection outline.
   Reduced motion keeps the dock expanded and snaps selection while retaining
   the material allowed by the other preferences.

Only one backdrop layer is filtered. The map is static and the material adds
no rendering loop. Verification used Chromium, including simulated fallback
and accessibility settings. Physical Safari, Android and installed PWAs
remain unverified.

### Canonical files for future screens

| Reference | Files |
|---|---|
| Theme, typography, geometry, materials | [Home styles](src/home.css) owns the approved `--home-*` values and Manrope declarations. [Local fonts](public/fonts) contains the font assets and license. |
| Financial hierarchy and responsive composition | [DashboardPage](src/screens/DashboardPage.tsx) renders the balance, period control, attention list, and recent trips. [HomeHeader](src/components/home/HomeHeader.tsx), [HomePurchaseRow](src/components/home/HomePurchaseRow.tsx), and [HomeDataSkeleton](src/components/skeletons/PageSkeletons.tsx) show the matching components and loading anatomy. |
| Shared financial display and filters | [Money](src/components/ui/Money.tsx) and [SegmentedControl](src/components/ui/SegmentedControl.tsx) own the accessible rendering and interaction contracts. |
| Shared shell and dock | [AppLayout](src/layouts/AppLayout.tsx) owns the shell. [BottomNav](src/components/layout/BottomNav.tsx) owns navigation, [DockMaterial](src/components/layout/DockMaterial.tsx) owns the optical filter and its eligibility gate, and the dock section in [index.css](src/index.css) owns styling and fallbacks. [useElasticNav](src/hooks/useElasticNav.ts) and [dockMotion](src/utils/dockMotion.ts) own motion and geometry. |

## System Ledger on screens awaiting migration

**System Ledger** is an iOS 27–inspired operating surface, not a skin of iOS.
It borrows the native ideas that make a utility app feel trustworthy — grouped
insets, large titles, a collapsing scroll edge, tabular money — and uses none
of the decorative ones. There is no warm paper, no brand gradient, no
decorative glass, no bento grid, and no persistent brand bar.

The product is used one-handed, often immediately after a shop. The hierarchy
is therefore ruthless: what is still owed, what was spent and paid this period,
which trips need attention, and what happened recently. Brand lives in the
app icon, sign-in and Settings — not in the working surface. The mark itself is
a white basket on the cobalt squircle, so the icon and the interaction tint are
the same blue.

## Palette

Semantic tokens only (`--gt-*`, mapped through `@theme inline`). Never use raw
Tailwind palette classes in screens.

| Token | Light | Dark | Role |
|---|---|---|---|
| surface-muted | `#f2f2f7` | `#000000` | app canvas |
| surface | `#ffffff` | `#1c1c1e` | grouped rows, cards |
| surface-sunken | `#e5e5ea` | `#2c2c2e` | fields, wells, segmented track |
| ink | `#000000` | `#ffffff` | primary text |
| ink-muted | `#545458` | `#c7c7cc` | secondary text (≥4.5:1) |
| ink-subtle | `#6c6c70` | `#8e8e93` | meta text (≥4.5:1) |
| line / line-strong | `rgb(60 60 67 / .29)` / `.42` | `rgb(84 84 88 / .6)` / `.78` | dividers |
| brand-600 | `#0f4fb5` | `#8ab4ff` | the one interaction tint |
| brand-50 | `#eef3fc` | `#101a2c` | tinted fills |
| success | `#1b7434` / soft `#e8f3eb` | `#30d158` / soft `#1e3425` | settled, paid |
| warning | `#b25000` / soft `#f7eee5` | `#ff9f0a` / soft `#3c2e1b` | owed, due, partial |
| danger | `#d70015` / soft `#fbe7e9` | `#ff6961` / soft `#3c2727` | destructive, error |

Cobalt was chosen over ink blue after testing: `#0f4fb5` keeps 7.48:1 on white
and 6.71:1 on canvas while reading as a contemporary blue rather than archival
navy. Status colour is never the only signal: every badge carries a dot and a
label, and the hero carries a label plus dot.

Foreground pairs were contrast-tested in both themes. Lowest normal-text pair
is `ink-subtle` on light canvas at 4.69:1; all other text pairs are ≥5.1:1.
Solid `brand-600` takes white text at 7.48:1 (light) and dark ink at 9.05:1
(dark). Warning and danger text on their soft fills stay ≥4.5:1.

## Type

System stack only: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI",
Roboto, sans-serif`. This is deliberate — a utility app should use the platform
voice, and a packaged display face was reading as a training default.

- **Screen title**: 2rem → 2.25rem, weight 700, tracking −0.03em.
- **Body**: 15px with 1.4–1.5 leading; row titles 14px/500; meta 12–13px.
- **Section labels**: 12px, 600, uppercase, tracking-wide, solid `ink-muted`.
- **Money display** (`@utility money-display`): weight 700, tracking −0.04em,
  tabular numerals, line-height 1.05. `Money` splits the paise at `0.7em` so
  decimals stay attached and legible without becoming a superscript. Tight
  inline metrics can opt out of the split so the paise stay full-size. The full
  formatted string is exposed once to assistive tech.
- All currency goes through `formatCurrency` (INR, en-IN grouping, 2 decimals).

## Surfaces and shape

Light: white grouped rows on `#f2f2f7`; dark: `#1c1c1e` rows around true black.
Rows are opaque. Divider rhythm comes from a 1px inset rule aligned to the row
text (`--group-divider-inset`, default 16px), never from low-opacity text.

Radius is meaning, not decoration:

- `--radius-sm` 12px — rows and small tiles
- `--radius-md` 14px — fields, controls
- `--radius-lg` 20px — inner wells
- `--radius-xl` 24px — grouped containers
- `--radius-2xl` 34px — sheet top corners
- `--radius-full` — pills, segmented thumbs, buttons

Elevation is flat by default: `--shadow-card: none`. Shadows exist only where
something floats: the segmented thumb (`--shadow-thumb`), the dock
(`--dock-depth`) and sheets (`--shadow-float`). No card uses a border plus a
shadow.

## Chrome and the scroll-edge signature

System Ledger screens start with a large content title via `PageHeader` or
`ScreenHeader`. The approved Home has its own wordmark and heading.

**Ledger scroll edge.** The outstanding balance condenses into a compact
scroll-edge toolbar. `ScreenHeader` renders:

- the large title in normal flow;
- a fixed, 48px frosted toolbar that fades in once the title scrolls out;
- two IntersectionObserver sentinels 24px apart, so condensing and expanding
  have hysteresis and cannot flicker at the threshold;
- no scroll listener, no rAF, no React render per frame — a single class
  toggle drives opacity only;
- `aria-hidden` on the compact bar, because the large title and the hero
  already carry the same information (no duplicated accessible title).

The compact bar prints its amount in solid `ink`, not the status tone: the bar
sits over moving frosted content, and `ink`/`ink-muted` stay AA over the worst
realistic composite. The status colour stays on the hero, where the background
is known.

The toolbar has its own frost recipe. It paints an opaque fallback before
applying `backdrop-filter: blur(16px) saturate(160%)` at 82% white / 85% dark.
`prefers-reduced-transparency: reduce` swaps in the opaque surface and removes
the filter. `prefers-contrast: more` strengthens text and divider tokens.

## Screen compositions

Every screen inherits the tokens but earns its own composition. No screen is a
recoloured copy of another, and no page is a grid of identical cards.

- **Ledger**: the same balance anchor as Home, but selection-first. The
  outstanding total, a Select control, a selection card (count, selected due,
  page/all actions), ledger rows with owed amount and status, total/paid beneath,
  a settlement bar fixed above the dock, and the existing pager.
- **Purchases**: title, one integrated filter surface (search + range + status),
  consecutive date sections with day totals, money-forward rows, compact pager.
- **Purchase detail**: receipt anatomy — date eyebrow, store title, full total,
  paid/remaining split, grouped line items with a total footer, payment history,
  and a sticky pay CTA carrying the remaining amount.
- **Add / edit purchase**: native grouped form (Trip, Items, Payment), a receipt
  composer with live line total, and a sticky save control above the dock.
- **Payments**: chronological date groups with negative day totals, store/note
  meta, success-toned money, and the same paging contract.
- **Stores**: one grouped list; `Monogram` for every store; trips, spend and owed
  amount come only from denormalized store fields.
- **Reports**: period hero + three metrics, payment mix with labelled rows,
  ranked store bars, and open credit. Figures come from the report service only.
- **Settings**: inset grouped sections; appearance stays a stacked block;
  integrations keep their own container; AI is a standard row with a badge;
  sign-out sits last.

Density rule: section labels 12px, row titles 15px/500, row money 15px/600, hero
money `clamp(2.25rem, 11vw, 3.25rem)` so long INR values survive 320px. Lists use
`grouped-list` dividers; surfaces stay opaque and flat.

## Motion

Motion communicates state, continuity and press feedback; it never decorates.
The elastic dock keeps its own spring integrator and `--ease-spring`.
Everything else uses short, interruptible conventional curves:

- `--ease-out-quart` (entrances, list/bars), `--ease-out-quint`, and
  `--ease-drawer: cubic-bezier(.32,.72,0,1)` for sheets (decelerates, no
  overshoot). `--ease-spring` is reserved for the dock and the login card.
- `--duration-press: 90ms`, `--duration-fast: 150ms`,
  `--duration-base: 220ms`, `--duration-sheet: 300ms`.

Interaction rules:

- **Press** (`.tap`): scale to `0.96` in 90ms, release in 150ms, composed on the
  individual `scale` property so it never fights a component's `transform`.
  Colours transition on the same clock. Hit-target geometry is untouched.
- **Rows**: tonal `active` feedback with a 60ms press duration; no compression
  of full-width rows.
- **Segmented control**: a transform-only thumb positioned by percentages.
  Rapid selections retarget from the current computed transform; no measuring,
  no width animation, radiogroup semantics unchanged.
- **Sheets**: 150ms backdrop fade plus a 300ms decelerating rise, `backwards`
  fill so no transform lingers. Dismissal is immediate because sheets unmount
  on close; deferring unmount to animate exit would keep form state, focus
  restoration and the scroll lock alive past the close signal.
- **Ledger selection**: the selection card fades in over 4px and the fixed
  settlement bar rises from the dock edge; the check mark pops in. No row is
  animated during filtering, paging or selection.
- **Loading**: the refresh dim uses 220ms `--ease-standard`; skeleton pulses
  are `motion-safe`. No double entrance animation when data replaces a
  skeleton.
- **Route changes** have no page-wide entrance. Content paints immediately: a
  transformed wrapper would trap the Ledger's fixed bar, and fading from zero
  after a skeleton reads as a flash.

Only transform, scale and opacity animate. There is no animated blur, no
continuous idle loop, no new rAF driver, no layout-property animation, and no
new dependency. `prefers-reduced-motion: reduce` removes movement (page, sheet,
selection, rise, check, thumb, press scale) while keeping colour/opacity state
feedback.

### Elastic dock contract

The dock keeps four independently rendered layers. The existing spring driver
preserves velocity when a selection or scroll transition is interrupted:

- **Interaction scale** (`--dock-sx/sy`) sizes the empty `.dock-hit` targets.
  It is clamped to `[floor, 1]`: hit boxes never grow past their resting size
  and never shrink below 44px. This is the layer the finger actually touches.
- **Material scale** (`--dock-mx/my`) sizes the platter and informs selection.
  It shares the floor but may overshoot rest by at most 2% on release. Width and
  height are separate springs, so the capsule deforms instead of scaling
  uniformly, and never becomes narrower than the targets it covers.
- **Indicator** travels as two independent edge springs (`--dock-ind` is their
  midpoint, `--dock-stretch` their damped separation). Stretch is horizontal
  only, capped at 8%, and reduced on narrow viewports. Routes with no dock
  destination hide the pill without drifting to slot 0.
- **Content** translates with the target centers. Icons retain their size
  through scroll minimisation while labels fade out.

The pressed item scales to `0.92` over 85ms. The platter follows at
`1.006 × 0.989` with a 0.5px dip. Press uses independent `scale` and
`translate` properties, leaving the spring's `transform` and hit geometry
intact.

Scroll minimisation uses accumulated deltas of 14px down and 18px up.
Direction changes reset the accumulator. Reverse scroll, the top of the
page, a route change and keyboard focus restore the dock. All five
destinations remain usable in the compact state. A plain retap of the
active link scrolls to the top and modified clicks keep browser behavior.

## Components

- **ScreenHeader**: large title, optional signature, fixed frosted compact bar.
- **PageHeader**: large title + subtitle + optional action; one `<h1>` per screen.
- **Group**: 24px opaque container with an inset divider list (`grouped-list`).
- **Money**: INR display with split paise and one accessible full string.
- **Monogram**: the one store/purchase monogram — a tinted circle with initials,
  fixed brand tint so stores, receipts and report rows read as one system.
- **Button**: pill; primary cobalt fill; secondary sunken fill; ghost tinted text.
- **Card**: flat 24px surface, no border or shadow; use `Group` for lists.
- **StatCard**: tonal block for period stats, not for the Home hero.
- **StatusBadge**: tonal pill with a dot and a label; credit uses solid amber.
- **Input / Select**: filled sunken field, 14px radius, focus ring on brand.
- **SegmentedControl**: sunken pill track with a transform-only raised thumb.
- **BottomNav** uses the approved dock material hierarchy and elastic geometry.
- **Sheets / dialogs**: `rounded-t-[var(--radius-2xl)]`, 150ms backdrop fade +
  300ms decelerating rise, 44px controls, focus trap and restore. Dismissal is
  immediate; nothing waits on an exit animation.

## Accessibility

- 44 × 44 CSS px minimum for interactive targets.
- WCAG AA in both themes for every text pair, including status text.
- Status never relies on colour alone: dot + label.
- One accessible title per screen; the compact toolbar is `aria-hidden`.
- Visible focus on dialogs, segmented controls, dock cells and forms.
- Reduced motion and reduced transparency are honoured.
- No low-opacity text for supporting financial information.

## Installed app

The installed PWA uses the same screens and shared chrome. Installation
adds launch and lifecycle behaviour only; it never changes screen composition.

- **Manifest**: standalone, portrait, id/start/scope `/`, cobalt
  `theme_color` and light `background_color`. 192/512 icons plus maskable
  192/512 and a 180px Apple touch icon. Shortcuts stay “Add purchase” and
  “Credit ledger”. The manifest carries no version field.
- **Version**: `package.json` is the only release version. `next.config.ts`
  exposes it as `NEXT_PUBLIC_APP_VERSION` for Settings. The service worker is
  keyed by a separate per-commit build id (`NEXT_PUBLIC_APP_BUILD_ID`), so a
  redeploy cannot keep an old static cache just because the release number did
  not change. A public, no-store `/version` endpoint returns only that build
  id so a long-lived page can notice a new deployment.
- **Startup**: no splash screen, startup animation or artificial delay.
  `ThemeScript` runs before paint and applies the stored light/dark preference
  to `<html>` and every `theme-color` meta, so the status bar matches the
  canvas from the first frame. The manifest colours remain the platform
  fallback because it cannot read the in-app preference.
- **Safe areas and viewport**: `viewport-fit=cover`, `env(safe-area-inset-*)`
  on the app shell, `dvh` sizing and the dock clearance. Geometry follows
  the viewport. The dock's browser check controls material eligibility.
- **Updates**: a new worker installs and waits; it never calls `skipWaiting`
  on its own. The app shows one quiet banner with a 44px Reload action only
  when a worker is waiting. Reload is always user-initiated, warns that
  unsaved changes are discarded, and is blocked while a form or dialog is
  `aria-busy`. Update checks run on visibility/focus/online/pageshow, at most
  once per 30 minutes — no polling. The page compares its build id with the
  no-store `/version` endpoint; a newer deployment is registered as a waiting
  worker. Applying the update reloads exactly once.
- **Offline**: navigations and RSC payloads are network-only. `/offline`, its
  static chunks and the icons are precached; a self-contained inline fallback
  exists if that document is unavailable. The offline banner and page say
  plainly that nothing is stored or queued on the device. No financial data,
  auth response, HTML or mutation is cached. Returning online removes the
  banner without a background refresh storm.
- **Session resume**: the existing `SessionBoundary` revalidates on focus and
  visibility after a throttle. Expired sessions still clear the in-memory
  cache and replace the document; rejected accounts go to `/blocked`.

## v4.0.0 baseline verification and limits

Typecheck, lint, the full Vitest suite (269 tests in 22 files) and the production
build pass; `npm audit` reports 0 vulnerabilities. Impeccable `detect` reports
zero anti-patterns across 166 source files and the public `/login`, `/blocked`
and `/offline` pages. Its advisory notes are the intentional spring easing in
the approved dock/login motion plus one single-word line on `/blocked`; none is
a release blocker. Regex detection did not run element-level contrast/tiny-text
rules; those were checked by computing every token pair instead. Phase 7
extended the same tokens and shell to Ledger, Purchases, Purchase detail,
Add/Edit purchase, Payments, Stores, Reports and Settings, and every skeleton
was updated to the final composition. Phase 8 added the motion language above:
press feedback, the segmented thumb, sheet entrances, ledger selection motion
and reduced-motion guards. Phase 9 added the installed-app lifecycle: a
per-commit service-worker cache, manifest validation, an explicit update
banner, precached offline document/chunks and pre-paint theme colours. Phase 10
re-ran the full gate, added no design changes, and fixed two server-client
reads so purchase editing and payments search keep the request's session under
RLS. Bootstrap was unchanged by that fix: it is a data path, not a visual one.

A non-authenticated headless Chrome probe confirmed: the manifest parses with
no errors and reports zero installability errors; the worker registers with
`scope: /`; the only Cache Storage entry is the build-scoped `gt-<build id>`
cache holding `/offline`, its static chunks and icons; no navigation HTML,
auth response or Supabase path is cached; stopping the server and navigating
rendered the styled offline page; a modified worker installed to `waiting` and
only activated after an explicit `SKIP_WAITING` message; a simulated new build
id was detected through `/version` and registered as a waiting worker without
changing the active controller; and light/dark preferences applied the correct
canvas and theme-colour before content painted. This is browser
instrumentation, not physical-device testing.

Not verifiable in this environment: authenticated rendering of the redesigned
pages at real device sizes, real frame timings on 60/90/120Hz hardware,
Safari/ProMotion performance, GPU layer counts, real Android/iOS installation,
home-screen shortcuts, standalone status bar, keyboard-open sheets and an
update installed over an existing home-screen app. Those remain manual
pre-release checks. This document describes the built system, not a claim that
static analysis proved the visual or native result.
