# Mavada SmartLock — Environment Variables Reference

Configure these variables in Vercel Project Settings (or `.env` for local development). Never commit `.env` files to Git.

## Browser-Safe Public Variables (`VITE_` prefix)
| Variable | Purpose | Required in Production |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Public Supabase project URL for browser client auth | Yes (for live DB/auth) |
| `VITE_SUPABASE_ANON_KEY` | Public Supabase anonymous key (RLS enforced) | Yes (for live DB/auth) |

## Server-Only Secret Variables (NEVER prefix with `VITE_`)
| Variable | Purpose | Required in Production |
| --- | --- | --- |
| `SUPABASE_URL` | Server-side Supabase endpoint URL | Yes (for live DB/auth) |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged service role key used exclusively in `src/server/*` | Yes (for live DB/auth) |
| `COMMAND_SIGNING_SECRET` | HMAC-SHA256 signing key for short-lived remote command envelopes | Recommended |
| `MPESA_CALLBACK_SECRET` | Shared verification secret for `/api/commercial/payments/callback/verify` | Yes when M-Pesa callback goes live |
| `APP_URL` | Canonical deployment URL | Recommended |
| `PORT` | Express HTTP port (default `3000`) | Optional |

## Security Rules
- If `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are unset, the application runs cleanly in labelled Demonstration Mode (`Demo Auth` / in-memory stores).
- Protected backend endpoints (`/api/property/*`, `/api/tenant/*`, `/api/devices/*`, `/api/access/*`, `/api/commercial/*`) always fail closed (`503` when Supabase is unconfigured or `401` when bearer tokens are missing/invalid).
- `SUPABASE_SERVICE_ROLE_KEY`, `COMMAND_SIGNING_SECRET`, and `MPESA_CALLBACK_SECRET` are strictly restricted to server-side execution and are never bundled into `dist/`.
