# GitHub Copilot instructions

Read `AGENTS.md` for the full engineering handbook. Short version:

- Stack: Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Supabase.
- Verify with `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`.
- Never use or commit a `service_role` key; the browser uses the anon key.
- Preserve RLS ownership policies, the allowlist gate, and transactional
  money/settlement RPCs.
- Keep Supabase responses and financial data out of the service-worker cache.
- Follow existing components, tokens, and file layout; avoid unrelated rewrites.
