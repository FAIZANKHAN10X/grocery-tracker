# Self-hosting Grocery Tracker

This guide takes you from a fresh clone to a working, private instance using
your own Supabase project, Google OAuth client and hosting. No account,
credential or deployment from the original author is required.

- **Time:** ~20–30 minutes
- **You need:** Node.js 24, npm, a [Supabase](https://supabase.com) account, a
  [Google Cloud](https://console.cloud.google.com) account, and optionally a
  [Vercel](https://vercel.com) account (or any Node 24 host).

---

## 1. Clone and install

```bash
git clone https://github.com/FAIZANKHAN10X/grocery-tracker.git
cd grocery-tracker
npm install
```

Use Node 24 (`nvm use` reads `.nvmrc`). Other versions are unsupported.

---

## 2. Create the Supabase project

1. In the Supabase dashboard, **New project**. Choose a name, region, and a
   strong database password (you will not need it for the app).
2. Open **Project Settings → API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

> Use the **anon** key only. The `service_role` key bypasses RLS and must never
> appear in this app, its env, or its repository.

Create `.env.local` from the example:

```bash
cp .env.example .env.local
```

Fill in the two Supabase values. Leave the allowlist and contact URL blank for
now.

---

## 3. Apply the database migrations

The schema lives in `supabase/migrations/`. Apply the files **in filename
order**. You can use the SQL editor or the Supabase CLI.

### Option A — SQL editor (no CLI)

Open **SQL Editor** and run each file's contents in this order:

1. `20260713153636_create_core_tables.sql` — stores, purchases, items, payments
2. `20260801180000_auth_ownership_columns.sql` — `user_id`, ownership trigger,
   claim RPCs
3. `20260801180100_auth_enable_rls.sql` — RLS and own-data policies
4. `20260824090000_claim_guard.sql` — claim can never run twice
5. `20260824090100_integrity_rpcs.sql` — transactional money RPCs
6. `20260824091000_settle_purchases.sql` — settlement RPCs
7. `20260903000000_phase3_search_aggregation.sql` — search and totals

### Option B — Supabase CLI

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```

### Fresh database vs. existing data

- **Fresh database:** apply all seven in order. There is no legacy data, so the
  claim step has nothing to do.
- **Existing unowned data (migrating from an older version):** apply files 1–2,
  sign in once with Google (step 5), use **Assign data** if prompted, confirm no
  rows have `user_id IS NULL`, then apply 3–7. Applying RLS before claiming
  would hide legacy rows from normal reads.

Never edit a migration that has already been applied; add a new one.

---

## 4. Configure Google sign-in

### 4.1 Google Cloud OAuth client

1. Google Cloud Console → **APIs & Services → Credentials**.
2. **Create credentials → OAuth client ID → Web application**.
3. **Authorized JavaScript origins:**
   - `http://localhost:3000`
   - `https://your-production-domain` (add after you know it)
4. **Authorized redirect URI:**
   - `https://<your-project-ref>.supabase.co/auth/v1/callback`

   This is Supabase's callback, not your app URL. The app then handles
   `/auth/callback` itself.
5. Copy the **Client ID** and **Client secret**.

### 4.2 Supabase Auth provider

1. Supabase dashboard → **Authentication → Providers → Google**.
2. Enable it and paste the client ID and secret. Save.
3. **Authentication → URL Configuration:**
   - **Site URL:** your production origin, e.g. `https://grocery.example.com`
   - **Redirect URLs:** add both
     - `http://localhost:3000/**`
     - `https://grocery.example.com/**`

Without these entries Supabase rejects the post-login redirect.

---

## 5. First sign-in and allowlist

Start the app:

```bash
npm run dev
```

Open `http://localhost:3000` and sign in with Google. With both allowlist
variables unset the gate is disabled, so you will enter the app. Create one
test purchase to confirm the schema is wired correctly.

Now lock the instance to your account:

1. Supabase → **Authentication → Users** → copy your user's **UID** (or use the
   Google email).
2. In `.env.local`:

   ```bash
   ALLOWED_USER_IDS=00000000-0000-0000-0000-000000000000
   # and/or
   ALLOWED_USER_EMAILS=you@example.com
   ```

3. Restart `npm run dev`.

Rules:

- If **either** list is non-empty, only matching users pass.
- If **both** are empty, the gate is disabled and a warning is logged. Never
  leave both empty on a public deployment.
- Blocked users see `/blocked`; they cannot read or write data.
- Emails match case-insensitively; values are comma-separated.

Optionally set `NEXT_PUBLIC_ACCESS_CONTACT_URL` to an `https://` or `mailto:`
destination to show a contact button on `/blocked`. Unset hides it; unsafe
protocols are rejected.

---

## 6. Run and verify locally

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build && npm start
```

Checklist:

- [ ] Google sign-in completes and returns to the dashboard.
- [ ] A second Google account reaches `/blocked` (allowlist works).
- [ ] Creating a purchase with items shows the correct total.
- [ ] A partial payment updates the remaining balance exactly.
- [ ] `/manifest.webmanifest` returns JSON and `/sw.js` returns JavaScript.
- [ ] The app installs from a **production** build over HTTPS/localhost.

The service worker does not register in `next dev`.

---

## 7. Deploy to Vercel

1. Push your fork to GitHub.
2. Vercel → **Add New → Project** → import the repository.
3. Framework preset: **Next.js**. Build command `next build`. Node 24.
4. Add environment variables for **Production** (and Preview if desired):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `ALLOWED_USER_IDS` and/or `ALLOWED_USER_EMAILS`
   - `NEXT_PUBLIC_ACCESS_CONTACT_URL` (optional)
5. Deploy.
6. Update external configuration with the final domain:
   - Supabase **Site URL** and **Redirect URLs**
   - Google **Authorized JavaScript origins**
7. Sign in on the production URL and repeat the checklist in step 6.

`vercel.json` only sets cache headers for the service worker and manifest. No
other platform-specific configuration is required.

### Other hosts

Any Node 24 host works: run `npm ci && npm run build`, then `npm start` on the
assigned port. Serve over HTTPS so the PWA can install. Set the same env vars
and update the OAuth/Supabase URLs.

---

## 8. Updating an instance

```bash
git pull
npm ci
# apply any new files in supabase/migrations/ in order
npm run build
```

Redeploy after applying migrations. Migrations are additive; back up your
Supabase database before large upgrades.

---

## 9. Troubleshooting

See [FAQ.md](FAQ.md). The most common issues are missing OAuth redirect URLs,
RLS hiding rows because the wrong account is signed in, and testing PWA
behaviour in dev mode (where the service worker is intentionally disabled).
