import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import {
  assertOrgPermission,
  requireSupabaseAuth,
  writeAuditLog,
} from './authMiddleware.ts';
import type { AuthedRequest } from './authMiddleware.ts';
import { canProvisionRole } from './rbac.ts';
import { getSupabaseAdmin } from './supabaseAdmin.ts';
import type { AppRole } from '../types/portal.ts';

const ORG_READ_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'property_manager',
  'caretaker',
  'security_officer',
  'accountant',
  'maintenance_technician',
];

const ESTATE_WRITE_ROLES: readonly AppRole[] = ['org_owner', 'estate_manager'];
const UNIT_WRITE_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'property_manager',
];

const estateSchema = z.object({
  organisationId: z.string().uuid(),
  name: z.string().min(2).max(120),
  location: z.string().max(180).default(''),
  description: z.string().max(400).optional(),
});

const buildingSchema = z.object({
  organisationId: z.string().uuid(),
  estateId: z.string().uuid(),
  name: z.string().min(1).max(120),
  code: z.string().max(40).optional(),
});

const floorSchema = z.object({
  organisationId: z.string().uuid(),
  estateId: z.string().uuid(),
  buildingId: z.string().uuid(),
  label: z.string().min(1).max(80),
  levelNumber: z.number().int().min(-10).max(200),
});

const unitSchema = z.object({
  organisationId: z.string().uuid(),
  estateId: z.string().uuid(),
  buildingId: z.string().uuid(),
  floorId: z.string().uuid(),
  unitCode: z.string().min(1).max(50),
  unitType: z.enum(['Residential Apartment', 'Commercial Office']),
  occupancyStatus: z.enum(['vacant', 'occupied', 'reserved', 'maintenance']).default('vacant'),
});

const accessPointSchema = z.object({
  organisationId: z.string().uuid(),
  estateId: z.string().uuid(),
  buildingId: z.string().uuid().optional(),
  floorId: z.string().uuid().optional(),
  unitId: z.string().uuid().optional(),
  name: z.string().min(2).max(140),
  deviceType: z.enum([
    'apartment_door',
    'office_door',
    'estate_gate',
    'pedestrian_gate',
    'shared_entrance',
    'common_area',
  ]),
  requiresSafetyInterlock: z.boolean().default(false),
});

const tenantSchema = z.object({
  organisationId: z.string().uuid(),
  unitId: z.string().uuid().nullable(),
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(160),
  phone: z.string().max(40).default(''),
  nationalIdMasked: z.string().max(40).optional(),
  emergencyContact: z.string().max(140).optional(),
  leaseStart: z.string().nullable().optional(),
  leaseEnd: z.string().nullable().optional(),
  accessStatus: z.enum(['active', 'suspended', 'revoked']).default('active'),
});

const transferSchema = z.object({
  organisationId: z.string().uuid(),
  tenantProfileId: z.string().uuid(),
  targetUnitId: z.string().uuid(),
  leaseStart: z.string().nullable().optional(),
  leaseEnd: z.string().nullable().optional(),
});

const invitationSchema = z.object({
  organisationId: z.string().uuid(),
  unitId: z.string().uuid(),
  tenantProfileId: z.string().uuid().optional(),
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(160),
});

const householdSchema = z.object({
  organisationId: z.string().uuid(),
  tenantProfileId: z.string().uuid(),
  unitId: z.string().uuid(),
  fullName: z.string().min(2).max(120),
  relationship: z.string().min(2).max(60),
  phone: z.string().max(40).default(''),
  accessStatus: z.enum(['active', 'suspended', 'revoked']).default('active'),
});

const staffRoleUpdateSchema = z.object({
  organisationId: z.string().uuid(),
  role: z.enum([
    'org_owner',
    'estate_manager',
    'property_manager',
    'caretaker',
    'security_officer',
    'accountant',
    'maintenance_technician',
  ]),
  status: z.enum(['active', 'invited', 'suspended']).optional(),
});

async function verifyRecordInOrg(
  table: 'estates' | 'buildings' | 'floors' | 'units' | 'tenant_profiles',
  id: string,
  organisationId: string
): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return false;
  const { data } = await admin
    .from(table)
    .select('id')
    .eq('id', id)
    .eq('organisation_id', organisationId)
    .maybeSingle();
  return Boolean(data);
}

export function createPropertyRouter() {
  const router = express.Router();
  router.use(requireSupabaseAuth);

  // Full Organisation-Scoped Property Workspace
  router.get('/workspace', async (req: AuthedRequest, res) => {
    const organisationId =
      typeof req.query.organisationId === 'string' ? req.query.organisationId : '';
    if (!organisationId) {
      return res.status(400).json({ error: 'organisationId query parameter is required.' });
    }

    const check = assertOrgPermission(req.caller!, organisationId, ORG_READ_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    try {
      const [
        orgRes,
        estatesRes,
        buildingsRes,
        floorsRes,
        unitsRes,
        apRes,
        tenantsRes,
        invitesRes,
        householdRes,
        staffRes,
      ] = await Promise.all([
        admin.from('organisations').select('*').eq('id', organisationId).single(),
        admin.from('estates').select('*').eq('organisation_id', organisationId).order('name'),
        admin.from('buildings').select('*').eq('organisation_id', organisationId).order('name'),
        admin
          .from('floors')
          .select('*')
          .eq('organisation_id', organisationId)
          .order('level_number'),
        admin.from('units').select('*').eq('organisation_id', organisationId).order('unit_code'),
        admin
          .from('access_points')
          .select('*')
          .eq('organisation_id', organisationId)
          .order('name'),
        admin
          .from('tenant_profiles')
          .select('*')
          .eq('organisation_id', organisationId)
          .order('full_name'),
        admin
          .from('tenant_invitations')
          .select('*')
          .eq('organisation_id', organisationId)
          .order('created_at', { ascending: false }),
        admin
          .from('household_members')
          .select('*')
          .eq('organisation_id', organisationId)
          .order('full_name'),
        admin
          .from('organisation_memberships')
          .select('id, organisation_id, user_id, role_key, status, profiles(full_name, email)')
          .eq('organisation_id', organisationId)
          .neq('role_key', 'tenant'),
      ]);

      if (orgRes.error || !orgRes.data) {
        return res.status(404).json({ error: 'Organisation not found.' });
      }

      return res.json({
        organisation: {
          id: orgRes.data.id,
          name: orgRes.data.name,
          slug: orgRes.data.slug,
          planTier: orgRes.data.plan_tier,
          status: orgRes.data.status,
          primaryContact: orgRes.data.primary_contact_name ?? '—',
          primaryContactEmail: orgRes.data.primary_contact_email ?? undefined,
          estateCount: estatesRes.data?.length ?? 0,
          unitCount: unitsRes.data?.length ?? 0,
          deviceCount: apRes.data?.length ?? 0,
        },
        estates: (estatesRes.data ?? []).map((e) => ({
          id: e.id,
          organisationId: e.organisation_id,
          name: e.name,
          location: e.location,
          description: e.description ?? undefined,
          buildingCount: (buildingsRes.data ?? []).filter((b) => b.estate_id === e.id).length,
          unitCount: (unitsRes.data ?? []).filter((u) => u.estate_id === e.id).length,
          occupiedUnits: (unitsRes.data ?? []).filter(
            (u) => u.estate_id === e.id && u.occupancy_status === 'occupied'
          ).length,
        })),
        buildings: (buildingsRes.data ?? []).map((b) => ({
          id: b.id,
          organisationId: b.organisation_id,
          estateId: b.estate_id,
          name: b.name,
          code: b.code ?? undefined,
          floors: (floorsRes.data ?? []).filter((f) => f.building_id === b.id).length,
          units: (unitsRes.data ?? []).filter((u) => u.building_id === b.id).length,
        })),
        floors: (floorsRes.data ?? []).map((f) => ({
          id: f.id,
          organisationId: f.organisation_id,
          estateId: f.estate_id,
          buildingId: f.building_id,
          label: f.label,
          levelNumber: f.level_number,
        })),
        units: (unitsRes.data ?? []).map((u) => {
          const tenant = (tenantsRes.data ?? []).find((t) => t.unit_id === u.id);
          const hhCount = (householdRes.data ?? []).filter((h) => h.unit_id === u.id).length;
          return {
            id: u.id,
            organisationId: u.organisation_id,
            estateId: u.estate_id,
            buildingId: u.building_id,
            floorId: u.floor_id,
            unitCode: u.unit_code,
            unitType: u.unit_type,
            occupancyStatus: u.occupancy_status,
            tenantName: tenant?.full_name ?? null,
            leaseStart: tenant?.lease_start ?? null,
            leaseEnd: tenant?.lease_end ?? null,
            householdMembers: hhCount,
          };
        }),
        accessPoints: (apRes.data ?? []).map((ap) => ({
          id: ap.id,
          organisationId: ap.organisation_id,
          estateId: ap.estate_id,
          buildingId: ap.building_id ?? undefined,
          floorId: ap.floor_id ?? undefined,
          unitId: ap.unit_id ?? undefined,
          name: ap.name,
          deviceType: ap.device_type,
          requiresSafetyInterlock: Boolean(ap.requires_safety_interlock),
        })),
        tenants: (tenantsRes.data ?? []).map((t) => ({
          id: t.id,
          organisationId: t.organisation_id,
          userId: t.user_id,
          unitId: t.unit_id,
          fullName: t.full_name,
          email: t.email,
          phone: t.phone,
          nationalIdMasked: t.national_id_masked ?? undefined,
          emergencyContact: t.emergency_contact ?? undefined,
          leaseStart: t.lease_start,
          leaseEnd: t.lease_end,
          accessStatus: t.access_status,
        })),
        invitations: (invitesRes.data ?? []).map((inv) => ({
          id: inv.id,
          organisationId: inv.organisation_id,
          unitId: inv.unit_id,
          tenantProfileId: inv.tenant_profile_id,
          email: inv.email,
          fullName: inv.full_name,
          inviteCode: inv.invite_code,
          status: inv.status,
          expiresAt: inv.expires_at,
        })),
        householdMembers: (householdRes.data ?? []).map((h) => ({
          id: h.id,
          organisationId: h.organisation_id,
          tenantProfileId: h.tenant_profile_id,
          unitId: h.unit_id,
          fullName: h.full_name,
          relationship: h.relationship,
          phone: h.phone,
          accessStatus: h.access_status,
        })),
        staffMembers: (staffRes.data ?? []).map((m) => {
          const prof = m.profiles as unknown as
            | { full_name?: string; email?: string }
            | { full_name?: string; email?: string }[]
            | null;
          const p = Array.isArray(prof) ? prof[0] : prof;
          return {
            id: m.id,
            organisationId: m.organisation_id,
            userId: m.user_id,
            fullName: p?.full_name || p?.email || 'Staff Member',
            email: p?.email || '',
            role: m.role_key as AppRole,
            status: m.status,
          };
        }),
      });
    } catch (err) {
      console.error('Failed to load property workspace:', err);
      return res.status(500).json({ error: 'Unable to load property workspace.' });
    }
  });

  // Update Organisation Metadata
  router.patch('/organisation/:id', async (req: AuthedRequest, res) => {
    const orgId = req.params.id;
    const check = assertOrgPermission(req.caller!, orgId, ['org_owner']);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const schema = z.object({
      name: z.string().min(2).max(120),
      primaryContact: z.string().max(120).optional(),
      primaryContactEmail: z.string().email().optional().or(z.literal('')),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid organisation details.' });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('organisations')
      .update({
        name: parsed.data.name,
        primary_contact_name: parsed.data.primaryContact ?? null,
        primary_contact_email: parsed.data.primaryContactEmail || null,
      })
      .eq('id', orgId)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Unable to update organisation.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: orgId,
      action: 'organisation.updated',
      targetType: 'organisation',
      targetId: orgId,
      ipAddress: req.ip,
    });

    return res.json(data);
  });

  // Estates CRUD
  router.post('/estates', async (req: AuthedRequest, res) => {
    const parsed = estateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid estate details.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, ESTATE_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('estates')
      .insert({
        organisation_id: parsed.data.organisationId,
        name: parsed.data.name,
        location: parsed.data.location,
        description: parsed.data.description ?? null,
        created_by: req.caller!.userId,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not create estate.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'estate.created',
      targetType: 'estate',
      targetId: data.id,
      metadata: { name: data.name },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  router.patch('/estates/:id', async (req: AuthedRequest, res) => {
    const parsed = estateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid estate update payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, ESTATE_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('estates')
      .update({
        name: parsed.data.name,
        location: parsed.data.location,
        description: parsed.data.description ?? null,
      })
      .eq('id', req.params.id)
      .eq('organisation_id', parsed.data.organisationId)
      .select('*')
      .single();

    if (error || !data) return res.status(404).json({ error: 'Estate not found in organisation.' });
    return res.json(data);
  });

  // Buildings CRUD
  router.post('/buildings', async (req: AuthedRequest, res) => {
    const parsed = buildingSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid building payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const sameEstate = await verifyRecordInOrg(
      'estates',
      parsed.data.estateId,
      parsed.data.organisationId
    );
    if (!sameEstate) {
      return res.status(403).json({ error: 'Parent estate does not belong to this organisation.' });
    }

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('buildings')
      .insert({
        organisation_id: parsed.data.organisationId,
        estate_id: parsed.data.estateId,
        name: parsed.data.name,
        code: parsed.data.code ?? null,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not create building.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'building.created',
      targetType: 'building',
      targetId: data.id,
      metadata: { name: data.name },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  router.patch('/buildings/:id', async (req: AuthedRequest, res) => {
    const schema = z.object({
      organisationId: z.string().uuid(),
      name: z.string().min(1).max(120),
      code: z.string().max(40).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid building update payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('buildings')
      .update({ name: parsed.data.name, code: parsed.data.code ?? null })
      .eq('id', req.params.id)
      .eq('organisation_id', parsed.data.organisationId)
      .select('*')
      .single();

    if (error || !data) return res.status(404).json({ error: 'Building not found in organisation.' });
    return res.json(data);
  });

  // Floors CRUD
  router.post('/floors', async (req: AuthedRequest, res) => {
    const parsed = floorSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid floor payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const sameBuilding = await verifyRecordInOrg(
      'buildings',
      parsed.data.buildingId,
      parsed.data.organisationId
    );
    if (!sameBuilding) {
      return res.status(403).json({ error: 'Parent building does not belong to this organisation.' });
    }

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('floors')
      .insert({
        organisation_id: parsed.data.organisationId,
        estate_id: parsed.data.estateId,
        building_id: parsed.data.buildingId,
        label: parsed.data.label,
        level_number: parsed.data.levelNumber,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not create floor.' });
    return res.status(201).json(data);
  });

  router.patch('/floors/:id', async (req: AuthedRequest, res) => {
    const schema = z.object({
      organisationId: z.string().uuid(),
      label: z.string().min(1).max(80),
      levelNumber: z.number().int().min(-10).max(200),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid floor update payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('floors')
      .update({ label: parsed.data.label, level_number: parsed.data.levelNumber })
      .eq('id', req.params.id)
      .eq('organisation_id', parsed.data.organisationId)
      .select('*')
      .single();

    if (error || !data) return res.status(404).json({ error: 'Floor not found in organisation.' });
    return res.json(data);
  });

  // Units CRUD
  router.post('/units', async (req: AuthedRequest, res) => {
    const parsed = unitSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid unit payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('units')
      .insert({
        organisation_id: parsed.data.organisationId,
        estate_id: parsed.data.estateId,
        building_id: parsed.data.buildingId,
        floor_id: parsed.data.floorId,
        unit_code: parsed.data.unitCode,
        unit_type: parsed.data.unitType,
        occupancy_status: parsed.data.occupancyStatus,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not create unit.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'unit.created',
      targetType: 'unit',
      targetId: data.id,
      metadata: { unitCode: data.unit_code },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  router.patch('/units/:id', async (req: AuthedRequest, res) => {
    const schema = z.object({
      organisationId: z.string().uuid(),
      unitCode: z.string().min(1).max(50).optional(),
      unitType: z.enum(['Residential Apartment', 'Commercial Office']).optional(),
      occupancyStatus: z.enum(['vacant', 'occupied', 'reserved', 'maintenance']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid unit update payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const updatePayload: Record<string, unknown> = {};
    if (parsed.data.unitCode !== undefined) updatePayload.unit_code = parsed.data.unitCode;
    if (parsed.data.unitType !== undefined) updatePayload.unit_type = parsed.data.unitType;
    if (parsed.data.occupancyStatus !== undefined)
      updatePayload.occupancy_status = parsed.data.occupancyStatus;

    const { data, error } = await admin
      .from('units')
      .update(updatePayload)
      .eq('id', req.params.id)
      .eq('organisation_id', parsed.data.organisationId)
      .select('*')
      .single();

    if (error || !data) return res.status(404).json({ error: 'Unit not found.' });
    return res.json(data);
  });

  // Access Points CRUD
  router.post('/access-points', async (req: AuthedRequest, res) => {
    const parsed = accessPointSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid access point payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, ESTATE_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const sameEstate = await verifyRecordInOrg(
      'estates',
      parsed.data.estateId,
      parsed.data.organisationId
    );
    if (!sameEstate) {
      return res.status(403).json({ error: 'Estate does not belong to this organisation.' });
    }
    if (
      parsed.data.unitId &&
      !(await verifyRecordInOrg('units', parsed.data.unitId, parsed.data.organisationId))
    ) {
      return res.status(403).json({ error: 'Unit does not belong to this organisation.' });
    }

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('access_points')
      .insert({
        organisation_id: parsed.data.organisationId,
        estate_id: parsed.data.estateId,
        building_id: parsed.data.buildingId ?? null,
        floor_id: parsed.data.floorId ?? null,
        unit_id: parsed.data.unitId ?? null,
        name: parsed.data.name,
        device_type: parsed.data.deviceType,
        requires_safety_interlock: parsed.data.requiresSafetyInterlock,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not create access point.' });
    return res.status(201).json(data);
  });

  // Tenant Registration & Profile Update
  router.post('/tenants', async (req: AuthedRequest, res) => {
    const parsed = tenantSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid tenant registration payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    if (
      parsed.data.leaseStart &&
      parsed.data.leaseEnd &&
      parsed.data.leaseEnd < parsed.data.leaseStart
    ) {
      return res.status(400).json({ error: 'Lease end date cannot precede lease start date.' });
    }

    if (
      parsed.data.unitId &&
      !(await verifyRecordInOrg('units', parsed.data.unitId, parsed.data.organisationId))
    ) {
      return res.status(403).json({ error: 'Assigned unit does not belong to this organisation.' });
    }

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('tenant_profiles')
      .insert({
        organisation_id: parsed.data.organisationId,
        unit_id: parsed.data.unitId,
        full_name: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        national_id_masked: parsed.data.nationalIdMasked ?? null,
        emergency_contact: parsed.data.emergencyContact ?? null,
        lease_start: parsed.data.leaseStart ?? null,
        lease_end: parsed.data.leaseEnd ?? null,
        access_status: parsed.data.accessStatus,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not register tenant profile.' });

    if (parsed.data.unitId) {
      await admin
        .from('units')
        .update({ occupancy_status: 'occupied' })
        .eq('id', parsed.data.unitId)
        .eq('organisation_id', parsed.data.organisationId);
    }

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'tenant.registered',
      targetType: 'tenant_profile',
      targetId: data.id,
      metadata: { email: data.email, unitId: parsed.data.unitId },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  router.patch('/tenants/:id', async (req: AuthedRequest, res) => {
    const schema = tenantSchema.partial().extend({ organisationId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid tenant update payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const updateData: Record<string, unknown> = {};
    if (parsed.data.fullName !== undefined) updateData.full_name = parsed.data.fullName;
    if (parsed.data.phone !== undefined) updateData.phone = parsed.data.phone;
    if (parsed.data.emergencyContact !== undefined)
      updateData.emergency_contact = parsed.data.emergencyContact;
    if (parsed.data.leaseStart !== undefined) updateData.lease_start = parsed.data.leaseStart;
    if (parsed.data.leaseEnd !== undefined) updateData.lease_end = parsed.data.leaseEnd;
    if (parsed.data.accessStatus !== undefined)
      updateData.access_status = parsed.data.accessStatus;

    const { data, error } = await admin
      .from('tenant_profiles')
      .update(updateData)
      .eq('id', req.params.id)
      .eq('organisation_id', parsed.data.organisationId)
      .select('*')
      .single();

    if (error || !data) return res.status(404).json({ error: 'Tenant profile not found.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'tenant.updated',
      targetType: 'tenant_profile',
      targetId: data.id,
      metadata: { accessStatus: data.access_status },
      ipAddress: req.ip,
    });

    return res.json(data);
  });

  // Tenant Transfer Between Units (Same-Organisation Atomic Isolation)
  router.post('/tenants/transfer', async (req: AuthedRequest, res) => {
    const parsed = transferSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid tenant transfer payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data: tenant, error: tenantErr } = await admin
      .from('tenant_profiles')
      .select('*')
      .eq('id', parsed.data.tenantProfileId)
      .eq('organisation_id', parsed.data.organisationId)
      .single();

    if (tenantErr || !tenant) {
      return res.status(404).json({ error: 'Tenant profile not found in this organisation.' });
    }

    const { data: targetUnit, error: unitErr } = await admin
      .from('units')
      .select('*')
      .eq('id', parsed.data.targetUnitId)
      .eq('organisation_id', parsed.data.organisationId)
      .single();

    if (unitErr || !targetUnit) {
      return res.status(403).json({
        error: 'Target unit does not exist within your organisation scope.',
      });
    }

    const previousUnitId = tenant.unit_id as string | null;

    await admin
      .from('tenant_profiles')
      .update({
        unit_id: targetUnit.id,
        lease_start: parsed.data.leaseStart ?? tenant.lease_start,
        lease_end: parsed.data.leaseEnd ?? tenant.lease_end,
      })
      .eq('id', tenant.id)
      .eq('organisation_id', parsed.data.organisationId);

    await admin
      .from('household_members')
      .update({ unit_id: targetUnit.id })
      .eq('tenant_profile_id', tenant.id)
      .eq('organisation_id', parsed.data.organisationId);

    if (previousUnitId && previousUnitId !== targetUnit.id) {
      await admin
        .from('units')
        .update({ occupancy_status: 'vacant' })
        .eq('id', previousUnitId)
        .eq('organisation_id', parsed.data.organisationId);
    }

    await admin
      .from('units')
      .update({ occupancy_status: 'occupied' })
      .eq('id', targetUnit.id)
      .eq('organisation_id', parsed.data.organisationId);

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'tenant.transferred_unit',
      targetType: 'tenant_profile',
      targetId: tenant.id,
      metadata: { fromUnitId: previousUnitId, toUnitId: targetUnit.id },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, tenantId: tenant.id, toUnitId: targetUnit.id });
  });

  // Tenant Invitations
  router.post('/invitations', async (req: AuthedRequest, res) => {
    const parsed = invitationSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid invitation details.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const sameUnit = await verifyRecordInOrg('units', parsed.data.unitId, parsed.data.organisationId);
    if (!sameUnit) {
      return res.status(403).json({ error: 'Invitation unit does not belong to this organisation.' });
    }

    const admin = getSupabaseAdmin()!;
    const inviteCode = `MVD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const { data, error } = await admin
      .from('tenant_invitations')
      .insert({
        organisation_id: parsed.data.organisationId,
        unit_id: parsed.data.unitId,
        tenant_profile_id: parsed.data.tenantProfileId ?? null,
        email: parsed.data.email,
        full_name: parsed.data.fullName,
        invite_code: inviteCode,
        status: 'pending',
        invited_by: req.caller!.userId,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not create invitation.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'tenant_invitation.sent',
      targetType: 'tenant_invitation',
      targetId: data.id,
      metadata: { email: data.email },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  router.patch('/invitations/:id', async (req: AuthedRequest, res) => {
    const schema = z.object({
      organisationId: z.string().uuid(),
      status: z.enum(['pending', 'accepted', 'revoked', 'expired']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid invitation update.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('tenant_invitations')
      .update({ status: parsed.data.status })
      .eq('id', req.params.id)
      .eq('organisation_id', parsed.data.organisationId)
      .select('*')
      .single();

    if (error || !data) return res.status(404).json({ error: 'Invitation not found.' });
    return res.json(data);
  });

  // Household Members CRUD
  router.post('/household-members', async (req: AuthedRequest, res) => {
    const parsed = householdSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid household member payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const sameTenant = await verifyRecordInOrg(
      'tenant_profiles',
      parsed.data.tenantProfileId,
      parsed.data.organisationId
    );
    const sameUnit = await verifyRecordInOrg('units', parsed.data.unitId, parsed.data.organisationId);
    if (!sameTenant || !sameUnit) {
      return res.status(403).json({
        error: 'Tenant profile and unit must belong to the same organisation.',
      });
    }

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('household_members')
      .insert({
        organisation_id: parsed.data.organisationId,
        tenant_profile_id: parsed.data.tenantProfileId,
        unit_id: parsed.data.unitId,
        full_name: parsed.data.fullName,
        relationship: parsed.data.relationship,
        phone: parsed.data.phone,
        access_status: parsed.data.accessStatus,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not add household member.' });
    return res.status(201).json(data);
  });

  router.delete('/household-members/:id', async (req: AuthedRequest, res) => {
    const organisationId =
      typeof req.query.organisationId === 'string' ? req.query.organisationId : '';
    if (!organisationId) return res.status(400).json({ error: 'organisationId required.' });

    const check = assertOrgPermission(req.caller!, organisationId, UNIT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { error } = await admin
      .from('household_members')
      .delete()
      .eq('id', req.params.id)
      .eq('organisation_id', organisationId);

    if (error) return res.status(400).json({ error: 'Could not remove household member.' });
    return res.json({ ok: true });
  });

  // Staff Role Assignment
  router.patch('/staff/:membershipId', async (req: AuthedRequest, res) => {
    const parsed = staffRoleUpdateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid staff role update payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, ESTATE_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    if (!canProvisionRole(req.caller!.isSuperAdmin, check.actorRole, parsed.data.role)) {
      return res.status(403).json({
        error: 'Insufficient privileges to assign the requested staff role.',
      });
    }

    const admin = getSupabaseAdmin()!;
    const updatePayload: Record<string, unknown> = { role_key: parsed.data.role };
    if (parsed.data.status) updatePayload.status = parsed.data.status;

    const { data, error } = await admin
      .from('organisation_memberships')
      .update(updatePayload)
      .eq('id', req.params.membershipId)
      .eq('organisation_id', parsed.data.organisationId)
      .select('*')
      .single();

    if (error || !data) return res.status(404).json({ error: 'Staff membership not found.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'staff.role_updated',
      targetType: 'organisation_membership',
      targetId: req.params.membershipId,
      metadata: { role: parsed.data.role },
      ipAddress: req.ip,
    });

    return res.json(data);
  });

  return router;
}
