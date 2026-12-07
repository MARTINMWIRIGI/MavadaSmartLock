-- Mavada SmartLock — Stage 6: Software Access Management, Security Foundation & Signed Remote Command Architecture
-- All device controls and telemetry are explicitly software-simulated until physical hardware integration.

-- ============================================================================
-- 1. ACCESS PERMISSIONS & USER-TO-DEVICE ASSIGNMENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.access_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  subject_type text NOT NULL CHECK (subject_type IN ('tenant', 'staff', 'visitor')),
  subject_ref text NOT NULL,
  subject_name text NOT NULL,
  subject_role text NOT NULL,
  scope_type text NOT NULL CHECK (scope_type IN ('unit', 'access_point', 'device', 'estate')),
  scope_id text NOT NULL,
  scope_label text NOT NULL,
  permission_level text NOT NULL CHECK (permission_level IN ('entry', 'schedule_limited', 'supervisory', 'emergency_override')),
  schedule_summary text NOT NULL DEFAULT '24/7 Continuous (Policy)',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'revoked', 'expired')),
  granted_by text NOT NULL,
  reason text,
  valid_from timestamptz,
  valid_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_access_permissions_org ON public.access_permissions(organisation_id, status);

CREATE TABLE IF NOT EXISTS public.user_device_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  subject_type text NOT NULL CHECK (subject_type IN ('tenant', 'staff', 'visitor')),
  subject_ref text NOT NULL,
  subject_name text NOT NULL,
  subject_role text NOT NULL,
  device_id uuid REFERENCES public.smartlock_devices(id) ON DELETE SET NULL,
  device_code text NOT NULL,
  access_point_id uuid REFERENCES public.access_points(id) ON DELETE SET NULL,
  access_point_name text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'revoked')),
  assigned_by text NOT NULL,
  valid_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_device_assignments_org ON public.user_device_assignments(organisation_id, device_code);

CREATE TABLE IF NOT EXISTS public.permission_change_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('access_permission', 'device_assignment', 'tenant_access_status', 'staff_permission', 'visitor_permission')),
  target_id text NOT NULL,
  subject_name text NOT NULL,
  actor_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  previous_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  new_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_permission_change_org ON public.permission_change_history(organisation_id, created_at DESC);

-- ============================================================================
-- 2. UNIFIED ACCESS EVENTS, FAILED ACCESS, TAMPER & SECURITY INCIDENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.access_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  estate_id uuid REFERENCES public.estates(id) ON DELETE SET NULL,
  unit_id uuid REFERENCES public.units(id) ON DELETE SET NULL,
  access_point_id uuid REFERENCES public.access_points(id) ON DELETE SET NULL,
  access_point_name text NOT NULL,
  device_id uuid REFERENCES public.smartlock_devices(id) ON DELETE SET NULL,
  device_code text NOT NULL,
  actor_name text NOT NULL,
  actor_type text NOT NULL CHECK (actor_type IN ('Tenant', 'Staff', 'Visitor', 'Emergency', 'Simulator')),
  event_category text NOT NULL CHECK (event_category IN ('access_granted', 'access_denied', 'failed_access', 'tamper_alert', 'remote_command', 'emergency_access')),
  outcome text NOT NULL CHECK (outcome IN ('granted', 'denied', 'failed', 'blocked_interlock', 'expired', 'tamper_detected')),
  method text NOT NULL,
  failure_reason text,
  is_simulated boolean NOT NULL DEFAULT true,
  simulation_label text NOT NULL DEFAULT 'SIMULATED',
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_access_events_org ON public.access_events(organisation_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_access_events_category ON public.access_events(organisation_id, event_category);

CREATE TABLE IF NOT EXISTS public.security_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  estate_id uuid REFERENCES public.estates(id) ON DELETE SET NULL,
  device_id uuid REFERENCES public.smartlock_devices(id) ON DELETE SET NULL,
  device_code text NOT NULL,
  access_event_id uuid REFERENCES public.access_events(id) ON DELETE SET NULL,
  incident_type text NOT NULL CHECK (incident_type IN ('tamper_alert', 'failed_access_burst', 'interlock_fault', 'offline_device', 'replay_attempt', 'emergency_override')),
  severity text NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  title text NOT NULL,
  summary text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved')),
  assigned_to text,
  resolution_notes text,
  is_simulated boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_security_incidents_org ON public.security_incidents(organisation_id, status);

-- ============================================================================
-- 3. EMERGENCY ACCESS REQUESTS & SIGNED REMOTE ACCESS COMMAND WORKFLOW
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.emergency_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  estate_id uuid REFERENCES public.estates(id) ON DELETE SET NULL,
  access_point_id uuid REFERENCES public.access_points(id) ON DELETE SET NULL,
  access_point_name text NOT NULL,
  device_id uuid REFERENCES public.smartlock_devices(id) ON DELETE SET NULL,
  device_code text NOT NULL,
  requested_by_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  requested_by_name text NOT NULL,
  requested_by_role text NOT NULL,
  incident_reference text,
  justification text NOT NULL,
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'authorised', 'denied', 'active', 'expired', 'revoked')),
  authorised_by_name text,
  authorised_at timestamptz,
  expires_at timestamptz,
  is_simulated boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emergency_access_org ON public.emergency_access_requests(organisation_id, status);

CREATE TABLE IF NOT EXISTS public.remote_access_commands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  device_id uuid REFERENCES public.smartlock_devices(id) ON DELETE SET NULL,
  device_code text NOT NULL,
  device_serial text NOT NULL,
  device_key_id text NOT NULL,
  access_point_name text NOT NULL,
  actor_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_name text NOT NULL,
  actor_role text NOT NULL,
  command_action text NOT NULL CHECK (command_action IN ('unlock', 'lock', 'emergency_unlock', 'status_probe')),
  lifecycle_state text NOT NULL DEFAULT 'requested'
    CHECK (lifecycle_state IN ('requested', 'authorised', 'sent', 'acknowledged', 'physically_confirmed', 'failed', 'expired')),
  nonce text NOT NULL UNIQUE,
  signature_algorithm text NOT NULL DEFAULT 'HMAC-SHA256 / Ed25519-Envelope-v1',
  command_signature text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  acknowledged_at timestamptz,
  physically_confirmed_at timestamptz,
  failure_reason text,
  is_simulated boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_remote_commands_org ON public.remote_access_commands(organisation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.consumed_command_nonces (
  nonce text PRIMARY KEY,
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  device_code text NOT NULL,
  command_id uuid NOT NULL REFERENCES public.remote_access_commands(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 4. TRIGGERS & ROW LEVEL SECURITY (STRICT ORGANISATION ISOLATION)
-- ============================================================================

DROP TRIGGER IF EXISTS trg_access_permissions_updated_at ON public.access_permissions;
CREATE TRIGGER trg_access_permissions_updated_at BEFORE UPDATE ON public.access_permissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_device_assignments_updated_at ON public.user_device_assignments;
CREATE TRIGGER trg_user_device_assignments_updated_at BEFORE UPDATE ON public.user_device_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_security_incidents_updated_at ON public.security_incidents;
CREATE TRIGGER trg_security_incidents_updated_at BEFORE UPDATE ON public.security_incidents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_emergency_access_updated_at ON public.emergency_access_requests;
CREATE TRIGGER trg_emergency_access_updated_at BEFORE UPDATE ON public.emergency_access_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_remote_commands_updated_at ON public.remote_access_commands;
CREATE TRIGGER trg_remote_commands_updated_at BEFORE UPDATE ON public.remote_access_commands
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.access_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_device_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permission_change_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_access_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.remote_access_commands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumed_command_nonces ENABLE ROW LEVEL SECURITY;

-- Policies: Super Admin global; Org security/management roles strictly scoped to organisation_id
DROP POLICY IF EXISTS "access_permissions_select_isolated" ON public.access_permissions;
CREATE POLICY "access_permissions_select_isolated" ON public.access_permissions FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'caretaker', 'security_officer', 'maintenance_technician'])
  );

DROP POLICY IF EXISTS "access_permissions_write_isolated" ON public.access_permissions;
CREATE POLICY "access_permissions_write_isolated" ON public.access_permissions FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'security_officer'])
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'security_officer'])
  );

DROP POLICY IF EXISTS "user_device_assignments_isolated" ON public.user_device_assignments;
CREATE POLICY "user_device_assignments_isolated" ON public.user_device_assignments FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'security_officer'])
    OR user_id = auth.uid()
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'security_officer'])
  );

DROP POLICY IF EXISTS "permission_history_isolated" ON public.permission_change_history;
CREATE POLICY "permission_history_isolated" ON public.permission_change_history FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'security_officer'])
  );

DROP POLICY IF EXISTS "permission_history_insert_isolated" ON public.permission_change_history;
CREATE POLICY "permission_history_insert_isolated" ON public.permission_change_history FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'security_officer'])
  );

DROP POLICY IF EXISTS "access_events_isolated" ON public.access_events;
CREATE POLICY "access_events_isolated" ON public.access_events FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'caretaker', 'security_officer', 'maintenance_technician'])
  );

DROP POLICY IF EXISTS "access_events_insert_isolated" ON public.access_events;
CREATE POLICY "access_events_insert_isolated" ON public.access_events FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'security_officer', 'maintenance_technician'])
  );

DROP POLICY IF EXISTS "security_incidents_isolated" ON public.security_incidents;
CREATE POLICY "security_incidents_isolated" ON public.security_incidents FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'security_officer', 'maintenance_technician'])
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'security_officer', 'maintenance_technician'])
  );

DROP POLICY IF EXISTS "emergency_access_isolated" ON public.emergency_access_requests;
CREATE POLICY "emergency_access_isolated" ON public.emergency_access_requests FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'security_officer', 'caretaker', 'maintenance_technician'])
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'security_officer', 'caretaker', 'maintenance_technician'])
  );

DROP POLICY IF EXISTS "remote_commands_isolated" ON public.remote_access_commands;
CREATE POLICY "remote_commands_isolated" ON public.remote_access_commands FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'security_officer', 'maintenance_technician'])
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'security_officer'])
  );

DROP POLICY IF EXISTS "consumed_nonces_isolated" ON public.consumed_command_nonces;
CREATE POLICY "consumed_nonces_isolated" ON public.consumed_command_nonces FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'security_officer'])
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'security_officer'])
  );
