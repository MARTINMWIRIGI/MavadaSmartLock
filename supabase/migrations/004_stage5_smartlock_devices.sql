-- Mavada SmartLock — Stage 5: SmartLock Device Registry, Installation Records, Maintenance, Replacement & Simulated Event History
-- All devices and events are explicitly tracked as software-simulated until physical hardware integration.

-- Extend access_points.device_type CHECK constraint to include 'common_area'
ALTER TABLE public.access_points DROP CONSTRAINT IF EXISTS access_points_device_type_check;
ALTER TABLE public.access_points
  ADD CONSTRAINT access_points_device_type_check
  CHECK (device_type IN ('apartment_door', 'office_door', 'estate_gate', 'pedestrian_gate', 'shared_entrance', 'common_area'));

-- ============================================================================
-- 1. SMARTLOCK DEVICES REGISTRY
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.smartlock_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_code text NOT NULL UNIQUE,
  serial_number text NOT NULL UNIQUE,
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  estate_id uuid REFERENCES public.estates(id) ON DELETE SET NULL,
  access_point_id uuid REFERENCES public.access_points(id) ON DELETE SET NULL,
  device_type text NOT NULL
    CHECK (device_type IN ('apartment_door', 'office_door', 'estate_gate', 'pedestrian_gate', 'shared_entrance', 'common_area')),
  model_name text NOT NULL DEFAULT 'Mavada SL-Series (Simulated)',
  connectivity_status text NOT NULL DEFAULT 'online_simulated'
    CHECK (connectivity_status IN ('online_simulated', 'offline_simulated', 'degraded_simulated')),
  transport_mode text NOT NULL DEFAULT 'Wi-Fi Bridge (Simulated)',
  supports_battery boolean NOT NULL DEFAULT true,
  battery_percent integer CHECK (battery_percent IS NULL OR (battery_percent >= 0 AND battery_percent <= 100)),
  firmware_version text NOT NULL DEFAULT 'SIM-FW-1.0.0',
  physical_state text NOT NULL DEFAULT 'locked'
    CHECK (physical_state IN ('locked', 'unlocked', 'interlock_hold')),
  door_sensor_state text NOT NULL DEFAULT 'closed'
    CHECK (door_sensor_state IN ('closed', 'open', 'unknown')),
  maintenance_status text NOT NULL DEFAULT 'operational'
    CHECK (maintenance_status IN ('operational', 'maintenance_required', 'under_maintenance', 'faulty', 'retired')),
  commissioning_status text NOT NULL DEFAULT 'commissioned'
    CHECK (commissioning_status IN ('pending_install', 'commissioned', 'decommissioned')),
  supports_biometric_local_only boolean NOT NULL DEFAULT false,
  has_door_sensor boolean NOT NULL DEFAULT true,
  has_tamper_sensor boolean NOT NULL DEFAULT true,
  supports_safety_interlock boolean NOT NULL DEFAULT false,
  installed_at date,
  installer_name text,
  installation_notes text,
  replaced_by_device_id uuid REFERENCES public.smartlock_devices(id) ON DELETE SET NULL,
  last_communication_at timestamptz NOT NULL DEFAULT now(),
  is_simulated boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_smartlock_devices_org ON public.smartlock_devices(organisation_id);
CREATE INDEX IF NOT EXISTS idx_smartlock_devices_ap ON public.smartlock_devices(access_point_id);
CREATE INDEX IF NOT EXISTS idx_smartlock_devices_maint ON public.smartlock_devices(organisation_id, maintenance_status);

-- ============================================================================
-- 2. DEVICE EVENT HISTORY (SIMULATED TELEMETRY & COMMAND LOGS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.device_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  device_id uuid NOT NULL REFERENCES public.smartlock_devices(id) ON DELETE CASCADE,
  device_code text NOT NULL,
  access_point_id uuid REFERENCES public.access_points(id) ON DELETE SET NULL,
  event_type text NOT NULL
    CHECK (event_type IN (
      'online',
      'offline',
      'low_battery',
      'door_opened',
      'door_closed',
      'access_granted',
      'access_denied',
      'tamper_alert',
      'device_fault',
      'device_registered',
      'device_assigned',
      'device_replaced',
      'firmware_updated',
      'maintenance_updated'
    )),
  severity text NOT NULL DEFAULT 'info'
    CHECK (severity IN ('info', 'warning', 'critical')),
  summary text NOT NULL,
  protocol_adapter text NOT NULL DEFAULT 'simulated-protocol-v1',
  is_simulated boolean NOT NULL DEFAULT true,
  simulation_label text NOT NULL DEFAULT 'SIMULATED',
  actor_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_device_events_org ON public.device_events(organisation_id);
CREATE INDEX IF NOT EXISTS idx_device_events_device ON public.device_events(device_id, occurred_at DESC);

-- ============================================================================
-- 3. TRIGGERS & ROW LEVEL SECURITY
-- ============================================================================

DROP TRIGGER IF EXISTS trg_smartlock_devices_updated_at ON public.smartlock_devices;
CREATE TRIGGER trg_smartlock_devices_updated_at BEFORE UPDATE ON public.smartlock_devices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.smartlock_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "devices_select_isolated" ON public.smartlock_devices;
CREATE POLICY "devices_select_isolated" ON public.smartlock_devices FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_org_member(organisation_id)
  );

DROP POLICY IF EXISTS "devices_write_isolated" ON public.smartlock_devices;
CREATE POLICY "devices_write_isolated" ON public.smartlock_devices FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'maintenance_technician'])
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'maintenance_technician'])
  );

DROP POLICY IF EXISTS "device_events_select_isolated" ON public.device_events;
CREATE POLICY "device_events_select_isolated" ON public.device_events FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'caretaker', 'security_officer', 'maintenance_technician'])
  );

DROP POLICY IF EXISTS "device_events_insert_isolated" ON public.device_events;
CREATE POLICY "device_events_insert_isolated" ON public.device_events FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'security_officer', 'maintenance_technician'])
  );
