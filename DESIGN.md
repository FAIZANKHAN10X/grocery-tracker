# Design — Expressive Ledger

The visual law for this app. Material 3 Expressive bones, khata personality.
Anything UI-related that conflicts with this document is a bug.

## World

A personal money ledger should feel like **ink on warm paper**, not a SaaS dashboard.
Deep emerald ink, warm paper grounds, amber reserved for what you owe. Type carries the
expression: money numerals are display-size moments, not table cells.

## Palette

Semantic via `--gt-*` tokens only. Never raw tailwind palette classes in screens.

| Token | Light | Dark | Role |
|---|---|---|---|
| surface-muted | `#f6f2ea` paper | `#0c100e` | app ground |
| surface | `#fffdf9` warm white | `#121814` | cards |
| surface-elevated | `#ffffff` | `#1a231d` | sheets/nav |
| surface-sunken | `#efe8db` | `#232d26` | inputs, wells |
| ink | `#1b2420` | `#edeae1` | primary text |
| ink-muted | `#55605a` | `#a9b3aa` | secondary text (≥4.5:1) |
| ink-subtle | `#6f7a74` | `#77827a` | decorative/meta only |
| line / line-strong | `#e5ddd0` / `#cfc6b6` | `#28322b` / `#3c473f` | dividers |
| brand-600/700 | `#1f6f4f` / `#195a41` | `#7fd4ab` / `#93ddb8` | identity, CTAs (white on 600 ≥5:1) |
| brand-50/100 | `#ecf5ef` / `#d6eadd` | `#12251c` / `#1a3327` | tonal fills |
| success/warning/danger | `#116a34` / `#8a5200` / `#b3261e` + softs | bright variants + deep softs | status |

Amber/warning belongs to **credit & balances** (money owed). Success green belongs to
**settled**. Danger is reserved for destructive actions — never for debt.

## Type

Plus Jakarta Sans only, pushed harder:

- **Money display**: extrabold, tracking −0.03em, tabular-nums, `clamp()` sizing
  (`@utility money-display`). Used by dashboard hero, running totals, stat blocks.
- **Page titles**: `text-[1.75rem] font-extrabold tracking-tight`.
- Body stays 14–16px; eyebrows `text-[11px] font-semibold uppercase tracking-wider`.

## Shape hierarchy

Radius is meaning, not decoration:

- **Pills** (`--radius-full`): buttons, chips, segmented thumbs, nav highlight
- **Squircle cards** (`--radius-xl` 28px): cards, sheets (top `--radius-2xl` 32px)
- **Soft blocks** (`--radius-lg` 20px): inner wells, list groups
- **Inputs/segments** (`--radius-sm/md`)

## Motion

Spring physics only — no backdrop blur:

- `--ease-spring: cubic-bezier(.34,1.56,.64,1)` — pop-in, pressed release
- Pressed state: `scale(.97)` on buttons/pills
- Entrances ≤320ms, transform/opacity only
- Everything honors `prefers-reduced-motion`
- **BottomNav is the one impure exception.** A single `requestAnimationFrame`
  driver (`useElasticNav`) integrates spring channels and writes `--dock-*`
  custom properties. CSS transitions and WAAPI cannot inherit velocity across
  an interruption (rapid tab taps, scroll reversals, resize), which the
  elastic capsule requires. The driver never re-renders React per frame.
  `prefers-reduced-motion` snaps every channel and disables auto-minimise.

### Elastic dock contract

The dock's motion is defined in three parts, so a visual change cannot quietly
break the geometry or accessibility guarantees:

- **Interaction scale** (`--dock-sx/sy`) sizes the empty `.dock-hit` targets.
  It is clamped to `[floor, 1]`: hit boxes never grow past their resting size
  and never shrink below 44px. This is the layer the finger actually touches.
- **Material scale** (`--dock-mx/my`) sizes the capsule, selection and content.
  It shares the floor but may overshoot rest by at most 2% on release, which is
  what makes the surface feel elastic. Width and height are separate springs,
  so the capsule deforms (≈2–4% shorter, ≈1–2% wider on press) instead of
  scaling uniformly. The material never scales below the interaction floor, so
  the capsule can never become narrower than the targets it covers.
- **Indicator** travels as two independent edge springs (`--dock-ind` is their
  midpoint, `--dock-stretch` their damped separation). The leading edge is
  stiffer than the trailing edge, so it pulls ahead and the trailing edge
  catches up. Stretch is horizontal only, capped at 8%, and further reduced by
  a capsule-fit clamp on narrow viewports. It never collapses, inverts, or
  jumps in width, including across reversals and rapid switching. Routes with
  no dock destination hide the pill: the edges hold their position instead of
  drifting to slot 0, and re-entry snaps them to the destination so the pill
  never sweeps in from the first tab.

Press feedback is mostly material: the capsule compresses to `1.015 × 0.97`
with a 1px dip over ~90–110ms and recovers on `--ease-spring`; content only
scales to `0.975`. Because the driver owns `transform`, press uses the
independent `scale`/`translate` properties, so a press and an in-flight morph
compose instead of fighting. Settling targets: 250–400ms, 0–3% overshoot,
6–10% indicator stretch. Geometry safety wins over those numbers on narrow
viewports — elasticity is reduced, never inflated, to hit a target.

Scroll minimisation is state-based, not scroll-position-linked: accumulated
deltas cross `14px` down / `18px` up, direction changes clear the accumulator,
and the larger reverse threshold provides hysteresis. The springs retarget at
constant velocity, so a reversal decelerates through the current motion rather
than snapping.

### Verification and limits

The integrator substeps, so a slow or dropped frame cannot destabilise a
spring. The regression suite exercises every interactive channel (`w`, `h`,
`shift`, `label`, `indLead`, `indTrail`) at 30/60/90/120Hz, with irregular
8–67ms intervals and a dropped 120ms frame. Bounds are 480ms at 30Hz and
460ms at 60–120Hz, with ≤3% overshoot and finite state.

Those ceilings are regression guards, not motion targets. The first proposal
(400ms at 60–120Hz, 450ms at 30Hz) covered only the capsule and indicator
channels. Adding `shift` (500/36.3), which moves the per-cell offset during
minimise, exposed 422–448ms settles, so the ceilings were raised with margin.
`shift` is the slowest channel under the velocity-at-rest test, but its
positional error is already under 0.0005 at 400ms; the longer figure is the
stricter velocity threshold, not a visible tail. `ratio` is excluded: it is
static geometry, retargeted only on resize, and deliberately overdamped.

Verified in headless Chromium: geometry, press/release timing, scroll, resize,
orientation, safe-area insets, dynamic fonts, history, deep links,
background/resume, reduced motion and the hidden-route rule. Not verifiable in
this environment and still requiring hardware checks: real iOS/Android touch
and CSS `:active`, Safari, ProMotion 120Hz panels, GPU composited-layer counts,
and authenticated screens behind the auth proxy. The 120Hz result is a
simulated frame interval, not a physical panel measurement.

## Components

- **Button**: pill; primary = brand fill; secondary = tonal brand tint, no border
- **Card**: squircle 28px, hairline line border, warm layered shadow
- **StatCard**: filled tonal block (brand-50 / warning-soft), display numeral
- **StatusBadge**: filled tonal pill + dot, never outline-only
- **Input**: filled sunken field, transparent border until focus ring
- **SegmentedControl**: pill track, raised active thumb
- **BottomNav**: floating squircle dock, active pill highlight (geometry contract:
  `--bottom-nav-clearance`). The nav box never resizes — only transforms move,
  so every tab stays a ≥44 × 44 hit target and adjacent cells never overlap,
  at rest or mid-morph.
- **Sheets**: `rounded-t-[var(--radius-2xl)]`, drag handle bar, slide-up spring
