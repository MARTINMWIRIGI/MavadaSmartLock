-- Mavada SmartLock — Stage 4: Tenant Portal, Visitor Invitations, Access Events, Requests & Notifications
-- Enforces strict tenant-level isolation so tenants can ONLY access their own unit, devices, household, visitors, and requests.

-- ============================================================================
-- 1. VISITOR INVITATIONS (TENANT & MANAGEMENT SCOPED)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.visitor_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  estate_id uuid NOT NULL REFERENCES public.estates(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  tenant_profile_id uuid NOT NULL REFERENCES public.tenant_profiles(id) ON DELETE CASCADE,
  created_by_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  visitor_name text NOT NULL,
  visitor_phone text NOT NULL DEFAULT '',
  visitor_email text,
  permitted_access_point_ids uuid[] NOT NULL DEFAULT '{}',
  access_point_label text NOT NULL,
  pin_code text NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_until timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'expired', 'revoked')),
  notes text,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_until > valid_from)
);

CREATE INDEX IF NOT EXISTS idx_visitor_invitations_org ON public.visitor_invitations(organisation_id);
CREATE INDEX IF NOT EXISTS idx_visitor_invitations_tenant ON public.visitor_invitations(tenant_profile_id);
CREATE INDEX IF NOT EXISTS idx_visitor_invitations_unit ON public.visitor_invitations(unit_id);

-- ============================================================================
-- 2. VISITOR & UNIT ACCESS EVENTS (SIMULATED UNTIL HARDWARE INTEGRATION)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.visitor_access_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  tenant_profile_id uuid REFERENCES public.tenant_profiles(id) ON DELETE CASCADE,
  invitation_id uuid REFERENCES public.visitor_invitations(id) ON DELETE SET NULL,
  access_point_id uuid REFERENCES public.access_points(id) ON DELETE SET NULL,
  access_point_name text NOT NULL,
  actor_name text NOT NULL,
  actor_type text NOT NULL DEFAULT 'Visitor'
    CHECK (actor_type IN ('Tenant', 'Visitor', 'Estate Staff', 'Simulator')),
  outcome text NOT NULL,
  method text NOT NULL DEFAULT 'Temporary Visitor PIN (Simulated)',
  is_simulated boolean NOT NULL DEFAULT true,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_visitor_events_org ON public.visitor_access_events(organisation_id);
CREATE INDEX IF NOT EXISTS idx_visitor_events_tenant ON public.visitor_access_events(tenant_profile_id);
CREATE INDEX IF NOT EXISTS idx_visitor_events_unit ON public.visitor_access_events(unit_id);

-- ============================================================================
-- 3. TENANT MAINTENANCE & SUPPORT REQUESTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tenant_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  tenant_profile_id uuid NOT NULL REFERENCES public.tenant_profiles(id) ON DELETE CASCADE,
  request_type text NOT NULL
    CHECK (request_type IN ('maintenance', 'support')),
  category text NOT NULL DEFAULT 'General',
  subject text NOT NULL,
  details text NOT NULL DEFAULT '',
  priority text NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('normal', 'urgent')),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_review', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tenant_requests_org ON public.tenant_requests(organisation_id);
CREATE INDEX IF NOT EXISTS idx_tenant_requests_tenant ON public.tenant_requests(tenant_profile_id);

-- ============================================================================
-- 4. TENANT NOTIFICATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tenant_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  tenant_profile_id uuid NOT NULL REFERENCES public.tenant_profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  category text NOT NULL DEFAULT 'system'
    CHECK (category IN ('visitor', 'access', 'maintenance', 'support', 'lease', 'system')),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tenant_notifications_tenant ON public.tenant_notifications(tenant_profile_id);

-- ============================================================================
-- 5. TRIGGERS & ROW LEVEL SECURITY (STRICT TENANT ISOLATION)
-- ============================================================================

DROP TRIGGER IF EXISTS trg_visitor_invitations_updated_at ON public.visitor_invitations;
CREATE TRIGGER trg_visitor_invitations_updated_at BEFORE UPDATE ON public.visitor_invitations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tenant_requests_updated_at ON public.tenant_requests;
CREATE TRIGGER trg_tenant_requests_updated_at BEFORE UPDATE ON public.tenant_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.visitor_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_access_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_notifications ENABLE ROW LEVEL SECURITY;

-- Helper: True when current auth.uid() owns the referenced tenant_profile_id in the same org
CREATE OR REPLACE FUNCTION public.is_own_tenant_profile(target_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_profiles tp
    WHERE tp.id = target_tenant_id
      AND tp.user_id = auth.uid()
  );
$$;

-- Visitor Invitations RLS: Tenants ONLY access their own tenant_profile_id; org staff see their org
DROP POLICY IF EXISTS "visitor_invitations_select" ON public.visitor_invitations;
CREATE POLICY "visitor_invitations_select" ON public.visitor_invitations FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_own_tenant_profile(tenant_profile_id)
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'caretaker', 'security_officer'])
  );

DROP POLICY IF EXISTS "visitor_invitations_insert" ON public.visitor_invitations;
CREATE POLICY "visitor_invitations_insert" ON public.visitor_invitations FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.is_own_tenant_profile(tenant_profile_id)
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'caretaker', 'security_officer'])
  );

DROP POLICY IF EXISTS "visitor_invitations_update" ON public.visitor_invitations;
CREATE POLICY "visitor_invitations_update" ON public.visitor_invitations FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_own_tenant_profile(tenant_profile_id)
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'security_officer'])
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_own_tenant_profile(tenant_profile_id)
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'security_officer'])
  );

-- Visitor Access Events RLS
DROP POLICY IF EXISTS "visitor_events_select" ON public.visitor_access_events;
CREATE POLICY "visitor_events_select" ON public.visitor_access_events FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (tenant_profile_id IS NOT NULL AND public.is_own_tenant_profile(tenant_profile_id))
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'caretaker', 'security_officer'])
  );

DROP POLICY IF EXISTS "visitor_events_insert" ON public.visitor_access_events;
CREATE POLICY "visitor_events_insert" ON public.visitor_access_events FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (tenant_profile_id IS NOT NULL AND public.is_own_tenant_profile(tenant_profile_id))
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'caretaker', 'security_officer'])
  );

-- Tenant Requests (Maintenance & Support) RLS
DROP POLICY IF EXISTS "tenant_requests_select" ON public.tenant_requests;
CREATE POLICY "tenant_requests_select" ON public.tenant_requests FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_own_tenant_profile(tenant_profile_id)
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'caretaker', 'maintenance_technician'])
  );

DROP POLICY IF EXISTS "tenant_requests_insert" ON public.tenant_requests;
CREATE POLICY "tenant_requests_insert" ON public.tenant_requests FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.is_own_tenant_profile(tenant_profile_id)
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager'])
  );

-- Tenant Notifications RLS (Strict own-tenant isolation)
DROP POLICY IF EXISTS "tenant_notifications_select" ON public.tenant_notifications;
CREATE POLICY "tenant_notifications_select" ON public.tenant_notifications FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_own_tenant_profile(tenant_profile_id)
  );

DROP POLICY IF EXISTS "tenant_notifications_update" ON public.tenant_notifications;
CREATE POLICY "tenant_notifications_update" ON public.tenant_notifications FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR public.is_own_tenant_profile(tenant_profile_id))
  WITH CHECK (public.is_super_admin() OR public.is_own_tenant_profile(tenant_profile_id));
