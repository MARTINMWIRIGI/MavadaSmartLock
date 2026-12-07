# Mavada SmartLock — Technical Handover Report

**Client / Owner**: Mavada Technologies
**Engineering Partner**: Imperial Enterprise
**Delivery Scope**: Software MVP (Stages 1–8)

---

## 1. Completed Modules
1. **Stage 1 — Multi-Portal Branding & UI System**: Separate `/admin/login`, `/management/login`, and `/tenant/login` portals, responsive sidebar + mobile navigation, reusable cards/tables/modals/forms/notices.
2. **Stage 2 — Supabase Identity, RBAC & RLS**: 9 system/organisation roles, strict portal isolation, server-side privileged provisioning (`/api/admin/provision-account`, `/api/management/provision-member`), PostgreSQL RLS policies, and immutable `audit_logs`.
3. **Stage 3 — Property & Estate Hierarchy**: Organisation → Estate → Building/Block → Floor → Unit → Access Point management, tenant registration/invitations, lease tracking, unit transfers, household members, and staff assignments.
4. **Stage 4 — Tenant Portal & Visitor Management PWA**: Mobile-first PWA (`vite-plugin-pwa`, manifest, icons), resident unit/lock views, household members, time-bound visitor invitations & revocation, maintenance/support requests, and unit-scoped alerts.
5. **Stage 5 — SmartLock Device Management & Simulator**: 6 device categories, unique ID/serial enforcement, assignment/replacement workflows, firmware & maintenance tracking, `DeviceTransportProtocol` hardware abstraction, and 9 clearly labelled `SIMULATED` telemetry events.
6. **Stage 6 — Access Security & Signed Remote Commands**: Permission rules, user-to-device bindings, cascading tenant access status, access/failed/tamper filters, security incidents, emergency access overrides, and the 7-phase signed command lifecycle (`requested → authorised → sent → acknowledged → physically_confirmed | failed | expired`) with HMAC-SHA256 signing, 45s TTL expiry, and nonce replay protection.
7. **Stage 7 — Commercial Management, Operational Reports & Notifications**: Subscription plans, customer subscriptions, lock quantity tracking, invoices, recorded vs verified payment separation (keeping future M-Pesa callbacks separate), 7 role-gated filterable/CSV-exportable reports, and in-app notification center + preferences across all portals.
8. **Stage 8 — Deployment & Handover Preparation**: Vercel configuration (`vercel.json`), `.env.example`, migration & backup procedures, user/admin guides, and automated verification suite.

## 2. Tested Workflows (Verified Locally)
- Multi-portal routing and role-portal isolation (`/admin/login`, `/management/login`, `/tenant/login`).
- TypeScript static check (`tsc --noEmit`) and production Vite build (`vite build`).
- Automated service & security checks covering: Stage 5 registration/duplicate rejection/isolation/9 telemetry events/atomic replacement; Stage 6 permissions, tenant suspension cascade, tamper-to-incident creation, emergency overrides, 7-phase command transitions (`sent`/`acknowledged` never marked physically unlocked), TTL expiry, and replay-attack blocking; Stage 7 invoice calculation, recorded vs verified balance isolation, M-Pesa manual-override rejection, all 7 filtered reports, CSV sanitization, and notification preferences.
- HTTP boundary checks confirming unauthenticated `/api/*` endpoints fail closed (`503` without Supabase env vars / `401` with invalid tokens) and zero private server secrets appear in client `dist/assets/*.js`.

## 3. Simulated Features (Non-Hardware / Non-Production)
- **SmartLock Hardware & Telemetry**: All locks, battery levels, eSIM/Wi-Fi heartbeats, door sensors, gate safety interlocks, and unlock/lock actuations are software-simulated and stamped `SIMULATED`.
- **Biometrics & eSIM**: Marked explicitly as planned future hardware/carrier capabilities; no physical biometric verification or real cellular telemetry is active.
- **M-Pesa / Payment Gateway**: No live Daraja STK push or C2B gateway is wired. Pending M-Pesa entries remain `pending_callback` until a live Safaricom Daraja callback reaches `/api/commercial/payments/callback/verify` with a valid `MPESA_CALLBACK_SECRET`.

## 4. Deployment Status & Outstanding Limitations
- **Current Preview Status**: Application builds cleanly (`npm run build`) and runs locally via Express + Vite middleware on port 3000 in Demonstration Mode (no live Supabase credentials or Vercel production deploy executed from this isolated build container).
- **Live Cloud Action Needed by Operator**: Link your approved Supabase project (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `COMMAND_SIGNING_SECRET`, `MPESA_CALLBACK_SECRET`), run migrations `001`–`006`, provision the initial Super Admin, and deploy to Vercel using `docs/VERCEL_DEPLOYMENT_GUIDE.md`.

## 5. Required Future Hardware Integrations
- Physical smart lock & gate controller firmware/bridge implementing `DeviceTransportProtocol` (`src/services/deviceProtocol.ts`) over MQTT/TLS or HTTPS webhook with per-device Ed25519/ECDSA keys (`deviceKeyId`), verifying command signature, TTL expiry, and nonce uniqueness before actuation and reporting physical bolt/reed-switch confirmation asynchronously.
- Cellular IoT eSIM / gateway broker provisioning (if cellular locks are selected).
- Physical biometric reader enrollment hardware SDKs (if centralised template sync is desired).

## 6. External Service Costs (Ongoing Operator Estimates)
- **Vercel**: Hobby (Free for non-commercial evaluation) or Pro (~$20/month per seat for commercial production & team usage).
- **Supabase**: Free tier (500 MB DB, up to 2 projects, pauses after 7 days inactivity) or Pro ($25/month for continuous uptime, 8 GB DB, daily backups, and production SLA).
- **Optional Future Post-MVP Services**:
  - Safaricom Daraja M-Pesa API transaction fees (standard M-Pesa merchant tariff).
  - Cellular IoT eSIM data plans (per connected gate/lock SIM).
  - SMS gateway (e.g., Africa's Talking) for optional critical SMS alerts.
