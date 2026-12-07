import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import {
  assertOrgPermission,
  requireSupabaseAuth,
  writeAuditLog,
} from './authMiddleware.ts';
import type { AuthedRequest } from './authMiddleware.ts';
import { getSupabaseAdmin } from './supabaseAdmin.ts';
import { REMOTE_COMMAND_TTL_SECONDS } from '../services/commandSecurity.ts';
import type { AppRole } from '../types/portal.ts';

// Ephemeral fallback avoids hardcoded secrets while keeping dev/preview server restarts functional.
const SERVER_COMMAND_HMAC_KEY =
  process.env.COMMAND_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

const ACCESS_READ_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'property_manager',
  'caretaker',
  'security_officer',
  'maintenance_technician',
];

const PERMISSION_WRITE_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'property_manager',
  'security_officer',
];

const COMMAND_AUTH_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'security_officer',
];

const INCIDENT_WRITE_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'security_officer',
  'maintenance_technician',
];

const EMERGENCY_REQUEST_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'security_officer',
  'caretaker',
  'maintenance_technician',
];

const EMERGENCY_APPROVE_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'security_officer',
];

function signCommandEnvelope(payload: {
  commandId: string;
  organisationId: string;
  deviceCode: string;
  deviceSerial: string;
  deviceKeyId: string;
  action: string;
  nonce: string;
  issuedAt: string;
  expiresAt: string;
}): string {
  const canonical = [
    payload.commandId,
    payload.organisationId,
    payload.deviceCode,
    payload.deviceSerial,
    payload.deviceKeyId,
    payload.action,
    payload.nonce,
    payload.issuedAt,
    payload.expiresAt,
  ].join('|');
  return crypto.createHmac('sha256', SERVER_COMMAND_HMAC_KEY).update(canonical).digest('hex');
}

const createPermissionSchema = z.object({
  organisationId: z.string().uuid(),
  subjectType: z.enum(['tenant', 'staff', 'visitor']),
  subjectRef: z.string().min(1).max(80),
  subjectName: z.string().min(2).max(120),
  subjectRole: z.string().min(2).max(60),
  scopeType: z.enum(['unit', 'access_point', 'device', 'estate']),
  scopeId: z.string().min(1).max(80),
  scopeLabel: z.string().min(2).max(160),
  permissionLevel: z.enum(['entry', 'schedule_limited', 'supervisory', 'emergency_override']),
  scheduleSummary: z.string().max(160).default('24/7 Policy Scope'),
  reason: z.string().max(300).optional(),
  validUntil: z.string().nullable().optional(),
});

const updatePermissionStatusSchema = z.object({
  status: z.enum(['active', 'suspended', 'revoked', 'expired']),
  reason: z.string().max(300).optional(),
});

const createAssignmentSchema = z.object({
  organisationId: z.string().uuid(),
  userId: z.string().uuid().optional(),
  subjectType: z.enum(['tenant', 'staff', 'visitor']),
  subjectRef: z.string().min(1).max(80),
  subjectName: z.string().min(2).max(120),
  subjectRole: z.string().min(2).max(60),
  deviceCode: z.string().min(3).max(40),
  validUntil: z.string().nullable().optional(),
  reason: z.string().max(300).optional(),
});

const tenantAccessStatusSchema = z.object({
  organisationId: z.string().uuid(),
  accessStatus: z.enum(['active', 'suspended', 'revoked']),
  reason: z.string().min(2).max(300),
});

const createIncidentSchema = z.object({
  organisationId: z.string().uuid(),
  deviceCode: z.string().min(3).max(40),
  incidentType: z.enum([
    'tamper_alert',
    'failed_access_burst',
    'interlock_fault',
    'offline_device',
    'replay_attempt',
    'emergency_override',
  ]),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  title: z.string().min(3).max(160),
  summary: z.string().min(5).max(500),
});

const updateIncidentSchema = z.object({
  status: z.enum(['open', 'investigating', 'resolved']),
  resolutionNotes: z.string().max(400).optional(),
});

const createEmergencySchema = z.object({
  organisationId: z.string().uuid(),
  deviceCode: z.string().min(3).max(40),
  incidentReference: z.string().max(80).optional(),
  justification: z.string().min(5).max(400),
});

const updateEmergencySchema = z.object({
  action: z.enum(['authorise', 'deny', 'activate', 'revoke', 'expire']),
  durationMinutes: z.number().int().min(5).max(480).default(60),
});

const createCommandSchema = z.object({
  organisationId: z.string().uuid(),
  deviceCode: z.string().min(3).max(40),
  commandAction: z.enum(['unlock', 'lock', 'emergency_unlock', 'status_probe']),
  ttlSeconds: z.number().int().min(10).max(300).default(REMOTE_COMMAND_TTL_SECONDS),
});

const advanceCommandSchema = z.object({
  targetState: z.enum(['sent', 'acknowledged', 'physically_confirmed', 'failed', 'expired']),
  failureReason: z.string().max(300).optional(),
});

export function createAccessSecurityRouter() {
  const router = express.Router();
  router.use(requireSupabaseAuth);

  // Scoped Stage 6 Access & Security Workspace
  router.get('/workspace', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const requestedOrgId =
      typeof req.query.organisationId === 'string' && req.query.organisationId
        ? req.query.organisationId
        : undefined;

    if (!caller.isSuperAdmin) {
      const targetOrgId = requestedOrgId ?? caller.memberships[0]?.organisationId ?? '';
      if (!targetOrgId) {
        return res.status(403).json({ error: 'No active organisation membership.' });
      }
      const check = assertOrgPermission(caller, targetOrgId, ACCESS_READ_ROLES);
      if (!check.ok) return res.status(check.status).json({ error: check.error });
    }

    const admin = getSupabaseAdmin()!;
    const filterOrgId = caller.isSuperAdmin
      ? requestedOrgId
      : requestedOrgId ?? caller.memberships[0]?.organisationId;

    const scopeQuery = <T extends { eq: (col: string, val: string) => T }>(q: T): T =>
      filterOrgId ? q.eq('organisation_id', filterOrgId) : q;

    const [
      permRes,
      assignRes,
      histRes,
      evtRes,
      incRes,
      emgRes,
      cmdRes,
      auditRes,
    ] = await Promise.all([
      scopeQuery(
        admin.from('access_permissions').select('*').order('created_at', { ascending: false })
      ),
      scopeQuery(
        admin.from('user_device_assignments').select('*').order('created_at', { ascending: false })
      ),
      scopeQuery(
        admin
          .from('permission_change_history')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100)
      ),
      scopeQuery(
        admin.from('access_events').select('*').order('occurred_at', { ascending: false }).limit(120)
      ),
      scopeQuery(
        admin.from('security_incidents').select('*').order('created_at', { ascending: false }).limit(80)
      ),
      scopeQuery(
        admin
          .from('emergency_access_requests')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(60)
      ),
      scopeQuery(
        admin
          .from('remote_access_commands')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(60)
      ),
      scopeQuery(
        admin.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(80)
      ),
    ]);

    return res.json({
      permissions: permRes.data ?? [],
      deviceAssignments: assignRes.data ?? [],
      permissionHistory: histRes.data ?? [],
      accessEvents: evtRes.data ?? [],
      incidents: incRes.data ?? [],
      emergencyRequests: emgRes.data ?? [],
      remoteCommands: cmdRes.data ?? [],
      auditLogs: auditRes.data ?? [],
    });
  });

  // Create Access Permission Rule + Log Change History + Audit Trail
  router.post('/permissions', async (req: AuthedRequest, res) => {
    const parsed = createPermissionSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid permission payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, PERMISSION_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('access_permissions')
      .insert({
        organisation_id: parsed.data.organisationId,
        subject_type: parsed.data.subjectType,
        subject_ref: parsed.data.subjectRef,
        subject_name: parsed.data.subjectName,
        subject_role: parsed.data.subjectRole,
        scope_type: parsed.data.scopeType,
        scope_id: parsed.data.scopeId,
        scope_label: parsed.data.scopeLabel,
        permission_level: parsed.data.permissionLevel,
        schedule_summary: parsed.data.scheduleSummary,
        status: 'active',
        granted_by: req.caller!.email,
        reason: parsed.data.reason ?? null,
        valid_until: parsed.data.validUntil || null,
      })
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Could not create access permission.' });

    await admin.from('permission_change_history').insert({
      organisation_id: parsed.data.organisationId,
      target_type:
        parsed.data.subjectType === 'staff'
          ? 'staff_permission'
          : parsed.data.subjectType === 'visitor'
          ? 'visitor_permission'
          : 'access_permission',
      target_id: String(data.id),
      subject_name: parsed.data.subjectName,
      actor_user_id: req.caller!.userId,
      actor_email: req.caller!.email,
      actor_role: check.actorRole,
      action: 'permission.granted',
      previous_state: { status: 'none' },
      new_state: {
        status: 'active',
        level: parsed.data.permissionLevel,
        scope: parsed.data.scopeLabel,
      },
      reason: parsed.data.reason ?? null,
    });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'access_permission.granted',
      targetType: 'access_permission',
      targetId: String(data.id),
      metadata: {
        subjectName: parsed.data.subjectName,
        subjectType: parsed.data.subjectType,
        level: parsed.data.permissionLevel,
      },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  // Update Access Permission Status
  router.patch('/permissions/:id', async (req: AuthedRequest, res) => {
    const parsed = updatePermissionStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid status update payload.' });

    const admin = getSupabaseAdmin()!;
    const { data: existing } = await admin
      .from('access_permissions')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!existing) return res.status(404).json({ error: 'Permission rule not found.' });

    const orgId = String(existing.organisation_id);
    const check = assertOrgPermission(req.caller!, orgId, PERMISSION_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const { data, error } = await admin
      .from('access_permissions')
      .update({ status: parsed.data.status, reason: parsed.data.reason ?? existing.reason })
      .eq('id', existing.id)
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Failed to update permission.' });

    await admin.from('permission_change_history').insert({
      organisation_id: orgId,
      target_type:
        existing.subject_type === 'staff'
          ? 'staff_permission'
          : existing.subject_type === 'visitor'
          ? 'visitor_permission'
          : 'access_permission',
      target_id: String(existing.id),
      subject_name: String(existing.subject_name),
      actor_user_id: req.caller!.userId,
      actor_email: req.caller!.email,
      actor_role: check.actorRole,
      action: `permission.${parsed.data.status}`,
      previous_state: { status: existing.status },
      new_state: { status: parsed.data.status },
      reason: parsed.data.reason ?? null,
    });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: orgId,
      action: `access_permission.${parsed.data.status}`,
      targetType: 'access_permission',
      targetId: String(existing.id),
      metadata: { subjectName: existing.subject_name },
      ipAddress: req.ip,
    });

    return res.json(data);
  });

  // Assign User/Subject to Device
  router.post('/device-assignments', async (req: AuthedRequest, res) => {
    const parsed = createAssignmentSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid user-device assignment.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, PERMISSION_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data: device } = await admin
      .from('smartlock_devices')
      .select('id, device_code, access_point_id, access_points(name)')
      .eq('device_code', parsed.data.deviceCode.toUpperCase())
      .eq('organisation_id', parsed.data.organisationId)
      .maybeSingle();

    if (!device) {
      return res.status(403).json({
        error: 'Organisation isolation violation: target device does not belong to this organisation.',
      });
    }

    const apRel = device.access_points as unknown as { name?: string } | { name?: string }[] | null;
    const apName = (Array.isArray(apRel) ? apRel[0]?.name : apRel?.name) ?? 'Assigned Device';

    const { data, error } = await admin
      .from('user_device_assignments')
      .insert({
        organisation_id: parsed.data.organisationId,
        user_id: parsed.data.userId ?? null,
        subject_type: parsed.data.subjectType,
        subject_ref: parsed.data.subjectRef,
        subject_name: parsed.data.subjectName,
        subject_role: parsed.data.subjectRole,
        device_id: device.id,
        device_code: device.device_code,
        access_point_id: device.access_point_id,
        access_point_name: apName,
        status: 'active',
        assigned_by: req.caller!.email,
        valid_until: parsed.data.validUntil || null,
      })
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Failed to assign user to device.' });

    await admin.from('permission_change_history').insert({
      organisation_id: parsed.data.organisationId,
      target_type: 'device_assignment',
      target_id: String(data.id),
      subject_name: parsed.data.subjectName,
      actor_user_id: req.caller!.userId,
      actor_email: req.caller!.email,
      actor_role: check.actorRole,
      action: 'device_assignment.created',
      previous_state: { deviceCode: null },
      new_state: { deviceCode: device.device_code, status: 'active' },
      reason: parsed.data.reason ?? null,
    });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'user_device.assigned',
      targetType: 'user_device_assignment',
      targetId: String(data.id),
      metadata: { deviceCode: device.device_code, subjectName: parsed.data.subjectName },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  // Update Tenant Access Status with Permission History & Audit Trail
  router.patch('/tenants/:id/status', async (req: AuthedRequest, res) => {
    const parsed = tenantAccessStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid tenant status payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, PERMISSION_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data: existing } = await admin
      .from('tenant_profiles')
      .select('*')
      .eq('id', req.params.id)
      .eq('organisation_id', parsed.data.organisationId)
      .maybeSingle();

    if (!existing) return res.status(404).json({ error: 'Tenant profile not found in organisation.' });

    const { data, error } = await admin
      .from('tenant_profiles')
      .update({ access_status: parsed.data.accessStatus })
      .eq('id', existing.id)
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Could not update tenant status.' });

    await admin.from('permission_change_history').insert({
      organisation_id: parsed.data.organisationId,
      target_type: 'tenant_access_status',
      target_id: String(existing.id),
      subject_name: String(existing.full_name),
      actor_user_id: req.caller!.userId,
      actor_email: req.caller!.email,
      actor_role: check.actorRole,
      action: `tenant_access.${parsed.data.accessStatus}`,
      previous_state: { accessStatus: existing.access_status },
      new_state: { accessStatus: parsed.data.accessStatus },
      reason: parsed.data.reason,
    });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: `tenant_access.${parsed.data.accessStatus}`,
      targetType: 'tenant_profile',
      targetId: String(existing.id),
      metadata: { reason: parsed.data.reason },
      ipAddress: req.ip,
    });

    return res.json(data);
  });

  // Security Incidents Create & Triage
  router.post('/incidents', async (req: AuthedRequest, res) => {
    const parsed = createIncidentSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid security incident payload.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, INCIDENT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('security_incidents')
      .insert({
        organisation_id: parsed.data.organisationId,
        device_code: parsed.data.deviceCode.toUpperCase(),
        incident_type: parsed.data.incidentType,
        severity: parsed.data.severity,
        title: parsed.data.title,
        summary: parsed.data.summary,
        status: 'open',
        is_simulated: true,
      })
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Failed to create incident record.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'security_incident.created',
      targetType: 'security_incident',
      targetId: String(data.id),
      metadata: { severity: parsed.data.severity, deviceCode: parsed.data.deviceCode },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  router.patch('/incidents/:id', async (req: AuthedRequest, res) => {
    const parsed = updateIncidentSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid incident update.' });

    const admin = getSupabaseAdmin()!;
    const { data: existing } = await admin
      .from('security_incidents')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existing) return res.status(404).json({ error: 'Incident not found.' });

    const orgId = String(existing.organisation_id);
    const check = assertOrgPermission(req.caller!, orgId, INCIDENT_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const { data, error } = await admin
      .from('security_incidents')
      .update({
        status: parsed.data.status,
        resolution_notes: parsed.data.resolutionNotes ?? existing.resolution_notes,
      })
      .eq('id', existing.id)
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Unable to update incident.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: orgId,
      action: `security_incident.${parsed.data.status}`,
      targetType: 'security_incident',
      targetId: String(existing.id),
      ipAddress: req.ip,
    });

    return res.json(data);
  });

  // Emergency Access Requests & Authorisation
  router.post('/emergency-requests', async (req: AuthedRequest, res) => {
    const parsed = createEmergencySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid emergency access request.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, EMERGENCY_REQUEST_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data: device } = await admin
      .from('smartlock_devices')
      .select('id, device_code, estate_id, access_point_id, access_points(name)')
      .eq('device_code', parsed.data.deviceCode.toUpperCase())
      .eq('organisation_id', parsed.data.organisationId)
      .maybeSingle();

    if (!device) {
      return res.status(403).json({ error: 'Target device does not belong to this organisation.' });
    }

    const apRel = device.access_points as unknown as { name?: string } | { name?: string }[] | null;
    const apName = (Array.isArray(apRel) ? apRel[0]?.name : apRel?.name) ?? 'Emergency Target';

    const { data, error } = await admin
      .from('emergency_access_requests')
      .insert({
        organisation_id: parsed.data.organisationId,
        estate_id: device.estate_id,
        access_point_id: device.access_point_id,
        access_point_name: apName,
        device_id: device.id,
        device_code: device.device_code,
        requested_by_user_id: req.caller!.userId,
        requested_by_name: req.caller!.fullName,
        requested_by_role: check.actorRole,
        incident_reference: parsed.data.incidentReference ?? null,
        justification: parsed.data.justification,
        status: 'requested',
        is_simulated: true,
      })
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Failed to submit emergency request.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'emergency_access.requested',
      targetType: 'emergency_access_request',
      targetId: String(data.id),
      metadata: { deviceCode: device.device_code, justification: parsed.data.justification },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  router.patch('/emergency-requests/:id', async (req: AuthedRequest, res) => {
    const parsed = updateEmergencySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid emergency decision.' });

    const admin = getSupabaseAdmin()!;
    const { data: existing } = await admin
      .from('emergency_access_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existing) return res.status(404).json({ error: 'Emergency access request not found.' });

    const orgId = String(existing.organisation_id);
    const check = assertOrgPermission(req.caller!, orgId, EMERGENCY_APPROVE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const statusMap = {
      authorise: 'authorised',
      deny: 'denied',
      activate: 'active',
      revoke: 'revoked',
      expire: 'expired',
    } as const;

    const nextStatus = statusMap[parsed.data.action];
    const now = new Date();
    const expiresAt =
      nextStatus === 'authorised' || nextStatus === 'active'
        ? new Date(now.getTime() + parsed.data.durationMinutes * 60_000).toISOString()
        : existing.expires_at;

    const { data, error } = await admin
      .from('emergency_access_requests')
      .update({
        status: nextStatus,
        authorised_by_name:
          parsed.data.action === 'authorise' || parsed.data.action === 'activate'
            ? req.caller!.fullName
            : existing.authorised_by_name,
        authorised_at:
          parsed.data.action === 'authorise' ? now.toISOString() : existing.authorised_at,
        expires_at: expiresAt,
      })
      .eq('id', existing.id)
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Failed to update emergency request.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: orgId,
      action: `emergency_access.${nextStatus}`,
      targetType: 'emergency_access_request',
      targetId: String(existing.id),
      metadata: { deviceCode: existing.device_code },
      ipAddress: req.ip,
    });

    return res.json(data);
  });

  // ==========================================================================
  // SECURE REMOTE ACCESS COMMAND WORKFLOW (SIGNED, EXPIRING, NONCE-PROTECTED)
  // NEVER EXPOSES AN UNAUTHENTICATED UNLOCK ENDPOINT.
  // ==========================================================================

  router.post('/commands', async (req: AuthedRequest, res) => {
    const parsed = createCommandSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid remote command request.' });

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, COMMAND_AUTH_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    const { data: device } = await admin
      .from('smartlock_devices')
      .select('id, device_code, serial_number, access_points(name)')
      .eq('device_code', parsed.data.deviceCode.toUpperCase())
      .eq('organisation_id', parsed.data.organisationId)
      .maybeSingle();

    if (!device) {
      return res.status(403).json({
        error: 'Organisation isolation violation: device does not belong to this organisation.',
      });
    }

    const commandId = crypto.randomUUID();
    const issuedAt = new Date();
    const expiresAt = new Date(issuedAt.getTime() + parsed.data.ttlSeconds * 1000);
    const nonce = `nce-${crypto.randomBytes(8).toString('hex')}`;
    const cleanSerial = String(device.serial_number).replace(/[^A-Z0-9]/gi, '').slice(-8);
    const deviceKeyId = `DEV-KEY-${device.device_code}-${cleanSerial}`;
    const apRel = device.access_points as unknown as { name?: string } | { name?: string }[] | null;
    const apName = (Array.isArray(apRel) ? apRel[0]?.name : apRel?.name) ?? 'Simulated Access Point';

    const signature = signCommandEnvelope({
      commandId,
      organisationId: parsed.data.organisationId,
      deviceCode: String(device.device_code),
      deviceSerial: String(device.serial_number),
      deviceKeyId,
      action: parsed.data.commandAction,
      nonce,
      issuedAt: issuedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    });

    const { data, error } = await admin
      .from('remote_access_commands')
      .insert({
        id: commandId,
        organisation_id: parsed.data.organisationId,
        device_id: device.id,
        device_code: device.device_code,
        device_serial: device.serial_number,
        device_key_id: deviceKeyId,
        access_point_name: apName,
        actor_user_id: req.caller!.userId,
        actor_name: req.caller!.fullName,
        actor_role: check.actorRole,
        command_action: parsed.data.commandAction,
        lifecycle_state: 'authorised',
        nonce,
        signature_algorithm: 'HMAC-SHA256 / Ed25519-Envelope-v1',
        command_signature: signature,
        issued_at: issuedAt.toISOString(),
        expires_at: expiresAt.toISOString(),
        is_simulated: true,
      })
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Unable to authorise command.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'remote_command.authorised',
      targetType: 'remote_access_command',
      targetId: commandId,
      metadata: { deviceCode: device.device_code, nonce, action: parsed.data.commandAction },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  router.post('/commands/:id/advance', async (req: AuthedRequest, res) => {
    const parsed = advanceCommandSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid command transition.' });

    const admin = getSupabaseAdmin()!;
    const { data: cmd } = await admin
      .from('remote_access_commands')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!cmd) return res.status(404).json({ error: 'Command not found.' });

    const orgId = String(cmd.organisation_id);
    const check = assertOrgPermission(req.caller!, orgId, COMMAND_AUTH_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const target = parsed.data.targetState;
    const now = new Date();
    const expired = now.getTime() > new Date(String(cmd.expires_at)).getTime();

    if (target === 'physically_confirmed') {
      if (expired) {
        await admin
          .from('remote_access_commands')
          .update({ lifecycle_state: 'expired', failure_reason: 'Command TTL expired before physical verification.' })
          .eq('id', cmd.id);
        return res.status(409).json({ error: 'Command expired prior to physical confirmation.' });
      }
      if (cmd.lifecycle_state !== 'acknowledged') {
        return res.status(400).json({
          error: 'Command must be Sent and Acknowledged before physical state confirmation.',
        });
      }
    }

    if (target === 'acknowledged') {
      const { data: usedNonce } = await admin
        .from('consumed_command_nonces')
        .select('nonce')
        .eq('nonce', cmd.nonce)
        .maybeSingle();
      if (usedNonce) {
        await admin
          .from('remote_access_commands')
          .update({ lifecycle_state: 'failed', failure_reason: 'Replay attempt rejected: nonce already consumed.' })
          .eq('id', cmd.id);
        return res.status(409).json({ error: 'Replay protection rejected duplicate nonce.' });
      }
      await admin.from('consumed_command_nonces').insert({
        nonce: cmd.nonce,
        organisation_id: orgId,
        device_code: cmd.device_code,
        command_id: cmd.id,
        expires_at: cmd.expires_at,
      });
    }

    const patch: Record<string, unknown> = { lifecycle_state: target };
    if (target === 'acknowledged') patch.acknowledged_at = now.toISOString();
    if (target === 'physically_confirmed') patch.physically_confirmed_at = now.toISOString();
    if (target === 'failed' || target === 'expired') {
      patch.failure_reason =
        parsed.data.failureReason ??
        (target === 'expired'
          ? 'Short-lived command TTL expired prior to completion.'
          : 'Simulated transport or safety interlock failure.');
    }

    const { data, error } = await admin
      .from('remote_access_commands')
      .update(patch)
      .eq('id', cmd.id)
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Failed to advance command.' });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: orgId,
      action: `remote_command.${target}`,
      targetType: 'remote_access_command',
      targetId: String(cmd.id),
      metadata: { deviceCode: cmd.device_code, nonce: cmd.nonce },
      ipAddress: req.ip,
    });

    return res.json(data);
  });

  return router;
}
