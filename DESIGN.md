# Design — Grocery Tracker

## Approved Home and shared dock

The rendered [Velto prototype](https://newminds.studio/velto-app) is the primary
visual reference for Home and future screen work. The
[illustrated case study](https://newminds.studio/concept-velto) explains its
financial hierarchy and interactions. The approved Grocery Tracker
implementation below is canonical. The rest of the app extends the approved
Home hierarchy and shared dock with layouts built around each task.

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
| Theme, typography, geometry, materials | [Home styles](src/home.css) own the approved `--home-*` values and Manrope declarations. [Application styles](src/velto.css) apply the same palette to the remaining screens and shared overlays. [Local fonts](public/fonts) contains the font assets and license. |
| Financial hierarchy and responsive composition | [DashboardPage](src/screens/DashboardPage.tsx) renders the balance, period control, attention list, and recent trips. [HomeHeader](src/components/home/HomeHeader.tsx), [HomePurchaseRow](src/components/home/HomePurchaseRow.tsx), and [HomeDataSkeleton](src/components/skeletons/PageSkeletons.tsx) show the matching components and loading anatomy. |
| Shared financial display and filters | [Money](src/components/ui/Money.tsx) and [SegmentedControl](src/components/ui/SegmentedControl.tsx) own the accessible rendering and interaction contracts. |
| Shared shell and dock | [AppLayout](src/layouts/AppLayout.tsx) owns the shell. [BottomNav](src/components/layout/BottomNav.tsx) owns navigation, [DockMaterial](src/components/layout/DockMaterial.tsx) owns the optical filter and its eligibility gate, and the dock section in [index.css](src/index.css) owns styling and fallbacks. [useElasticNav](src/hooks/useElasticNav.ts) and [dockMotion](src/utils/dockMotion.ts) own motion and geometry. |

## Screen compositions

| Screen | Composition |
|---|---|
| Purchases and Payments | A sage search and filter well precedes a continuous, date-grouped history on mobile. Desktop places the well beside the history. Keep day totals and row amounts right aligned and expose text labels for settlement states. |
| Purchase detail | A white or dark-green receipt leads with the total, status, paid and remaining. A dashed rule separates the amounts. Items and payment history form the working column beside the receipt on desktop. |
| Add purchase | Trip, items and payment follow the receipt-building order on mobile. Desktop puts the payment summary beside the composer. The existing save control clears the dock. |
| Credit ledger | A forest balance panel anchors the outstanding amount and period. Open trips carry selectable rows with visible amounts and settlement status. The bulk payment control clears the dock. |
| Stores | Search sits in a sage well. Store monograms, trip counts, spending and outstanding amounts form a divided directory. |
| Reports | The selected-range amount leads the reading surface. Payment mix and ranked store bars use the existing data, with direct labels and exact values. Open credit links back to the ledger. |
| Settings | Account and appearance occupy one column on desktop. Integration health, destinations and support occupy the other. AI Functions opens in the shared sheet and labels upcoming capabilities. |
| Sign-in, blocked and offline | The brand line leads into a forest context panel and a separate action surface. The same hierarchy stacks on mobile. Keep the Google, WhatsApp and reload actions explicit. |

Phone pages use 22px gutters and one column. Screens that benefit from a work
column split at 850px and stay within 1104px. Each screen uses the existing
route and data contracts. Integrations and AI Functions remain inside Settings.
Edit purchase, record payment and confirmation states use the existing overlays.

## Shared components and states

- **Headings and money.** Use one page title and sentence-case section titles.
  Use the shared `Money` component for Indian grouping, exact paise and the
  accessible amount. Split and mute the paise for display amounts. Keep them
  full-size for compact rows and let extreme values wrap within their column.
- **Surfaces.** Use solid forest with subtle contours for the lead balance,
  flat sage for context and filters, and a quiet paper surface for receipts.
  Use outline Lucide glyphs on tonal tiles and single dividers between history
  rows. Keep presentation tokens scoped to the app surfaces and portals.
- **Controls.** Volt marks the principal purchase, payment or entry action.
  Use quieter secondary actions and explicit text for destructive and
  financial states. The shared segmented control keeps its keyboard behavior.
  Confirmations center on desktop and sit at the safe bottom edge on mobile.
- **Loading, empty and error.** Skeletons reuse the screen grid, panel shapes
  and row silhouettes. Empty and error messages use a compact tile, specific
  text and the existing recovery action. Keep loading announcements and busy
  states.
- **Motion.** Keep the existing easing, focus and scroll-lock contracts.
  Sheets move in once and close immediately. The compact scroll-edge header
  retains its two observers and opacity transition. Its CSS frost has its own
  opaque fallback. Reduced motion disables entrance and press transforms
  according to the existing component rules.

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

## Accessibility

Keep a visible focus treatment, 44px control targets, text labels alongside
status color, and a readable amount in either theme. Preserve route and dialog
names, keyboard focus restoration, and safe-area clearance. The dock material
hierarchy governs transparency and higher-contrast preferences.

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
  to `<html>` and every `theme-color` meta. The browser receives its theme
  color from the existing platform tokens. Velto surfaces draw their own
  canvas, and the manifest colors provide the install-time fallback.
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
