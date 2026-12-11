# Third-party notices

Grocery Tracker itself is licensed under the Apache License, Version 2.0 (see
[`LICENSE`](LICENSE)). The following third-party components are distributed
with or used by this project under their own licenses.

## Bundled assets

| Asset | Location | License |
|-------|----------|---------|
| Manrope font (latin, latin-ext) | `public/fonts/manrope-*.woff2` | SIL Open Font License 1.1 — full text in `public/fonts/manrope-OFL.txt` |
| Lucide icons (rendered as SVG components via `lucide-react`) | dependency | ISC |

## Runtime dependencies

| Package | License |
|---------|---------|
| `next` | MIT |
| `react`, `react-dom` | MIT |
| `@supabase/ssr`, `@supabase/supabase-js` | MIT |
| `tailwindcss` | MIT |
| `tailwind-merge` | MIT |
| `clsx` | MIT |
| `date-fns` | MIT |
| `lucide-react` | ISC |

Development dependencies (`eslint`, `eslint-config-next`, `typescript`,
`vitest`, `@tailwindcss/postcss`, `@types/*`) are MIT or Apache-2.0 licensed
and are not part of the deployed runtime bundle.

All third-party licenses above are compatible with distributing this project
under Apache-2.0.

## Design reference

The interface was designed with reference to the public **Velto** concept by
[New Minds Studio](https://newminds.studio/velto-app). No Velto source code,
brand assets, or proprietary files are included in this repository.
