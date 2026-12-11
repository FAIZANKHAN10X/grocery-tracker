# GEMINI.md

Project guidance lives in [`AGENTS.md`](AGENTS.md). Read it before making
changes. Key points:

- Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Supabase.
- Run `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build`.
- Never use a `service_role` key; the browser uses the anon key only.
- Money writes and settlement are transactional Postgres RPCs.
- RLS and the allowlist are security boundaries — do not weaken them.
