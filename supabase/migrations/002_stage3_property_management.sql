-- Mavada SmartLock — Stage 3: Property Hierarchy, Tenants, Leases, Households & Invitations
-- Hierarchy: Organisation -> Estate -> Building/Block -> Floor -> Unit -> Access Point
-- Strictly enforces organisation-level isolation on every table.

-- ============================================================================
-- 1. PROPERTY HIERARCHY TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.estates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  name text NOT NULL,
  location text NOT NULL DEFAULT '',
  description text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_estates_org ON public.estates(organisation_id);

CREATE TABLE IF NOT EXISTS public.buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  estate_id uuid NOT NULL REFERENCES public.estates(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildings_org ON public.buildings(organisation_id);
CREATE INDEX IF NOT EXISTS idx_buildings_estate ON public.buildings(estate_id);

CREATE TABLE IF NOT EXISTS public.floors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  estate_id uuid NOT NULL REFERENCES public.estates(id) ON DELETE CASCADE,
  building_id uuid NOT NULL REFERENCES public.buildings(id) ON DELETE CASCADE,
  label text NOT NULL,
  level_number integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_floors_org ON public.floors(organisation_id);
CREATE INDEX IF NOT EXISTS idx_floors_building ON public.floors(building_id);

CREATE TABLE IF NOT EXISTS public.units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  estate_id uuid NOT NULL REFERENCES public.estates(id) ON DELETE CASCADE,
  building_id uuid NOT NULL REFERENCES public.buildings(id) ON DELETE CASCADE,
  floor_id uuid NOT NULL REFERENCES public.floors(id) ON DELETE CASCADE,
  unit_code text NOT NULL,
  unit_type text NOT NULL DEFAULT 'Residential Apartment'
    CHECK (unit_type IN ('Residential Apartment', 'Commercial Office')),
  occupancy_status text NOT NULL DEFAULT 'vacant'
    CHECK (occupancy_status IN ('vacant', 'occupied', 'reserved', 'maintenance')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (building_id, unit_code)
);

CREATE INDEX IF NOT EXISTS idx_units_org ON public.units(organisation_id);
CREATE INDEX IF NOT EXISTS idx_units_floor ON public.units(floor_id);
CREATE INDEX IF NOT EXISTS idx_units_occupancy ON public.units(organisation_id, occupancy_status);

CREATE TABLE IF NOT EXISTS public.access_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  estate_id uuid NOT NULL REFERENCES public.estates(id) ON DELETE CASCADE,
  building_id uuid REFERENCES public.buildings(id) ON DELETE CASCADE,
  floor_id uuid REFERENCES public.floors(id) ON DELETE CASCADE,
  unit_id uuid REFERENCES public.units(id) ON DELETE CASCADE,
  name text NOT NULL,
  device_type text NOT NULL
    CHECK (device_type IN ('apartment_door', 'office_door', 'estate_gate', 'pedestrian_gate', 'shared_entrance')),
  requires_safety_interlock boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_access_points_org ON public.access_points(organisation_id);
CREATE INDEX IF NOT EXISTS idx_access_points_unit ON public.access_points(unit_id);

-- ============================================================================
-- 2. TENANT PROFILES, LEASES, INVITATIONS & HOUSEHOLD MEMBERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tenant_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  unit_id uuid REFERENCES public.units(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL DEFAULT '',
  national_id_masked text,
  emergency_contact text,
  lease_start date,
  lease_end date,
  access_status text NOT NULL DEFAULT 'active'
    CHECK (access_status IN ('active', 'suspended', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organisation_id, email)
);

CREATE INDEX IF NOT EXISTS idx_tenant_profiles_org ON public.tenant_profiles(organisation_id);
CREATE INDEX IF NOT EXISTS idx_tenant_profiles_unit ON public.tenant_profiles(unit_id);
CREATE INDEX IF NOT EXISTS idx_tenant_profiles_user ON public.tenant_profiles(user_id);

CREATE TABLE IF NOT EXISTS public.tenant_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  tenant_profile_id uuid REFERENCES public.tenant_profiles(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  invite_code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tenant_invitations_org ON public.tenant_invitations(organisation_id);

CREATE TABLE IF NOT EXISTS public.household_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  tenant_profile_id uuid NOT NULL REFERENCES public.tenant_profiles(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  relationship text NOT NULL DEFAULT 'Family Member',
  phone text NOT NULL DEFAULT '',
  access_status text NOT NULL DEFAULT 'active'
    CHECK (access_status IN ('active', 'suspended', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_household_members_org ON public.household_members(organisation_id);
CREATE INDEX IF NOT EXISTS idx_household_members_tenant ON public.household_members(tenant_profile_id);

-- ============================================================================
-- 3. UPDATED_AT & CROSS-ORGANISATION INTEGRITY TRIGGERS
-- ============================================================================

DROP TRIGGER IF EXISTS trg_estates_updated_at ON public.estates;
CREATE TRIGGER trg_estates_updated_at BEFORE UPDATE ON public.estates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_buildings_updated_at ON public.buildings;
CREATE TRIGGER trg_buildings_updated_at BEFORE UPDATE ON public.buildings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_floors_updated_at ON public.floors;
CREATE TRIGGER trg_floors_updated_at BEFORE UPDATE ON public.floors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_units_updated_at ON public.units;
CREATE TRIGGER trg_units_updated_at BEFORE UPDATE ON public.units
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_access_points_updated_at ON public.access_points;
CREATE TRIGGER trg_access_points_updated_at BEFORE UPDATE ON public.access_points
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tenant_profiles_updated_at ON public.tenant_profiles;
CREATE TRIGGER trg_tenant_profiles_updated_at BEFORE UPDATE ON public.tenant_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tenant_invitations_updated_at ON public.tenant_invitations;
CREATE TRIGGER trg_tenant_invitations_updated_at BEFORE UPDATE ON public.tenant_invitations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_household_members_updated_at ON public.household_members;
CREATE TRIGGER trg_household_members_updated_at BEFORE UPDATE ON public.household_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Ensure child records cannot reference parents from a different organisation
CREATE OR REPLACE FUNCTION public.verify_same_org_hierarchy()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_parent_org uuid;
BEGIN
  IF TG_TABLE_NAME = 'buildings' THEN
    SELECT organisation_id INTO v_parent_org FROM public.estates WHERE id = NEW.estate_id;
    IF v_parent_org IS DISTINCT FROM NEW.organisation_id THEN
      RAISE EXCEPTION 'Building organisation mismatch with parent estate.';
    END IF;
  ELSIF TG_TABLE_NAME = 'floors' THEN
    SELECT organisation_id INTO v_parent_org FROM public.buildings WHERE id = NEW.building_id;
    IF v_parent_org IS DISTINCT FROM NEW.organisation_id THEN
      RAISE EXCEPTION 'Floor organisation mismatch with parent building.';
    END IF;
  ELSIF TG_TABLE_NAME = 'units' THEN
    SELECT organisation_id INTO v_parent_org FROM public.floors WHERE id = NEW.floor_id;
    IF v_parent_org IS DISTINCT FROM NEW.organisation_id THEN
      RAISE EXCEPTION 'Unit organisation mismatch with parent floor.';
    END IF;
  ELSIF TG_TABLE_NAME = 'tenant_profiles' AND NEW.unit_id IS NOT NULL THEN
    SELECT organisation_id INTO v_parent_org FROM public.units WHERE id = NEW.unit_id;
    IF v_parent_org IS DISTINCT FROM NEW.organisation_id THEN
      RAISE EXCEPTION 'Tenant unit assignment must belong to the same organisation.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_buildings_org_check ON public.buildings;
CREATE TRIGGER trg_buildings_org_check BEFORE INSERT OR UPDATE ON public.buildings
  FOR EACH ROW EXECUTE FUNCTION public.verify_same_org_hierarchy();

DROP TRIGGER IF EXISTS trg_floors_org_check ON public.floors;
CREATE TRIGGER trg_floors_org_check BEFORE INSERT OR UPDATE ON public.floors
  FOR EACH ROW EXECUTE FUNCTION public.verify_same_org_hierarchy();

DROP TRIGGER IF EXISTS trg_units_org_check ON public.units;
CREATE TRIGGER trg_units_org_check BEFORE INSERT OR UPDATE ON public.units
  FOR EACH ROW EXECUTE FUNCTION public.verify_same_org_hierarchy();

DROP TRIGGER IF EXISTS trg_tenant_profiles_org_check ON public.tenant_profiles;
CREATE TRIGGER trg_tenant_profiles_org_check BEFORE INSERT OR UPDATE ON public.tenant_profiles
  FOR EACH ROW EXECUTE FUNCTION public.verify_same_org_hierarchy();

-- ============================================================================
-- 4. ROW LEVEL SECURITY (STRICT ORGANISATION ISOLATION)
-- ============================================================================

ALTER TABLE public.estates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.floors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;

-- Estates
DROP POLICY IF EXISTS "estates_org_select" ON public.estates;
CREATE POLICY "estates_org_select" ON public.estates FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_org_member(organisation_id));

DROP POLICY IF EXISTS "estates_org_write" ON public.estates;
CREATE POLICY "estates_org_write" ON public.estates FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager']));

-- Buildings
DROP POLICY IF EXISTS "buildings_org_select" ON public.buildings;
CREATE POLICY "buildings_org_select" ON public.buildings FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_org_member(organisation_id));

DROP POLICY IF EXISTS "buildings_org_write" ON public.buildings;
CREATE POLICY "buildings_org_write" ON public.buildings FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager']));

-- Floors
DROP POLICY IF EXISTS "floors_org_select" ON public.floors;
CREATE POLICY "floors_org_select" ON public.floors FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_org_member(organisation_id));

DROP POLICY IF EXISTS "floors_org_write" ON public.floors;
CREATE POLICY "floors_org_write" ON public.floors FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager']));

-- Units
DROP POLICY IF EXISTS "units_org_select" ON public.units;
CREATE POLICY "units_org_select" ON public.units FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_org_member(organisation_id));

DROP POLICY IF EXISTS "units_org_write" ON public.units;
CREATE POLICY "units_org_write" ON public.units FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager']));

-- Access Points
DROP POLICY IF EXISTS "access_points_org_select" ON public.access_points;
CREATE POLICY "access_points_org_select" ON public.access_points FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_org_member(organisation_id));

DROP POLICY IF EXISTS "access_points_org_write" ON public.access_points;
CREATE POLICY "access_points_org_write" ON public.access_points FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager']));

-- Tenant Profiles (staff see org tenants; tenants only see their own profile)
DROP POLICY IF EXISTS "tenant_profiles_isolated_select" ON public.tenant_profiles;
CREATE POLICY "tenant_profiles_isolated_select" ON public.tenant_profiles FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR user_id = auth.uid()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'caretaker', 'security_officer', 'accountant'])
  );

DROP POLICY IF EXISTS "tenant_profiles_isolated_write" ON public.tenant_profiles;
CREATE POLICY "tenant_profiles_isolated_write" ON public.tenant_profiles FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager']));

-- Tenant Invitations
DROP POLICY IF EXISTS "tenant_invitations_isolated_select" ON public.tenant_invitations;
CREATE POLICY "tenant_invitations_isolated_select" ON public.tenant_invitations FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager'])
  );

DROP POLICY IF EXISTS "tenant_invitations_isolated_write" ON public.tenant_invitations;
CREATE POLICY "tenant_invitations_isolated_write" ON public.tenant_invitations FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager']));

-- Household Members
DROP POLICY IF EXISTS "household_members_isolated_select" ON public.household_members;
CREATE POLICY "household_members_isolated_select" ON public.household_members FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.tenant_profiles tp
      WHERE tp.id = household_members.tenant_profile_id AND tp.user_id = auth.uid()
    )
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager', 'caretaker', 'security_officer'])
  );

DROP POLICY IF EXISTS "household_members_isolated_write" ON public.household_members;
CREATE POLICY "household_members_isolated_write" ON public.household_members FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.tenant_profiles tp
      WHERE tp.id = household_members.tenant_profile_id AND tp.user_id = auth.uid()
    )
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager'])
  )
  WITH CHECK (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.tenant_profiles tp
      WHERE tp.id = household_members.tenant_profile_id AND tp.user_id = auth.uid()
    )
    OR public.has_org_role(organisation_id, ARRAY['org_owner', 'estate_manager', 'property_manager'])
  );
