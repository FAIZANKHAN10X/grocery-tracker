# Privacy

Grocery Tracker is designed for a private, single-user deployment. This
document describes what the application does with data. Your hosting provider
and Supabase project also have their own policies.

## What is stored

- **Account:** email address and Google profile identifiers provided by
  Supabase Auth when you sign in.
- **Application data:** stores, purchases, line items, payments, and notes you
  create. These live in **your** Supabase Postgres database.
- **Session:** Supabase auth cookies in your browser, used to keep you signed
  in. Signing out clears them.

## What is not collected

- No analytics, advertising, or third-party tracking scripts.
- No financial account connections or bank aggregation.
- No data is sent to the original author's infrastructure. A self-hosted
  instance only talks to the Supabase project and host you configure.

## Access control

- Row Level Security restricts every row to its owner (`user_id = auth.uid()`).
- The optional allowlist limits who can sign in to a deployment at all.
- The `service_role` key is never used by the app.

## Logs

Application logs may include request paths, timing, and auth outcomes. They do
not intentionally log tokens, financial amounts, or row contents. Host and
Supabase logs are governed by those providers.

## Service worker

The PWA caches the static app shell only. Supabase API responses and financial
data are never written to the service-worker cache. Offline editing is not
supported.

## Deleting data

Delete rows through the app, or remove the Supabase project to erase everything.
Account deletion is handled in Supabase Auth. If you operate an instance, you
are the data controller for it.
