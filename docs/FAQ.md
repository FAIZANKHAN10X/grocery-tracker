# FAQ and troubleshooting

## Setup

**`NEXT_PUBLIC_SUPABASE_URL` / anon key are missing.**
Create `.env.local` from `.env.example` and restart `npm run dev`. Env changes
are not hot-reloaded.

**The build fails on Node 20 or 22.**
Use Node 24 (`nvm use`). `package.json` pins `24.x`.

**Can I use a different currency?**
Money is formatted as INR in `src/utils/format.ts` and stored as `numeric(12,2)`.
Changing the currency is a code change; the database precision is currency
agnostic. Keep the `formatCurrency` helper as the single formatting point.

## Authentication

**Google sign-in redirects back with an error.**
Check all three places:

1. Google OAuth client redirect URI is
   `https://<project-ref>.supabase.co/auth/v1/callback`.
2. Supabase **Authentication → URL Configuration** includes your app origin
   under **Redirect URLs**.
3. The **Site URL** matches the origin you are using.

**I signed in but see `/blocked`.**
Your account is not on the allowlist. Add your Supabase user ID or Google email
to `ALLOWED_USER_IDS` / `ALLOWED_USER_EMAILS` and restart or redeploy. If both
are unset the gate is disabled — that is not the case here.

**I see no rows after signing in.**
RLS scopes data to the signed-in user. If you migrated an older database,
apply `auth_ownership_columns`, sign in and claim the unowned data, verify no
`user_id` is null, then enable RLS. See
[SELF_HOSTING.md](SELF_HOSTING.md#3-apply-the-database-migrations).

## PWA

**The service worker does not register in development.**
Expected. Test with `npm run build && npm start` over HTTPS or localhost.

**The installed app shows an old version.**
The service worker cache is keyed by deployment build ID. Close and reopen the
app, or clear site data if a deployment was replaced without a new build ID.

**Offline mode does not let me edit data.**
By design. Only the static shell is cached; financial data requires a network
connection.

## Deployment

**Vercel shows a 404 or auth wall on the deployment URL.**
Check the project's deployment protection and domain settings. This app does
not add platform-level protection itself.

**I changed my domain and login broke.**
Update the Supabase Site URL/Redirect URLs and the Google authorized origins to
the new domain.

**Can I run this without Vercel?**
Yes. Any Node 24 host works: `npm ci && npm run build`, then `npm start`.
Serve over HTTPS for PWA installation.

## Data and security

**Where is the `service_role` key used?**
Nowhere. The app uses the anon key plus RLS. Never add a service-role key to
this project or its environment.

**Does the app send data anywhere else?**
No. It talks to your Supabase project and your host only. See
[PRIVACY.md](PRIVACY.md).
