-- Mavada SmartLock — Stage 2: Identity, Organisations, 9-Role RBAC, RLS & Audit Log Foundation
-- Target: Supabase PostgreSQL 15+

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ROLE DEFINITIONS & GRANULAR PERMISSIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.roles (
  role_key text PRIMARY KEY,
  display_name text NOT NULL,
  portal text NOT NULL CHECK (portal IN ('admin', 'management', 'tenant')),
  is_platform_wide boolean NOT NULL DEFAULT false,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.roles (role_key, display_name, portal, is_platform_wide, description)
VALUES
  ('super_admin', 'Mavada Super Admin', 'admin', true, 'Platform-wide operator for Mavada Technologies.'),
  ('org_owner', 'Organisation Owner', 'management', false, 'Full administrative control over an assigned organisation.'),
  ('estate_manager', 'Estate Manager', 'management', false, 'Manages estates, staff provisioning, units, devices, and security.'),
  ('property_manager', 'Property Manager', 'management', false, 'Manages buildings, units, leases, tenants, and visitor workflows.'),
  ('caretaker', 'Caretaker', 'management', false, 'On-site operations, visitor verification, and unit handovers.'),
  ('security_officer', 'Security Officer', 'management', false, 'Monitors gate access, security incidents, and visitor check-ins.'),
  ('accountant', 'Accountant', 'management', false, 'Views organisation billing records, leases, and financial summaries.'),
  ('maintenance_technician', 'Maintenance Technician', 'management', false, 'Handles maintenance tickets and hardware health diagnostics.'),
  ('tenant', 'Tenant', 'tenant', false, 'Resident access to assigned unit locks, visitor passes, and history.')
ON CONFLICT (role_key) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  portal = EXCLUDED.portal,
  is_platform_wide = EXCLUDED.is_platform_wide,
  description = EXCLUDED.description;

CREATE TABLE IF NOT EXISTS public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_key text NOT NULL REFERENCES public.roles(role_key) ON DELETE CASCADE,
  permission_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role_key, permission_key)
);

INSERT INTO public.role_permissions (role_key, permission_key)
VALUES
  -- Mavada Super Admin
  ('super_admin', 'platform:manage_all'),
  ('super_admin', 'organisations:create'),
  ('super_admin', 'accounts:provision_any'),
  ('super_admin', 'devices:simulate'),
  ('super_admin', 'audit:read_global'),
  -- Organisation Owner
  ('org_owner', 'org:manage'),
  ('org_owner', 'members:provision_org'),
  ('org_owner', 'estates:manage'),
  ('org_owner', 'tenants:manage'),
  ('org_owner', 'devices:view'),
  ('org_owner', 'billing:view'),
  ('org_owner', 'security:manage'),
  ('org_owner', 'audit:read_org'),
  -- Estate Manager
  ('estate_manager', 'members:provision_staff'),
  ('estate_manager', 'estates:manage'),
  ('estate_manager', 'tenants:manage'),
  ('estate_manager', 'devices:view'),
  ('estate_manager', 'security:manage'),
  ('estate_manager', 'audit:read_org'),
  -- Property Manager
  ('property_manager', 'estates:view'),
  ('property_manager', 'tenants:manage'),
  ('property_manager', 'visitors:manage'),
  ('property_manager', 'devices:view'),
  -- Caretaker
  ('caretaker', 'estates:view'),
  ('caretaker', 'visitors:manage'),
  ('caretaker', 'maintenance:manage'),
  -- Security Officer
  ('security_officer', 'visitors:manage'),
  ('security_officer', 'security:manage'),
  ('security_officer', 'audit:read_org'),
  -- Accountant
  ('accountant', 'billing:view'),
  ('accountant', 'tenants:view_leases'),
  -- Maintenance Technician
  ('maintenance_technician', 'devices:view'),
  ('maintenance_technician', 'maintenance:manage'),
  -- Tenant
  ('tenant', 'tenant:locks_view'),
  ('tenant', 'tenant:visitors_manage'),
  ('tenant', 'tenant:history_view'),
  ('tenant', 'tenant:maintenance_submit')
ON CONFLICT (role_key, permission_key) DO NOTHING;

-- ============================================================================
-- 2. USER PROFILES, ORGANISATIONS & MEMBERSHIPS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL DEFAULT '',
  phone text,
  is_super_admin boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organisations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  plan_tier text NOT NULL DEFAULT 'Standard',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'trial', 'suspended')),
  primary_contact_name text,
  primary_contact_email text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organisation_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_key text NOT NULL REFERENCES public.roles(role_key),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'suspended')),
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organisation_id, user_id),
  CONSTRAINT memberships_no_super_admin CHECK (role_key <> 'super_admin')
);

CREATE INDEX IF NOT EXISTS idx_memberships_user ON public.organisation_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_org ON public.organisation_memberships(organisation_id);

-- ============================================================================
-- 3. IMMUTABLE AUDIT LOG FOUNDATION
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email text,
  actor_role text NOT NULL,
  organisation_id uuid REFERENCES public.organisations(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_org_created ON public.audit_logs(organisation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_user_id, created_at DESC);

-- ============================================================================
-- 4. SECURITY TRIGGERS (ANTI-PRIVILEGE-ESCALATION)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_organisations_updated_at ON public.organisations;
CREATE TRIGGER trg_organisations_updated_at
  BEFORE UPDATE ON public.organisations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_memberships_updated_at ON public.organisation_memberships;
CREATE TRIGGER trg_memberships_updated_at
  BEFORE UPDATE ON public.organisation_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Automatically provision a standard non-privileged profile when a user signs up.
-- Public sign-ups NEVER receive is_super_admin = true.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, is_super_admin, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    false,
    true
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent any non-service-role session from flipping is_super_admin or is_active.
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    IF NEW.is_super_admin IS DISTINCT FROM OLD.is_super_admin THEN
      RAISE EXCEPTION 'Insufficient privileges to modify super admin status.';
    END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Insufficient privileges to modify account status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- ============================================================================
-- 5. RLS HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_super_admin = true
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_member(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organisation_memberships m
    WHERE m.organisation_id = p_org_id
      AND m.user_id = auth.uid()
      AND m.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_org_role(p_org_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organisation_memberships m
    WHERE m.organisation_id = p_org_id
      AND m.user_id = auth.uid()
      AND m.status = 'active'
      AND m.role_key = ANY(p_roles)
  );
$$;

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organisation_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Roles & Permissions (read-only reference tables for authenticated users)
DROP POLICY IF EXISTS "roles_read_authenticated" ON public.roles;
CREATE POLICY "roles_read_authenticated"
  ON public.roles FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "role_permissions_read_authenticated" ON public.role_permissions;
CREATE POLICY "role_permissions_read_authenticated"
  ON public.role_permissions FOR SELECT
  TO authenticated
  USING (true);

-- Profiles (self, super_admin, or shared-organisation managers)
DROP POLICY IF EXISTS "profiles_select_isolated" ON public.profiles;
CREATE POLICY "profiles_select_isolated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.organisation_memberships caller
      JOIN public.organisation_memberships target
        ON caller.organisation_id = target.organisation_id
      WHERE caller.user_id = auth.uid()
        AND caller.status = 'active'
        AND caller.role_key IN ('org_owner', 'estate_manager', 'property_manager')
        AND target.user_id = profiles.id
    )
  );

DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (id = auth.uid() OR public.is_super_admin());

-- Organisations (organisation-level isolation)
DROP POLICY IF EXISTS "organisations_select_isolated" ON public.organisations;
CREATE POLICY "organisations_select_isolated"
  ON public.organisations FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_org_member(id)
  );

DROP POLICY IF EXISTS "organisations_insert_super_admin" ON public.organisations;
CREATE POLICY "organisations_insert_super_admin"
  ON public.organisations FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "organisations_update_owner_or_admin" ON public.organisations;
CREATE POLICY "organisations_update_owner_or_admin"
  ON public.organisations FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(id, ARRAY['org_owner'])
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(id, ARRAY['org_owner'])
  );

-- Organisation Memberships (organisation-level isolation)
DROP POLICY IF EXISTS "memberships_select_isolated" ON public.organisation_memberships;
CREATE POLICY "memberships_select_isolated"
  ON public.organisation_memberships FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_super_admin()
    OR public.has_org_role(
      organisation_id,
      ARRAY['org_owner', 'estate_manager', 'property_manager']
    )
  );

DROP POLICY IF EXISTS "memberships_manage_isolated" ON public.organisation_memberships;
CREATE POLICY "memberships_manage_isolated"
  ON public.organisation_memberships FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager'])
  )
  WITH CHECK (
    role_key <> 'super_admin'
    AND (
      public.is_super_admin()
      OR (
        public.has_org_role(organisation_id, ARRAY['org_owner'])
        AND role_key IN (
          'org_owner', 'estate_manager', 'property_manager', 'caretaker',
          'security_officer', 'accountant', 'maintenance_technician', 'tenant'
        )
      )
      OR (
        public.has_org_role(organisation_id, ARRAY['estate_manager'])
        AND role_key IN (
          'property_manager', 'caretaker', 'security_officer',
          'accountant', 'maintenance_technician', 'tenant'
        )
      )
    )
  );

-- Audit Logs (append-only via server-side service_role; read isolated by org/role)
DROP POLICY IF EXISTS "audit_logs_select_isolated" ON public.audit_logs;
CREATE POLICY "audit_logs_select_isolated"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR (
      organisation_id IS NOT NULL
      AND public.has_org_role(
        organisation_id,
        ARRAY['org_owner', 'estate_manager', 'security_officer']
      )
    )
    OR actor_user_id = auth.uid()
  );
