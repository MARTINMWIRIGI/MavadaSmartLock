import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { requireSupabaseAuth, writeAuditLog } from './authMiddleware.ts';
import type { AuthedRequest } from './authMiddleware.ts';
import { getSupabaseAdmin } from './supabaseAdmin.ts';

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().max(40).default(''),
  emergencyContact: z.string().max(140).optional(),
});

const householdSchema = z.object({
  fullName: z.string().min(2).max(120),
  relationship: z.string().min(2).max(60),
  phone: z.string().max(40).default(''),
});

const createVisitorSchema = z.object({
  visitorName: z.string().min(2).max(120),
  visitorPhone: z.string().min(4).max(40),
  visitorEmail: z.string().email().optional().or(z.literal('')),
  permittedAccessPointIds: z.array(z.string().uuid()).min(1),
  validFrom: z.string().min(8),
  validUntil: z.string().min(8),
  notes: z.string().max(300).optional(),
});

const simulateAccessSchema = z.object({
  accessPointId: z.string().uuid().optional(),
});

const requestSchema = z.object({
  requestType: z.enum(['maintenance', 'support']),
  category: z.string().min(2).max(80),
  subject: z.string().min(3).max(160),
  details: z.string().max(800).default(''),
  priority: z.enum(['normal', 'urgent']).default('normal'),
});

interface ResolvedTenantContext {
  tenantProfile: {
    id: string;
    organisation_id: string;
    user_id: string | null;
    unit_id: string | null;
    full_name: string;
    email: string;
    phone: string;
    national_id_masked: string | null;
    emergency_contact: string | null;
    lease_start: string | null;
    lease_end: string | null;
    access_status: 'active' | 'suspended' | 'revoked';
  };
}

async function resolveOwnTenantProfile(
  userId: string,
  email: string
): Promise<ResolvedTenantContext | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const { data: byUid } = await admin
    .from('tenant_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (byUid) {
    return { tenantProfile: byUid };
  }

  // Only bind an unlinked profile when user holds an active 'tenant' membership in that org
  const { data: tenantMems } = await admin
    .from('organisation_memberships')
    .select('organisation_id')
    .eq('user_id', userId)
    .eq('role_key', 'tenant')
    .eq('status', 'active');

  const orgIds = (tenantMems ?? []).map((m) => String(m.organisation_id));
  if (orgIds.length === 0) return null;

  const { data: byEmail } = await admin
    .from('tenant_profiles')
    .select('*')
    .in('organisation_id', orgIds)
    .eq('email', email.toLowerCase())
    .is('user_id', null)
    .maybeSingle();

  if (!byEmail) return null;

  await admin.from('tenant_profiles').update({ user_id: userId }).eq('id', byEmail.id);
  return { tenantProfile: { ...byEmail, user_id: userId } };
}

export function createTenantRouter() {
  const router = express.Router();
  router.use(requireSupabaseAuth);

  // Tenant Self-Service Workspace (Strictly isolated to caller's own tenant_profile)
  router.get('/workspace', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const ctx = await resolveOwnTenantProfile(caller.userId, caller.email);
    if (!ctx) {
      return res.status(403).json({
        error: 'Tenant isolation check failed: no active resident profile linked to your account.',
      });
    }

    const tp = ctx.tenantProfile;
    const admin = getSupabaseAdmin()!;

    try {
      const [orgRes, unitRes, hhRes, visRes, evtRes, reqRes, notifRes] = await Promise.all([
        admin.from('organisations').select('*').eq('id', tp.organisation_id).single(),
        tp.unit_id
          ? admin.from('units').select('*').eq('id', tp.unit_id).eq('organisation_id', tp.organisation_id).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        admin
          .from('household_members')
          .select('*')
          .eq('tenant_profile_id', tp.id)
          .eq('organisation_id', tp.organisation_id)
          .order('full_name'),
        admin
          .from('visitor_invitations')
          .select('*')
          .eq('tenant_profile_id', tp.id)
          .eq('organisation_id', tp.organisation_id)
          .order('created_at', { ascending: false }),
        admin
          .from('visitor_access_events')
          .select('*')
          .eq('tenant_profile_id', tp.id)
          .eq('organisation_id', tp.organisation_id)
          .order('occurred_at', { ascending: false })
          .limit(50),
        admin
          .from('tenant_requests')
          .select('*')
          .eq('tenant_profile_id', tp.id)
          .eq('organisation_id', tp.organisation_id)
          .order('created_at', { ascending: false }),
        admin
          .from('tenant_notifications')
          .select('*')
          .eq('tenant_profile_id', tp.id)
          .eq('organisation_id', tp.organisation_id)
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

      const unit = unitRes.data;
      let estate = null;
      let building = null;
      let floor = null;
      let accessPoints: Array<{
        id: string;
        organisationId: string;
        estateId: string;
        buildingId?: string;
        floorId?: string;
        unitId?: string;
        name: string;
        deviceType: string;
        requiresSafetyInterlock: boolean;
      }> = [];

      if (unit) {
        const [estRes, bldRes, flrRes, apRes] = await Promise.all([
          admin.from('estates').select('*').eq('id', unit.estate_id).maybeSingle(),
          admin.from('buildings').select('*').eq('id', unit.building_id).maybeSingle(),
          admin.from('floors').select('*').eq('id', unit.floor_id).maybeSingle(),
          admin
            .from('access_points')
            .select('*')
            .eq('organisation_id', tp.organisation_id)
            .eq('estate_id', unit.estate_id),
        ]);

        estate = estRes.data
          ? {
              id: estRes.data.id,
              organisationId: estRes.data.organisation_id,
              name: estRes.data.name,
              location: estRes.data.location,
              description: estRes.data.description ?? undefined,
              buildingCount: 0,
              unitCount: 0,
              occupiedUnits: 0,
            }
          : null;

        building = bldRes.data
          ? {
              id: bldRes.data.id,
              organisationId: bldRes.data.organisation_id,
              estateId: bldRes.data.estate_id,
              name: bldRes.data.name,
              code: bldRes.data.code ?? undefined,
              floors: 0,
              units: 0,
            }
          : null;

        floor = flrRes.data
          ? {
              id: flrRes.data.id,
              organisationId: flrRes.data.organisation_id,
              estateId: flrRes.data.estate_id,
              buildingId: flrRes.data.building_id,
              label: flrRes.data.label,
              levelNumber: flrRes.data.level_number,
            }
          : null;

        // Only expose access points for caller's own unit OR shared entrances/gates in caller's estate/building
        accessPoints = (apRes.data ?? [])
          .filter(
            (ap) =>
              ap.unit_id === unit.id ||
              (ap.unit_id === null &&
                (ap.building_id === null || ap.building_id === unit.building_id))
          )
          .map((ap) => ({
            id: ap.id,
            organisationId: ap.organisation_id,
            estateId: ap.estate_id,
            buildingId: ap.building_id ?? undefined,
            floorId: ap.floor_id ?? undefined,
            unitId: ap.unit_id ?? undefined,
            name: ap.name,
            deviceType: ap.device_type,
            requiresSafetyInterlock: Boolean(ap.requires_safety_interlock),
          }));
      }

      const nowIso = new Date().toISOString();

      return res.json({
        profile: {
          id: tp.id,
          organisationId: tp.organisation_id,
          userId: tp.user_id,
          unitId: tp.unit_id,
          fullName: tp.full_name,
          email: tp.email,
          phone: tp.phone,
          nationalIdMasked: tp.national_id_masked ?? undefined,
          emergencyContact: tp.emergency_contact ?? undefined,
          leaseStart: tp.lease_start,
          leaseEnd: tp.lease_end,
          accessStatus: tp.access_status,
        },
        organisation: {
          id: orgRes.data?.id ?? tp.organisation_id,
          name: orgRes.data?.name ?? 'Assigned Organisation',
          primaryContact: orgRes.data?.primary_contact_name ?? 'Estate Desk',
          primaryContactEmail: orgRes.data?.primary_contact_email ?? undefined,
        },
        estate,
        building,
        floor,
        unit: unit
          ? {
              id: unit.id,
              organisationId: unit.organisation_id,
              estateId: unit.estate_id,
              buildingId: unit.building_id,
              floorId: unit.floor_id,
              unitCode: unit.unit_code,
              unitType: unit.unit_type,
              occupancyStatus: unit.occupancy_status,
              tenantName: tp.full_name,
              leaseStart: tp.lease_start,
              leaseEnd: tp.lease_end,
              householdMembers: (hhRes.data ?? []).length,
            }
          : null,
        accessPoints,
        assignedDevices: [],
        householdMembers: (hhRes.data ?? []).map((h) => ({
          id: h.id,
          organisationId: h.organisation_id,
          tenantProfileId: h.tenant_profile_id,
          unitId: h.unit_id,
          fullName: h.full_name,
          relationship: h.relationship,
          phone: h.phone,
          accessStatus: h.access_status,
        })),
        visitorInvitations: (visRes.data ?? []).map((v) => ({
          id: v.id,
          organisationId: v.organisation_id,
          estateId: v.estate_id,
          unitId: v.unit_id,
          tenantProfileId: v.tenant_profile_id,
          visitorName: v.visitor_name,
          visitorPhone: v.visitor_phone,
          visitorEmail: v.visitor_email ?? undefined,
          permittedAccessPointIds: v.permitted_access_point_ids ?? [],
          accessPointLabel: v.access_point_label,
          pinCode: v.pin_code,
          validFrom: v.valid_from,
          validUntil: v.valid_until,
          status:
            v.status === 'active' && v.valid_until < nowIso ? 'expired' : v.status,
          notes: v.notes ?? undefined,
          revokedAt: v.revoked_at,
          createdAt: v.created_at,
        })),
        accessHistory: (evtRes.data ?? []).map((e) => ({
          id: e.id,
          organisationId: e.organisation_id,
          unitId: e.unit_id,
          tenantProfileId: e.tenant_profile_id,
          invitationId: e.invitation_id,
          accessPointId: e.access_point_id,
          accessPointName: e.access_point_name,
          actorName: e.actor_name,
          actorType: e.actor_type,
          outcome: e.outcome,
          method: e.method,
          isSimulated: true,
          occurredAt: e.occurred_at,
        })),
        requests: (reqRes.data ?? []).map((r) => ({
          id: r.id,
          organisationId: r.organisation_id,
          unitId: r.unit_id,
          tenantProfileId: r.tenant_profile_id,
          requestType: r.request_type,
          category: r.category,
          subject: r.subject,
          details: r.details,
          priority: r.priority,
          status: r.status,
          createdAt: r.created_at,
        })),
        notifications: (notifRes.data ?? []).map((n) => ({
          id: n.id,
          organisationId: n.organisation_id,
          tenantProfileId: n.tenant_profile_id,
          title: n.title,
          message: n.message,
          category: n.category,
          isRead: Boolean(n.is_read),
          createdAt: n.created_at,
        })),
      });
    } catch (err) {
      console.error('Failed to load tenant workspace:', err);
      return res.status(500).json({ error: 'Unable to load tenant portal workspace.' });
    }
  });

  // Tenant Profile Self-Service Update (only contact fields)
  router.patch('/profile', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const ctx = await resolveOwnTenantProfile(caller.userId, caller.email);
    if (!ctx) return res.status(403).json({ error: 'Tenant profile not found.' });

    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid profile details.' });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('tenant_profiles')
      .update({
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        emergency_contact: parsed.data.emergencyContact ?? null,
      })
      .eq('id', ctx.tenantProfile.id)
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Could not update profile.' });

    await admin
      .from('profiles')
      .update({ full_name: parsed.data.fullName })
      .eq('id', caller.userId);

    return res.json(data);
  });

  // Tenant Household Members (strictly own profile)
  router.post('/household-members', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const ctx = await resolveOwnTenantProfile(caller.userId, caller.email);
    if (!ctx || !ctx.tenantProfile.unit_id) {
      return res.status(403).json({ error: 'Assigned tenant unit required.' });
    }
    if (ctx.tenantProfile.access_status !== 'active') {
      return res.status(403).json({ error: 'Your tenant access status is not active.' });
    }

    const parsed = householdSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid household member data.' });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('household_members')
      .insert({
        organisation_id: ctx.tenantProfile.organisation_id,
        tenant_profile_id: ctx.tenantProfile.id,
        unit_id: ctx.tenantProfile.unit_id,
        full_name: parsed.data.fullName,
        relationship: parsed.data.relationship,
        phone: parsed.data.phone,
        access_status: 'active',
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not add household member.' });
    return res.status(201).json(data);
  });

  router.delete('/household-members/:id', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const ctx = await resolveOwnTenantProfile(caller.userId, caller.email);
    if (!ctx) return res.status(403).json({ error: 'Tenant profile not found.' });

    const admin = getSupabaseAdmin()!;
    const { data: existing } = await admin
      .from('household_members')
      .select('id')
      .eq('id', req.params.id)
      .eq('tenant_profile_id', ctx.tenantProfile.id)
      .maybeSingle();

    if (!existing) {
      return res.status(403).json({
        error: 'Permission denied: household member does not belong to your profile.',
      });
    }

    await admin
      .from('household_members')
      .delete()
      .eq('id', req.params.id)
      .eq('tenant_profile_id', ctx.tenantProfile.id);

    return res.json({ ok: true });
  });

  // Visitor Invitations: Create, Revoke, Simulate Access Event
  router.post('/visitors', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const ctx = await resolveOwnTenantProfile(caller.userId, caller.email);
    if (!ctx || !ctx.tenantProfile.unit_id) {
      return res.status(403).json({ error: 'Active tenant unit assignment required.' });
    }
    if (ctx.tenantProfile.access_status !== 'active') {
      return res.status(403).json({ error: 'Tenant access is currently suspended or revoked.' });
    }

    const parsed = createVisitorSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid visitor invitation input.' });

    if (new Date(parsed.data.validUntil) <= new Date(parsed.data.validFrom)) {
      return res.status(400).json({ error: 'Expiry time must be after access start time.' });
    }

    const admin = getSupabaseAdmin()!;
    const { data: unit } = await admin
      .from('units')
      .select('id, estate_id, building_id')
      .eq('id', ctx.tenantProfile.unit_id)
      .single();

    if (!unit) return res.status(404).json({ error: 'Assigned unit not found.' });

    // Validate permitted access points belong strictly to tenant's estate & (own unit or shared)
    const { data: aps } = await admin
      .from('access_points')
      .select('id, name, unit_id, building_id, estate_id')
      .in('id', parsed.data.permittedAccessPointIds)
      .eq('organisation_id', ctx.tenantProfile.organisation_id)
      .eq('estate_id', unit.estate_id);

    const validAps = (aps ?? []).filter(
      (ap) =>
        ap.unit_id === unit.id ||
        (ap.unit_id === null && (ap.building_id === null || ap.building_id === unit.building_id))
    );

    if (validAps.length !== parsed.data.permittedAccessPointIds.length) {
      return res.status(403).json({
        error: 'Permission denied: selected access points include doors outside your unit scope.',
      });
    }

    const pinCode = String(crypto.randomInt(100000, 999999));
    const accessPointLabel = validAps.map((a) => a.name).join(' · ');

    const { data, error } = await admin
      .from('visitor_invitations')
      .insert({
        organisation_id: ctx.tenantProfile.organisation_id,
        estate_id: unit.estate_id,
        unit_id: unit.id,
        tenant_profile_id: ctx.tenantProfile.id,
        created_by_user_id: caller.userId,
        visitor_name: parsed.data.visitorName,
        visitor_phone: parsed.data.visitorPhone,
        visitor_email: parsed.data.visitorEmail || null,
        permitted_access_point_ids: parsed.data.permittedAccessPointIds,
        access_point_label: accessPointLabel,
        pin_code: pinCode,
        valid_from: parsed.data.validFrom,
        valid_until: parsed.data.validUntil,
        status: 'active',
        notes: parsed.data.notes ?? null,
      })
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: 'Unable to create visitor invitation.' });
    }

    await admin.from('tenant_notifications').insert({
      organisation_id: ctx.tenantProfile.organisation_id,
      tenant_profile_id: ctx.tenantProfile.id,
      title: 'Visitor Pass Created',
      message: `Issued Temporary PIN ${pinCode} for ${parsed.data.visitorName} (${accessPointLabel}).`,
      category: 'visitor',
    });

    await writeAuditLog({
      actorUserId: caller.userId,
      actorEmail: caller.email,
      actorRole: 'tenant',
      organisationId: ctx.tenantProfile.organisation_id,
      action: 'visitor_invitation.created',
      targetType: 'visitor_invitation',
      targetId: data.id,
      metadata: { visitorName: parsed.data.visitorName },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  router.post('/visitors/:id/revoke', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const ctx = await resolveOwnTenantProfile(caller.userId, caller.email);
    if (!ctx) return res.status(403).json({ error: 'Tenant profile not found.' });

    const admin = getSupabaseAdmin()!;
    const { data: inv } = await admin
      .from('visitor_invitations')
      .select('*')
      .eq('id', req.params.id)
      .eq('tenant_profile_id', ctx.tenantProfile.id)
      .maybeSingle();

    if (!inv) {
      return res.status(403).json({
        error: 'Permission denied: invitation not found in your resident account.',
      });
    }

    const revokedAt = new Date().toISOString();
    const { data, error } = await admin
      .from('visitor_invitations')
      .update({ status: 'revoked', revoked_at: revokedAt })
      .eq('id', inv.id)
      .eq('tenant_profile_id', ctx.tenantProfile.id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not revoke invitation.' });

    await admin.from('tenant_notifications').insert({
      organisation_id: ctx.tenantProfile.organisation_id,
      tenant_profile_id: ctx.tenantProfile.id,
      title: 'Visitor Pass Revoked',
      message: `Revoked visitor pass for ${inv.visitor_name} (PIN ${inv.pin_code}).`,
      category: 'visitor',
    });

    await writeAuditLog({
      actorUserId: caller.userId,
      actorEmail: caller.email,
      actorRole: 'tenant',
      organisationId: ctx.tenantProfile.organisation_id,
      action: 'visitor_invitation.revoked',
      targetType: 'visitor_invitation',
      targetId: inv.id,
      ipAddress: req.ip,
    });

    return res.json(data);
  });

  router.post('/visitors/:id/simulate-access', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const ctx = await resolveOwnTenantProfile(caller.userId, caller.email);
    if (!ctx) return res.status(403).json({ error: 'Tenant profile not found.' });

    const parsed = simulateAccessSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ error: 'Invalid access simulation payload.' });

    const admin = getSupabaseAdmin()!;
    const { data: inv } = await admin
      .from('visitor_invitations')
      .select('*')
      .eq('id', req.params.id)
      .eq('tenant_profile_id', ctx.tenantProfile.id)
      .maybeSingle();

    if (!inv) {
      return res.status(403).json({ error: 'Permission denied: invitation not found.' });
    }

    const apId =
      parsed.data.accessPointId ??
      (Array.isArray(inv.permitted_access_point_ids) ? inv.permitted_access_point_ids[0] : null);

    let apName = inv.access_point_label;
    if (apId) {
      const { data: apRow } = await admin
        .from('access_points')
        .select('name')
        .eq('id', apId)
        .maybeSingle();
      if (apRow?.name) apName = apRow.name;
    }

    const now = new Date();
    let outcome = 'Simulated Entry Granted';
    let allowed = true;

    if (inv.status === 'revoked') {
      outcome = 'Denied — Invitation Revoked (Simulated)';
      allowed = false;
    } else if (inv.status === 'expired' || new Date(inv.valid_until) < now) {
      outcome = 'Denied — Invitation Expired (Simulated)';
      allowed = false;
      if (inv.status === 'active') {
        await admin
          .from('visitor_invitations')
          .update({ status: 'expired' })
          .eq('id', inv.id);
      }
    } else if (new Date(inv.valid_from) > now) {
      outcome = 'Denied — Before Access Start Window (Simulated)';
      allowed = false;
    }

    const { data: evt, error: evtErr } = await admin
      .from('visitor_access_events')
      .insert({
        organisation_id: ctx.tenantProfile.organisation_id,
        unit_id: inv.unit_id,
        tenant_profile_id: ctx.tenantProfile.id,
        invitation_id: inv.id,
        access_point_id: apId,
        access_point_name: apName,
        actor_name: inv.visitor_name,
        actor_type: 'Visitor',
        outcome,
        method: 'Temporary Visitor PIN (Simulated)',
        is_simulated: true,
      })
      .select('*')
      .single();

    if (evtErr) return res.status(400).json({ error: 'Could not record visitor access event.' });

    await admin.from('tenant_notifications').insert({
      organisation_id: ctx.tenantProfile.organisation_id,
      tenant_profile_id: ctx.tenantProfile.id,
      title: allowed ? 'Visitor Access Recorded (Simulated)' : 'Visitor Entry Blocked (Simulated)',
      message: `${inv.visitor_name} at ${apName}: ${outcome}.`,
      category: 'access',
    });

    return res.status(allowed ? 201 : 400).json({
      allowed,
      outcome,
      event: evt,
    });
  });

  // Maintenance & Support Requests
  router.post('/requests', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const ctx = await resolveOwnTenantProfile(caller.userId, caller.email);
    if (!ctx || !ctx.tenantProfile.unit_id) {
      return res.status(403).json({ error: 'Tenant profile with unit assignment required.' });
    }

    const parsed = requestSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid request payload.' });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('tenant_requests')
      .insert({
        organisation_id: ctx.tenantProfile.organisation_id,
        unit_id: ctx.tenantProfile.unit_id,
        tenant_profile_id: ctx.tenantProfile.id,
        request_type: parsed.data.requestType,
        category: parsed.data.category,
        subject: parsed.data.subject,
        details: parsed.data.details,
        priority: parsed.data.priority,
        status: 'open',
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not submit request.' });

    await admin.from('tenant_notifications').insert({
      organisation_id: ctx.tenantProfile.organisation_id,
      tenant_profile_id: ctx.tenantProfile.id,
      title:
        parsed.data.requestType === 'maintenance'
          ? 'Maintenance Request Submitted'
          : 'Support Request Submitted',
      message: `${parsed.data.subject} (${parsed.data.priority} priority)`,
      category: parsed.data.requestType,
    });

    return res.status(201).json(data);
  });

  // Notifications Read State
  router.patch('/notifications/:id/read', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const ctx = await resolveOwnTenantProfile(caller.userId, caller.email);
    if (!ctx) return res.status(403).json({ error: 'Tenant profile not found.' });

    const admin = getSupabaseAdmin()!;
    const { error } = await admin
      .from('tenant_notifications')
      .update({ is_read: true })
      .eq('id', req.params.id)
      .eq('tenant_profile_id', ctx.tenantProfile.id);

    if (error) return res.status(400).json({ error: 'Unable to mark notification read.' });
    return res.json({ ok: true });
  });

  router.post('/notifications/read-all', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const ctx = await resolveOwnTenantProfile(caller.userId, caller.email);
    if (!ctx) return res.status(403).json({ error: 'Tenant profile not found.' });

    const admin = getSupabaseAdmin()!;
    await admin
      .from('tenant_notifications')
      .update({ is_read: true })
      .eq('tenant_profile_id', ctx.tenantProfile.id);

    return res.json({ ok: true });
  });

  return router;
}
