# Mavada SmartLock — Vercel Deployment & Supabase Connection Guide

## 1. Architecture Summary (Zero-VPS)
- **Frontend & PWA**: Vite + React SPA (`npm run build` outputs to `dist/`), served via Vercel CDN with `vercel.json` SPA rewrites and PWA manifest headers.
- **API & Auth Layer**: Express router (`server.ts`, `src/server/*`) validating Supabase JWT bearer tokens and enforcing organisation-level RBAC + HMAC command/callback verification.
- **Database & Auth**: Dedicated Supabase PostgreSQL project with Row Level Security (`supabase/migrations/001` through `006`).

## 2. Deployment Steps
1. **Provision Supabase Project**:
   - Create a dedicated Supabase project (Free or Pro tier depending on team/backup needs).
   - Run migrations `001` through `006` in order.
   - Disable unauthenticated public privilege escalation: confirm `001` RLS and server-side `/api/admin/provision-account` are active.
2. **Import Repository into Vercel**:
   - Connect the repository in Vercel.
   - Framework preset: `Vite` (configured in `vercel.json`).
   - Build command: `npm run build`, Output directory: `dist`.
3. **Configure Environment Variables in Vercel**:
   - Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (Client + Server).
   - Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `COMMAND_SIGNING_SECRET`, and `MPESA_CALLBACK_SECRET` (Server only).
4. **Provision Initial Super Admin Account**:
   - Create the first platform administrator in Supabase Auth (`auth.users`) and set `is_super_admin = true` in `public.profiles` via SQL Editor or a one-time bootstrap script. Public self-registration only permits `tenant` accounts.
5. **Verify Post-Deploy**:
   - Open `/admin/login`, `/management/login`, `/tenant/login`.
   - Confirm cross-portal login denial (`super_admin` blocked from `/tenant/login`, `tenant` blocked from `/management/login` and `/admin/login`).
   - Confirm `/api/health` reports `supabaseConfigured: true` and unauthenticated `/api/access/workspace` returns `401`.
