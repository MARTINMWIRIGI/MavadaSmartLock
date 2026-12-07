# Mavada SmartLock — Database Migrations & Backup Guide

## 1. Migration Order (Supabase PostgreSQL)
Apply migrations in exact numerical order inside `supabase/migrations/`:

1. `001_stage2_identity_rbac_audit.sql` — Profiles, organisations, organisation memberships, role permissions, helper RLS functions (`is_super_admin`, `is_org_member`, `has_org_role`), and immutable audit log table.
2. `002_stage3_property_management.sql` — Property hierarchy (`estates`, `building_blocks`, `floors`, `units`, `access_points`), `tenant_profiles`, `tenant_invitations`, `household_members`, and org-isolated RLS policies.
3. `003_stage4_tenant_visitor_portal.sql` — `visitor_invitations`, `visitor_access_events`, `tenant_requests`, and `tenant_notifications` with unit/tenant owner RLS enforcement.
4. `004_stage5_smartlock_devices.sql` — `smart_lock_devices` and `device_events` (including explicit `is_simulated` and `simulation_label` metadata).
5. `005_stage6_access_security.sql` — `access_permissions`, `user_device_assignments`, `permission_change_history`, `access_events`, `security_incidents`, `emergency_access_requests`, `remote_access_commands`, and `consumed_command_nonces` for replay protection.
6. `006_stage7_commercial_reporting_notifications.sql` — `subscription_plans`, `customer_subscriptions`, `lock_quantity_records`, `commercial_invoices`, `payment_records` (separating `recorded_unverified` / `pending_callback` from `verified_successful`), `in_app_notifications`, and `notification_preferences`.

## 2. Applying Migrations
Using Supabase CLI against your linked project:
```bash
supabase link --project-ref <YOUR_SUPABASE_PROJECT_REF>
supabase db push
```
Or execute each `.sql` file in order inside the Supabase SQL Editor.

## 3. Backup & Point-in-Time Recovery (PITR)
- **Supabase Automated Backups**: Daily snapshots are enabled on paid Supabase plans; verify schedule under **Project Settings → Database → Backups**.
- **Pre-Release Logical Dump** (before schema upgrades):
```bash
pg_dump "$SUPABASE_DB_URL" \
  --no-owner --no-privileges --schema=public \
  --file="mavada_smartlock_backup_$(date +%Y%m%d_%H%M%S).sql"
```
- **Restore Verification**: Test restores periodically in a staging Supabase project (`psql "$STAGING_DB_URL" < backup.sql`) and confirm RLS remains enabled across all tables (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`).
