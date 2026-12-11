# Security policy

## Supported versions

| Version | Supported |
|---------|-----------|
| 5.x | Yes |
| 4.x and earlier | No (upgrade to 5.x) |

## Reporting a vulnerability

Please **do not open a public issue** for security problems. Use GitHub's
private vulnerability reporting:

1. Go to the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Include affected version/commit, reproduction steps, and impact.

You can expect an initial acknowledgement within a few days. Please allow time
for a fix before public disclosure.

## Scope

In scope:

- Authentication, session handling, and the allowlist gate
- Row Level Security bypasses or cross-user data access
- Authorization flaws in server actions or route handlers
- Injection, XSS, unsafe redirects, or secret exposure
- Service-worker cache leaking user or financial data

Out of scope:

- Vulnerabilities in Supabase, Next.js, or other dependencies that are already
  fixed upstream (report those upstream, then open a dependency update PR)
- Missing hardening headers that have no demonstrated impact
- Denial of service against a self-hosted instance
- Issues that require a compromised device or already-admin access

## Handling secrets

This project uses only the Supabase **anon** key in the browser, protected by
RLS. Never submit a report containing a real `service_role` key, database
password, or user data. If you find a committed secret, report it privately and
do not reuse it.

## Self-hosted instances

If you operate a deployment, you are responsible for its Supabase project,
environment variables, domain, and access policy. Keep `ALLOWED_USER_IDS` or
`ALLOWED_USER_EMAILS` set in production.
