import {
  DEMO_ACCESS_PERMISSIONS,
  DEMO_AUDIT_LOGS,
  DEMO_EMERGENCY_REQUESTS,
  DEMO_ORGANISATIONS,
  DEMO_PERMISSION_CHANGES,
  DEMO_REMOTE_COMMANDS,
  DEMO_SECURITY_INCIDENT_RECORDS,
  DEMO_UNIFIED_ACCESS_EVENTS,
  DEMO_USER_DEVICE_ASSIGNMENTS,
} from '../data/demoData';
import type {
  AccessEventCategory,
  AccessEventOutcome,
  AccessPermissionLevel,
  AccessPermissionRule,
  AccessPermissionScope,
  AccessSecurityWorkspaceData,
  AccessSubjectType,
  AuditLogEntry,
  EmergencyAccessRequestRecord,
  IncidentType,
  PermissionChangeRecord,
  PermissionRecordStatus,
  RemoteAccessCommandRecord,
  RemoteCommandLifecycleState,
  SecurityIncidentRecord,
  SmartLockDevice,
  TenantAccessStatus,
  UnifiedAccessEvent,
  UserDeviceAssignment,
} from '../types/portal';
import {
  buildSimulatedCommandSignature,
  deriveDeviceKeyId,
  generateCommandNonce,
  isCommandExpired,
  REMOTE_COMMAND_TTL_SECONDS,
  verifyEnvelopeBeforeDispatch,
} from './commandSecurity';
import { demoDeviceStore } from './deviceService';
import { demoPropertyStore } from './propertyService';
import type { ServiceAuthContext } from './propertyService';
import { demoTenantStore } from './tenantService';

export interface CreatePermissionRuleInput {
  organisationId: string;
  subjectType: AccessSubjectType;
  subjectRef: string;
  subjectName: string;
  subjectRole: string;
  scopeType: AccessPermissionScope;
  scopeId: string;
  scopeLabel: string;
  permissionLevel: AccessPermissionLevel;
  scheduleSummary: string;
  reason?: string;
  validUntil?: string | null;
}

export interface CreateUserDeviceAssignmentInput {
  organisationId: string;
  subjectType: AccessSubjectType;
  subjectRef: string;
  subjectName: string;
  subjectRole: string;
  deviceId: string;
  validUntil?: string | null;
  reason?: string;
}

export interface CreateEmergencyRequestInput {
  organisationId: string;
  deviceId: string;
  incidentReference?: string;
  justification: string;
  requestedByName: string;
  requestedByRole: string;
}

export interface CreateSecurityIncidentInput {
  organisationId: string;
  deviceId: string;
  incidentType: IncidentType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  summary: string;
}

export interface SimulateAccessEventInput {
  organisationId: string;
  deviceId: string;
  actorName: string;
  actorType: UnifiedAccessEvent['actorType'];
  eventCategory: AccessEventCategory;
  outcome: AccessEventOutcome;
  method: string;
  failureReason?: string;
}

export interface InitiateRemoteCommandInput {
  organisationId: string;
  deviceId: string;
  commandAction: RemoteAccessCommandRecord['commandAction'];
  actorName: string;
  actorEmail: string;
  actorRole: string;
  ttlSeconds?: number;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function nowReadable(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export class DemoAccessSecurityStore {
  private permissions: AccessPermissionRule[];
  private deviceAssignments: UserDeviceAssignment[];
  private permissionHistory: PermissionChangeRecord[];
  private accessEvents: UnifiedAccessEvent[];
  private incidents: SecurityIncidentRecord[];
  private emergencyRequests: EmergencyAccessRequestRecord[];
  private remoteCommands: RemoteAccessCommandRecord[];
  private auditLogs: AuditLogEntry[];
  private consumedNonces: Set<string>;

  constructor() {
    this.permissions = DEMO_ACCESS_PERMISSIONS.map((p) => ({ ...p }));
    this.deviceAssignments = DEMO_USER_DEVICE_ASSIGNMENTS.map((a) => ({ ...a }));
    this.permissionHistory = DEMO_PERMISSION_CHANGES.map((h) => ({ ...h }));
    this.accessEvents = DEMO_UNIFIED_ACCESS_EVENTS.map((e) => ({ ...e }));
    this.incidents = DEMO_SECURITY_INCIDENT_RECORDS.map((i) => ({ ...i }));
    this.emergencyRequests = DEMO_EMERGENCY_REQUESTS.map((r) => ({ ...r }));
    this.remoteCommands = DEMO_REMOTE_COMMANDS.map((c) => ({ ...c }));
    this.auditLogs = DEMO_AUDIT_LOGS.map((a) => ({ ...a }));
    this.consumedNonces = new Set(
      this.remoteCommands
        .filter((c) => c.lifecycleState === 'acknowledged' || c.lifecycleState === 'physically_confirmed')
        .map((c) => c.nonce)
    );
  }

  private appendAudit(params: {
    actorEmail: string;
    actorRole: string;
    organisationId: string;
    action: string;
    targetType: string;
    targetId: string | null;
    metadata?: Record<string, unknown>;
  }) {
    this.auditLogs.unshift({
      id: makeId('aud'),
      actorUserId: null,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      organisationId: params.organisationId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      metadata: params.metadata ?? {},
      createdAt: new Date().toISOString(),
    });
  }

  private resolveOrgDevice(organisationId: string, deviceId: string, isSuperAdmin = false): SmartLockDevice {
    const allDevices = demoDeviceStore.getWorkspace(undefined, true).devices;
    const device = allDevices.find((d) => d.id === deviceId);
    if (!device) {
      throw new Error(`Device "${deviceId}" not found.`);
    }
    if (!isSuperAdmin && device.organisationId !== organisationId) {
      throw new Error(
        'Organisation isolation violation: target device belongs to another organisation.'
      );
    }
    return device;
  }

  getWorkspace(organisationId?: string, isSuperAdmin = false): AccessSecurityWorkspaceData {
    const scopeMatch = (orgId: string) =>
      (isSuperAdmin && !organisationId) || orgId === organisationId;

    const deviceWorkspace = demoDeviceStore.getWorkspace(organisationId, isSuperAdmin);
    const propOrgId = organisationId ?? DEMO_ORGANISATIONS[0].id;
    const propWorkspace = demoPropertyStore.getWorkspace(propOrgId);
    const visitorData = organisationId
      ? demoTenantStore.getOrganisationVisitorsAndEvents(organisationId)
      : {
          invitations: DEMO_ORGANISATIONS.flatMap(
            (o) => demoTenantStore.getOrganisationVisitorsAndEvents(o.id).invitations
          ),
          events: [],
        };

    const tenants =
      isSuperAdmin && !organisationId
        ? DEMO_ORGANISATIONS.flatMap((o) => demoPropertyStore.getWorkspace(o.id).tenants)
        : propWorkspace.tenants;

    const staffMembers =
      isSuperAdmin && !organisationId
        ? DEMO_ORGANISATIONS.flatMap((o) => demoPropertyStore.getWorkspace(o.id).staffMembers)
        : propWorkspace.staffMembers;

    return {
      permissions: this.permissions.filter((p) => scopeMatch(p.organisationId)),
      deviceAssignments: this.deviceAssignments.filter((a) => scopeMatch(a.organisationId)),
      permissionHistory: this.permissionHistory.filter((h) => scopeMatch(h.organisationId)),
      accessEvents: this.accessEvents.filter((e) => scopeMatch(e.organisationId)),
      incidents: this.incidents.filter((i) => scopeMatch(i.organisationId)),
      emergencyRequests: this.emergencyRequests.filter((r) => scopeMatch(r.organisationId)),
      remoteCommands: this.remoteCommands.filter((c) => scopeMatch(c.organisationId)),
      auditLogs: this.auditLogs.filter((l) => !l.organisationId || scopeMatch(l.organisationId)),
      devices: deviceWorkspace.devices,
      tenants,
      staffMembers,
      visitorInvitations: visitorData.invitations,
      accessPoints: deviceWorkspace.accessPoints,
      organisations: deviceWorkspace.organisations,
    };
  }

  createPermission(
    input: CreatePermissionRuleInput,
    actor: { email: string; role: string }
  ): AccessPermissionRule {
    if (input.subjectName.trim().length < 2) {
      throw new Error('Subject name is required.');
    }
    const rule: AccessPermissionRule = {
      id: makeId('perm'),
      organisationId: input.organisationId,
      subjectType: input.subjectType,
      subjectRef: input.subjectRef,
      subjectName: input.subjectName.trim(),
      subjectRole: input.subjectRole,
      scopeType: input.scopeType,
      scopeId: input.scopeId,
      scopeLabel: input.scopeLabel,
      permissionLevel: input.permissionLevel,
      scheduleSummary: input.scheduleSummary.trim() || '24/7 Policy Scope',
      status: 'active',
      grantedBy: actor.email,
      reason: input.reason?.trim() || undefined,
      validUntil: input.validUntil || null,
      createdAt: nowReadable(),
    };
    this.permissions.unshift(rule);

    this.permissionHistory.unshift({
      id: makeId('pchg'),
      organisationId: input.organisationId,
      targetType:
        input.subjectType === 'staff'
          ? 'staff_permission'
          : input.subjectType === 'visitor'
          ? 'visitor_permission'
          : 'access_permission',
      targetId: rule.id,
      subjectName: rule.subjectName,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'permission.granted',
      previousState: { status: 'none' },
      newState: {
        status: 'active',
        level: rule.permissionLevel,
        scope: rule.scopeLabel,
      },
      reason: rule.reason,
      createdAt: nowReadable(),
    });

    this.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: input.organisationId,
      action: 'access_permission.granted',
      targetType: 'access_permission',
      targetId: rule.id,
      metadata: { subjectName: rule.subjectName, level: rule.permissionLevel },
    });

    return rule;
  }

  updatePermissionStatus(
    permissionId: string,
    nextStatus: PermissionRecordStatus,
    actor: { email: string; role: string },
    scopedOrgId?: string,
    isSuperAdmin = false,
    reason?: string
  ): AccessPermissionRule {
    const idx = this.permissions.findIndex((p) => p.id === permissionId);
    if (idx === -1) throw new Error('Permission rule not found.');
    const existing = this.permissions[idx];
    if (!isSuperAdmin && scopedOrgId && existing.organisationId !== scopedOrgId) {
      throw new Error('Organisation isolation violation: cannot modify external permissions.');
    }
    const updated: AccessPermissionRule = {
      ...existing,
      status: nextStatus,
      reason: reason?.trim() || existing.reason,
    };
    this.permissions[idx] = updated;

    this.permissionHistory.unshift({
      id: makeId('pchg'),
      organisationId: existing.organisationId,
      targetType:
        existing.subjectType === 'staff'
          ? 'staff_permission'
          : existing.subjectType === 'visitor'
          ? 'visitor_permission'
          : 'access_permission',
      targetId: existing.id,
      subjectName: existing.subjectName,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `permission.${nextStatus}`,
      previousState: { status: existing.status },
      newState: { status: nextStatus },
      reason: reason?.trim() || undefined,
      createdAt: nowReadable(),
    });

    this.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: existing.organisationId,
      action: `access_permission.${nextStatus}`,
      targetType: 'access_permission',
      targetId: existing.id,
      metadata: { subjectName: existing.subjectName },
    });

    return updated;
  }

  assignUserToDevice(
    input: CreateUserDeviceAssignmentInput,
    actor: { email: string; role: string },
    isSuperAdmin = false
  ): UserDeviceAssignment {
    const device = this.resolveOrgDevice(input.organisationId, input.deviceId, isSuperAdmin);

    const assignment: UserDeviceAssignment = {
      id: makeId('uda'),
      organisationId: device.organisationId,
      subjectType: input.subjectType,
      subjectRef: input.subjectRef,
      subjectName: input.subjectName.trim(),
      subjectRole: input.subjectRole,
      deviceId: device.id,
      accessPointId: device.accessPointId,
      accessPointName: device.accessPointName,
      status: 'active',
      assignedBy: actor.email,
      validUntil: input.validUntil || null,
      createdAt: nowReadable(),
    };
    this.deviceAssignments.unshift(assignment);

    this.permissionHistory.unshift({
      id: makeId('pchg'),
      organisationId: device.organisationId,
      targetType: 'device_assignment',
      targetId: assignment.id,
      subjectName: assignment.subjectName,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'device_assignment.created',
      previousState: { deviceId: null },
      newState: { deviceId: device.id, status: 'active' },
      reason: input.reason?.trim() || undefined,
      createdAt: nowReadable(),
    });

    this.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: device.organisationId,
      action: 'user_device.assigned',
      targetType: 'user_device_assignment',
      targetId: assignment.id,
      metadata: { deviceId: device.id, subjectName: assignment.subjectName },
    });

    return assignment;
  }

  updateDeviceAssignmentStatus(
    assignmentId: string,
    status: UserDeviceAssignment['status'],
    actor: { email: string; role: string },
    scopedOrgId?: string,
    isSuperAdmin = false
  ): UserDeviceAssignment {
    const idx = this.deviceAssignments.findIndex((a) => a.id === assignmentId);
    if (idx === -1) throw new Error('User-device assignment not found.');
    const existing = this.deviceAssignments[idx];
    if (!isSuperAdmin && scopedOrgId && existing.organisationId !== scopedOrgId) {
      throw new Error('Organisation isolation violation: access denied.');
    }

    const updated = { ...existing, status };
    this.deviceAssignments[idx] = updated;

    this.permissionHistory.unshift({
      id: makeId('pchg'),
      organisationId: existing.organisationId,
      targetType: 'device_assignment',
      targetId: existing.id,
      subjectName: existing.subjectName,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `device_assignment.${status}`,
      previousState: { status: existing.status },
      newState: { status },
      createdAt: nowReadable(),
    });

    this.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: existing.organisationId,
      action: `user_device.${status}`,
      targetType: 'user_device_assignment',
      targetId: existing.id,
      metadata: { deviceId: existing.deviceId, subjectName: existing.subjectName },
    });

    return updated;
  }

  updateTenantAccessStatus(
    organisationId: string,
    tenantId: string,
    nextStatus: TenantAccessStatus,
    reason: string,
    actor: { email: string; role: string }
  ): void {
    const propWs = demoPropertyStore.getWorkspace(organisationId);
    const tenant = propWs.tenants.find((t) => t.id === tenantId);
    if (!tenant) {
      throw new Error('Tenant profile not found in this organisation.');
    }
    const prevStatus = tenant.accessStatus;
    demoPropertyStore.updateTenant({
      organisationId,
      id: tenantId,
      accessStatus: nextStatus,
    });

    this.deviceAssignments = this.deviceAssignments.map((a) =>
      a.organisationId === organisationId && a.subjectRef === tenantId
        ? { ...a, status: nextStatus }
        : a
    );

    this.permissionHistory.unshift({
      id: makeId('pchg'),
      organisationId,
      targetType: 'tenant_access_status',
      targetId: tenantId,
      subjectName: tenant.fullName,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `tenant_access.${nextStatus}`,
      previousState: { accessStatus: prevStatus },
      newState: { accessStatus: nextStatus },
      reason,
      createdAt: nowReadable(),
    });

    this.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId,
      action: `tenant_access.${nextStatus}`,
      targetType: 'tenant_profile',
      targetId: tenantId,
      metadata: { tenantName: tenant.fullName, reason },
    });
  }

  simulateAccessOrTamperEvent(
    input: SimulateAccessEventInput,
    actor: { email: string; role: string },
    isSuperAdmin = false
  ): { event: UnifiedAccessEvent; incident?: SecurityIncidentRecord } {
    const device = this.resolveOrgDevice(input.organisationId, input.deviceId, isSuperAdmin);

    const event: UnifiedAccessEvent = {
      id: makeId('uevt'),
      organisationId: device.organisationId,
      estateId: device.estateId,
      accessPointId: device.accessPointId,
      accessPointName: device.accessPointName,
      deviceId: device.id,
      actorName: input.actorName.trim() || 'Simulator',
      actorType: input.actorType,
      eventCategory: input.eventCategory,
      outcome: input.outcome,
      method: input.method.trim() || 'Simulated Verification',
      failureReason: input.failureReason?.trim() || undefined,
      isSimulated: true,
      simulationLabel: 'SIMULATED',
      occurredAt: nowReadable(),
    };
    this.accessEvents.unshift(event);

    let incident: SecurityIncidentRecord | undefined;
    if (input.eventCategory === 'tamper_alert' || input.outcome === 'tamper_detected') {
      incident = {
        id: `INC-${Date.now().toString().slice(-6)}`,
        organisationId: device.organisationId,
        estateName: device.estateName,
        deviceId: device.id,
        accessEventId: event.id,
        incidentType: 'tamper_alert',
        severity: 'critical',
        title: `Tamper Event Recorded on ${device.id}`,
        summary: `SIMULATED: ${event.failureReason || 'Enclosure tamper contact alert'} at ${device.accessPointName}.`,
        status: 'open',
        isSimulated: true,
        createdAt: nowReadable(),
      };
      this.incidents.unshift(incident);
    }

    this.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: device.organisationId,
      action: `access_event.${input.eventCategory}`,
      targetType: 'access_event',
      targetId: event.id,
      metadata: { deviceId: device.id, outcome: event.outcome },
    });

    return { event, incident };
  }

  createIncident(
    input: CreateSecurityIncidentInput,
    actor: { email: string; role: string },
    isSuperAdmin = false
  ): SecurityIncidentRecord {
    const device = this.resolveOrgDevice(input.organisationId, input.deviceId, isSuperAdmin);
    const inc: SecurityIncidentRecord = {
      id: `INC-${Date.now().toString().slice(-6)}`,
      organisationId: device.organisationId,
      estateName: device.estateName,
      deviceId: device.id,
      incidentType: input.incidentType,
      severity: input.severity,
      title: input.title.trim(),
      summary: input.summary.trim(),
      status: 'open',
      isSimulated: true,
      createdAt: nowReadable(),
    };
    this.incidents.unshift(inc);
    this.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: device.organisationId,
      action: 'security_incident.created',
      targetType: 'security_incident',
      targetId: inc.id,
      metadata: { severity: inc.severity, deviceId: device.id },
    });
    return inc;
  }

  updateIncident(
    incidentId: string,
    status: SecurityIncidentRecord['status'],
    actor: { email: string; role: string },
    resolutionNotes?: string,
    scopedOrgId?: string,
    isSuperAdmin = false
  ): SecurityIncidentRecord {
    const idx = this.incidents.findIndex((i) => i.id === incidentId);
    if (idx === -1) throw new Error('Security incident not found.');
    const existing = this.incidents[idx];
    if (!isSuperAdmin && scopedOrgId && existing.organisationId !== scopedOrgId) {
      throw new Error('Organisation isolation violation: access denied.');
    }
    const updated: SecurityIncidentRecord = {
      ...existing,
      status,
      resolutionNotes: resolutionNotes?.trim() || existing.resolutionNotes,
    };
    this.incidents[idx] = updated;
    this.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: existing.organisationId,
      action: `security_incident.${status}`,
      targetType: 'security_incident',
      targetId: existing.id,
    });
    return updated;
  }

  createEmergencyRequest(
    input: CreateEmergencyRequestInput,
    actorEmail: string,
    isSuperAdmin = false
  ): EmergencyAccessRequestRecord {
    const device = this.resolveOrgDevice(input.organisationId, input.deviceId, isSuperAdmin);
    if (input.justification.trim().length < 5) {
      throw new Error('Provide an emergency justification of at least 5 characters.');
    }
    const rec: EmergencyAccessRequestRecord = {
      id: makeId('emg'),
      organisationId: device.organisationId,
      estateName: device.estateName,
      accessPointId: device.accessPointId,
      accessPointName: device.accessPointName,
      deviceId: device.id,
      requestedByName: input.requestedByName,
      requestedByRole: input.requestedByRole,
      incidentReference: input.incidentReference?.trim() || undefined,
      justification: input.justification.trim(),
      status: 'requested',
      isSimulated: true,
      createdAt: nowReadable(),
    };
    this.emergencyRequests.unshift(rec);
    this.appendAudit({
      actorEmail,
      actorRole: input.requestedByRole,
      organisationId: device.organisationId,
      action: 'emergency_access.requested',
      targetType: 'emergency_access_request',
      targetId: rec.id,
      metadata: { deviceId: device.id, justification: rec.justification },
    });
    return rec;
  }

  decideEmergencyRequest(
    requestId: string,
    action: 'authorise' | 'deny' | 'activate' | 'revoke' | 'expire',
    actor: { name: string; email: string; role: string },
    durationMinutes = 60,
    scopedOrgId?: string,
    isSuperAdmin = false
  ): EmergencyAccessRequestRecord {
    const idx = this.emergencyRequests.findIndex((r) => r.id === requestId);
    if (idx === -1) throw new Error('Emergency request not found.');
    const existing = this.emergencyRequests[idx];
    if (!isSuperAdmin && scopedOrgId && existing.organisationId !== scopedOrgId) {
      throw new Error('Organisation isolation violation: access denied.');
    }

    const map = {
      authorise: 'authorised',
      deny: 'denied',
      activate: 'active',
      revoke: 'revoked',
      expire: 'expired',
    } as const;
    const nextStatus = map[action];
    const now = new Date();
    const expiresAt =
      nextStatus === 'authorised' || nextStatus === 'active'
        ? new Date(now.getTime() + durationMinutes * 60_000).toISOString().slice(0, 19).replace('T', ' ')
        : existing.expiresAt;

    const updated: EmergencyAccessRequestRecord = {
      ...existing,
      status: nextStatus,
      authorisedByName:
        action === 'authorise' || action === 'activate' ? actor.name : existing.authorisedByName,
      authorisedAt: action === 'authorise' ? nowReadable() : existing.authorisedAt,
      expiresAt,
    };
    this.emergencyRequests[idx] = updated;

    this.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: existing.organisationId,
      action: `emergency_access.${nextStatus}`,
      targetType: 'emergency_access_request',
      targetId: existing.id,
      metadata: { deviceId: existing.deviceId },
    });
    return updated;
  }

  // ============================================================================
  // 7-PHASE SIGNED REMOTE ACCESS COMMAND WORKFLOW
  // Requested -> Authorised -> Sent -> Acknowledged -> Physically confirmed | Failed | Expired
  // ============================================================================

  requestRemoteCommand(
    input: InitiateRemoteCommandInput,
    isSuperAdmin = false
  ): RemoteAccessCommandRecord {
    const allowedRoles = ['super_admin', 'org_owner', 'estate_manager', 'security_officer'];
    if (!allowedRoles.includes(input.actorRole)) {
      throw new Error(
        `Permission denied: role "${input.actorRole}" is not authorised to initiate remote commands.`
      );
    }

    const device = this.resolveOrgDevice(input.organisationId, input.deviceId, isSuperAdmin);
    const id = makeId('cmd');
    const ttl = input.ttlSeconds ?? REMOTE_COMMAND_TTL_SECONDS;
    const issuedAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
    const nonce = generateCommandNonce();
    const deviceKeyId = deriveDeviceKeyId(device);
    const signature = buildSimulatedCommandSignature({
      commandId: id,
      deviceId: device.id,
      deviceSerial: device.serialNumber,
      deviceKeyId,
      action: input.commandAction,
      nonce,
      issuedAt,
      expiresAt,
    });

    const record: RemoteAccessCommandRecord = {
      id,
      organisationId: device.organisationId,
      deviceId: device.id,
      deviceSerial: device.serialNumber,
      deviceKeyId,
      accessPointName: device.accessPointName,
      actorName: input.actorName,
      actorRole: input.actorRole,
      commandAction: input.commandAction,
      lifecycleState: 'requested',
      nonce,
      signatureAlgorithm: 'HMAC-SHA256 / Ed25519-Envelope-v1 (Simulated)',
      commandSignature: signature,
      issuedAt,
      expiresAt,
      acknowledgedAt: null,
      physicallyConfirmedAt: null,
      failureReason: null,
      isSimulated: true,
      simulationLabel: 'SIMULATED',
    };
    this.remoteCommands.unshift(record);

    this.appendAudit({
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      organisationId: device.organisationId,
      action: 'remote_command.requested',
      targetType: 'remote_access_command',
      targetId: record.id,
      metadata: { deviceId: device.id, action: input.commandAction, nonce },
    });

    return record;
  }

  advanceRemoteCommand(
    commandId: string,
    targetState: Exclude<RemoteCommandLifecycleState, 'requested'>,
    actor: { email: string; role: string },
    scopedOrgId?: string,
    isSuperAdmin = false,
    options?: { forceExpire?: boolean; failureReason?: string }
  ): RemoteAccessCommandRecord {
    const idx = this.remoteCommands.findIndex((c) => c.id === commandId);
    if (idx === -1) throw new Error('Remote command not found.');
    const cmd = this.remoteCommands[idx];

    if (!isSuperAdmin && scopedOrgId && cmd.organisationId !== scopedOrgId) {
      throw new Error('Organisation isolation violation: access denied.');
    }

    const device = this.resolveOrgDevice(cmd.organisationId, cmd.deviceId, true);

    if (targetState === 'expired' || options?.forceExpire || isCommandExpired(cmd.expiresAt)) {
      const expiredCmd: RemoteAccessCommandRecord = {
        ...cmd,
        lifecycleState: 'expired',
        failureReason:
          options?.failureReason ||
          'Short-lived command TTL expired prior to physical confirmation.',
      };
      this.remoteCommands[idx] = expiredCmd;
      this.appendAudit({
        actorEmail: actor.email,
        actorRole: actor.role,
        organisationId: cmd.organisationId,
        action: 'remote_command.expired',
        targetType: 'remote_access_command',
        targetId: cmd.id,
        metadata: { deviceId: cmd.deviceId, nonce: cmd.nonce },
      });
      return expiredCmd;
    }

    if (targetState === 'authorised') {
      if (cmd.lifecycleState !== 'requested') {
        throw new Error('Only Requested commands can move to Authorised.');
      }
      const next: RemoteAccessCommandRecord = { ...cmd, lifecycleState: 'authorised' };
      this.remoteCommands[idx] = next;
      this.appendAudit({
        actorEmail: actor.email,
        actorRole: actor.role,
        organisationId: cmd.organisationId,
        action: 'remote_command.authorised',
        targetType: 'remote_access_command',
        targetId: cmd.id,
        metadata: { deviceKeyId: cmd.deviceKeyId, nonce: cmd.nonce },
      });
      return next;
    }

    if (targetState === 'sent') {
      if (cmd.lifecycleState !== 'authorised') {
        throw new Error('Command must be Authorised before it is Sent.');
      }
      const next: RemoteAccessCommandRecord = { ...cmd, lifecycleState: 'sent' };
      this.remoteCommands[idx] = next;
      this.appendAudit({
        actorEmail: actor.email,
        actorRole: actor.role,
        organisationId: cmd.organisationId,
        action: 'remote_command.sent',
        targetType: 'remote_access_command',
        targetId: cmd.id,
        metadata: { deviceId: cmd.deviceId },
      });
      return next;
    }

    if (targetState === 'acknowledged') {
      if (cmd.lifecycleState !== 'sent') {
        throw new Error('Command must be Sent before transport Acknowledgement.');
      }
      const verify = verifyEnvelopeBeforeDispatch(cmd, this.consumedNonces);
      if (!verify.valid) {
        const failedCmd: RemoteAccessCommandRecord = {
          ...cmd,
          lifecycleState: 'failed',
          failureReason: verify.reason,
        };
        this.remoteCommands[idx] = failedCmd;
        return failedCmd;
      }
      if (device.connectivity === 'offline_simulated') {
        const failedCmd: RemoteAccessCommandRecord = {
          ...cmd,
          lifecycleState: 'failed',
          failureReason: 'Simulated device offline; transport gateway timed out awaiting ACK.',
        };
        this.remoteCommands[idx] = failedCmd;
        return failedCmd;
      }
      this.consumedNonces.add(cmd.nonce);
      const next: RemoteAccessCommandRecord = {
        ...cmd,
        lifecycleState: 'acknowledged',
        acknowledgedAt: new Date().toISOString(),
      };
      this.remoteCommands[idx] = next;
      this.appendAudit({
        actorEmail: actor.email,
        actorRole: actor.role,
        organisationId: cmd.organisationId,
        action: 'remote_command.acknowledged',
        targetType: 'remote_access_command',
        targetId: cmd.id,
        metadata: { deviceId: cmd.deviceId, physicallyVerified: false },
      });
      return next;
    }

    if (targetState === 'physically_confirmed') {
      if (cmd.lifecycleState !== 'acknowledged') {
        throw new Error(
          'Physical confirmation requires the command to be Sent and Acknowledged first.'
        );
      }
      if (
        (device.deviceType === 'estate_gate' || device.supportsSafetyInterlock) &&
        device.physicalState === 'interlock_hold'
      ) {
        const blockedCmd: RemoteAccessCommandRecord = {
          ...cmd,
          lifecycleState: 'failed',
          failureReason: 'Safety beam interlock hold rejected physical actuation.',
        };
        this.remoteCommands[idx] = blockedCmd;
        this.accessEvents.unshift({
          id: makeId('uevt'),
          organisationId: cmd.organisationId,
          estateId: device.estateId,
          accessPointId: device.accessPointId,
          accessPointName: cmd.accessPointName,
          deviceId: device.id,
          actorName: cmd.actorName,
          actorType: 'Staff',
          eventCategory: 'failed_access',
          outcome: 'blocked_interlock',
          method: 'Signed Remote Command (Simulated)',
          failureReason: blockedCmd.failureReason ?? undefined,
          isSimulated: true,
          simulationLabel: 'SIMULATED',
          occurredAt: nowReadable(),
        });
        return blockedCmd;
      }

      const confirmed: RemoteAccessCommandRecord = {
        ...cmd,
        lifecycleState: 'physically_confirmed',
        physicallyConfirmedAt: new Date().toISOString(),
      };
      this.remoteCommands[idx] = confirmed;
      this.accessEvents.unshift({
        id: makeId('uevt'),
        organisationId: cmd.organisationId,
        estateId: device.estateId,
        accessPointId: device.accessPointId,
        accessPointName: cmd.accessPointName,
        deviceId: device.id,
        actorName: cmd.actorName,
        actorType: 'Staff',
        eventCategory: 'remote_command',
        outcome: 'granted',
        method: `Signed Remote ${cmd.commandAction.toUpperCase()} (Simulated)`,
        isSimulated: true,
        simulationLabel: 'SIMULATED',
        occurredAt: nowReadable(),
      });
      this.appendAudit({
        actorEmail: actor.email,
        actorRole: actor.role,
        organisationId: cmd.organisationId,
        action: 'remote_command.physically_confirmed_simulated',
        targetType: 'remote_access_command',
        targetId: cmd.id,
        metadata: { deviceId: cmd.deviceId },
      });
      return confirmed;
    }

    const failed: RemoteAccessCommandRecord = {
      ...cmd,
      lifecycleState: 'failed',
      failureReason: options?.failureReason || 'Simulated command failure.',
    };
    this.remoteCommands[idx] = failed;
    this.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: cmd.organisationId,
      action: 'remote_command.failed',
      targetType: 'remote_access_command',
      targetId: cmd.id,
      metadata: { reason: failed.failureReason },
    });
    return failed;
  }

  simulateReplayAttempt(
    commandId: string,
    actor: { email: string; role: string }
  ): { blocked: boolean; reason: string; incident: SecurityIncidentRecord } {
    const cmd = this.remoteCommands.find((c) => c.id === commandId);
    if (!cmd) throw new Error('Source command not found.');

    const check = verifyEnvelopeBeforeDispatch(cmd, this.consumedNonces);
    const reason =
      check.reason ||
      `Replay protection rejected duplicate submission for nonce ${cmd.nonce} on ${cmd.deviceId}.`;

    const inc = this.createIncident(
      {
        organisationId: cmd.organisationId,
        deviceId: cmd.deviceId,
        incidentType: 'replay_attempt',
        severity: 'high',
        title: `Blocked Command Replay Attempt (${cmd.nonce})`,
        summary: reason,
      },
      actor,
      true
    );

    this.accessEvents.unshift({
      id: makeId('uevt'),
      organisationId: cmd.organisationId,
      accessPointName: cmd.accessPointName,
      deviceId: cmd.deviceId,
      actorName: actor.email,
      actorType: 'Simulator',
      eventCategory: 'failed_access',
      outcome: 'denied',
      method: 'Replayed Signed Envelope',
      failureReason: reason,
      isSimulated: true,
      simulationLabel: 'SIMULATED',
      occurredAt: nowReadable(),
    });

    return { blocked: true, reason, incident: inc };
  }
}

export const demoAccessSecurityStore = new DemoAccessSecurityStore();

async function accessApiRequest<T>(
  path: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const resp = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers ?? {}),
    },
  });
  const payload = (await resp.json().catch(() => ({}))) as { error?: string } & T;
  if (!resp.ok) {
    throw new Error(payload.error || `Access security request failed (${resp.status}).`);
  }
  return payload;
}

export async function fetchAccessSecurityWorkspace(
  auth: ServiceAuthContext,
  organisationId?: string,
  isSuperAdmin = false
): Promise<AccessSecurityWorkspaceData> {
  if (auth.supabaseEnabled && auth.accessToken) {
    const q = organisationId ? `?organisationId=${encodeURIComponent(organisationId)}` : '';
    const [accessData, deviceData] = await Promise.all([
      accessApiRequest<Partial<AccessSecurityWorkspaceData>>(
        `/api/access/workspace${q}`,
        auth.accessToken
      ),
      accessApiRequest<Partial<AccessSecurityWorkspaceData>>(
        `/api/devices/workspace${q}`,
        auth.accessToken
      ),
    ]);
    return {
      permissions: accessData.permissions ?? [],
      deviceAssignments: accessData.deviceAssignments ?? [],
      permissionHistory: accessData.permissionHistory ?? [],
      accessEvents: accessData.accessEvents ?? [],
      incidents: accessData.incidents ?? [],
      emergencyRequests: accessData.emergencyRequests ?? [],
      remoteCommands: accessData.remoteCommands ?? [],
      auditLogs: accessData.auditLogs ?? [],
      devices: deviceData.devices ?? [],
      tenants: [],
      staffMembers: [],
      visitorInvitations: [],
      accessPoints: deviceData.accessPoints ?? [],
      organisations: deviceData.organisations ?? [],
    };
  }
  return demoAccessSecurityStore.getWorkspace(organisationId, isSuperAdmin);
}

export async function createAccessPermissionRule(
  auth: ServiceAuthContext,
  input: CreatePermissionRuleInput,
  actor: { email: string; role: string }
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await accessApiRequest('/api/access/permissions', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoAccessSecurityStore.createPermission(input, actor);
}

export async function updateAccessPermissionRuleStatus(
  auth: ServiceAuthContext,
  permissionId: string,
  status: PermissionRecordStatus,
  actor: { email: string; role: string },
  scopedOrgId?: string,
  isSuperAdmin = false,
  reason?: string
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await accessApiRequest(`/api/access/permissions/${encodeURIComponent(permissionId)}`, auth.accessToken, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
    return;
  }
  demoAccessSecurityStore.updatePermissionStatus(
    permissionId,
    status,
    actor,
    scopedOrgId,
    isSuperAdmin,
    reason
  );
}

export async function createUserDeviceAssignment(
  auth: ServiceAuthContext,
  input: CreateUserDeviceAssignmentInput,
  actor: { email: string; role: string },
  isSuperAdmin = false
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await accessApiRequest('/api/access/device-assignments', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify({ ...input, deviceCode: input.deviceId }),
    });
    return;
  }
  demoAccessSecurityStore.assignUserToDevice(input, actor, isSuperAdmin);
}

export async function updateTenantAccessStatusWithAudit(
  auth: ServiceAuthContext,
  organisationId: string,
  tenantId: string,
  accessStatus: TenantAccessStatus,
  reason: string,
  actor: { email: string; role: string }
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await accessApiRequest(`/api/access/tenants/${encodeURIComponent(tenantId)}/status`, auth.accessToken, {
      method: 'PATCH',
      body: JSON.stringify({ organisationId, accessStatus, reason }),
    });
    return;
  }
  demoAccessSecurityStore.updateTenantAccessStatus(
    organisationId,
    tenantId,
    accessStatus,
    reason,
    actor
  );
}

export async function createSecurityIncidentRecord(
  auth: ServiceAuthContext,
  input: CreateSecurityIncidentInput,
  actor: { email: string; role: string },
  isSuperAdmin = false
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await accessApiRequest('/api/access/incidents', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify({ ...input, deviceCode: input.deviceId }),
    });
    return;
  }
  demoAccessSecurityStore.createIncident(input, actor, isSuperAdmin);
}

export async function updateSecurityIncidentStatus(
  auth: ServiceAuthContext,
  incidentId: string,
  status: SecurityIncidentRecord['status'],
  actor: { email: string; role: string },
  resolutionNotes?: string,
  scopedOrgId?: string,
  isSuperAdmin = false
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await accessApiRequest(`/api/access/incidents/${encodeURIComponent(incidentId)}`, auth.accessToken, {
      method: 'PATCH',
      body: JSON.stringify({ status, resolutionNotes }),
    });
    return;
  }
  demoAccessSecurityStore.updateIncident(
    incidentId,
    status,
    actor,
    resolutionNotes,
    scopedOrgId,
    isSuperAdmin
  );
}

export async function createEmergencyAccessRequestRecord(
  auth: ServiceAuthContext,
  input: CreateEmergencyRequestInput,
  actorEmail: string,
  isSuperAdmin = false
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await accessApiRequest('/api/access/emergency-requests', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify({
        organisationId: input.organisationId,
        deviceCode: input.deviceId,
        incidentReference: input.incidentReference,
        justification: input.justification,
      }),
    });
    return;
  }
  demoAccessSecurityStore.createEmergencyRequest(input, actorEmail, isSuperAdmin);
}

export async function decideEmergencyAccessRequestRecord(
  auth: ServiceAuthContext,
  requestId: string,
  action: 'authorise' | 'deny' | 'activate' | 'revoke' | 'expire',
  actor: { name: string; email: string; role: string },
  durationMinutes = 60,
  scopedOrgId?: string,
  isSuperAdmin = false
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await accessApiRequest(`/api/access/emergency-requests/${encodeURIComponent(requestId)}`, auth.accessToken, {
      method: 'PATCH',
      body: JSON.stringify({ action, durationMinutes }),
    });
    return;
  }
  demoAccessSecurityStore.decideEmergencyRequest(
    requestId,
    action,
    actor,
    durationMinutes,
    scopedOrgId,
    isSuperAdmin
  );
}

export async function simulateSecurityAccessEvent(
  auth: ServiceAuthContext,
  input: SimulateAccessEventInput,
  actor: { email: string; role: string },
  isSuperAdmin = false
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    // Incident creation on tamper alerts when using live Supabase
    if (input.eventCategory === 'tamper_alert' || input.outcome === 'tamper_detected') {
      await accessApiRequest('/api/access/incidents', auth.accessToken, {
        method: 'POST',
        body: JSON.stringify({
          organisationId: input.organisationId,
          deviceCode: input.deviceId,
          incidentType: 'tamper_alert',
          severity: 'critical',
          title: `Tamper Event Recorded on ${input.deviceId}`,
          summary: input.failureReason || 'Simulated tamper contact alert',
        }),
      });
    }
    return;
  }
  demoAccessSecurityStore.simulateAccessOrTamperEvent(input, actor, isSuperAdmin);
}

export async function requestRemoteAccessCommand(
  auth: ServiceAuthContext,
  input: InitiateRemoteCommandInput,
  isSuperAdmin = false
): Promise<RemoteAccessCommandRecord> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return accessApiRequest<RemoteAccessCommandRecord>('/api/access/commands', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify({
        organisationId: input.organisationId,
        deviceCode: input.deviceId,
        commandAction: input.commandAction,
        ttlSeconds: input.ttlSeconds ?? REMOTE_COMMAND_TTL_SECONDS,
      }),
    });
  }
  return demoAccessSecurityStore.requestRemoteCommand(input, isSuperAdmin);
}

export async function advanceRemoteAccessCommand(
  auth: ServiceAuthContext,
  commandId: string,
  targetState: Exclude<RemoteCommandLifecycleState, 'requested'>,
  actor: { email: string; role: string },
  scopedOrgId?: string,
  isSuperAdmin = false,
  options?: { forceExpire?: boolean; failureReason?: string }
): Promise<RemoteAccessCommandRecord> {
  if (auth.supabaseEnabled && auth.accessToken) {
    const apiTarget = targetState === 'authorised' ? 'sent' : targetState;
    return accessApiRequest<RemoteAccessCommandRecord>(
      `/api/access/commands/${encodeURIComponent(commandId)}/advance`,
      auth.accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          targetState: options?.forceExpire ? 'expired' : apiTarget,
          failureReason: options?.failureReason,
        }),
      }
    );
  }
  return demoAccessSecurityStore.advanceRemoteCommand(
    commandId,
    targetState,
    actor,
    scopedOrgId,
    isSuperAdmin,
    options
  );
}

export async function testRemoteCommandReplayProtection(
  auth: ServiceAuthContext,
  commandId: string,
  actor: { email: string; role: string }
): Promise<{ blocked: boolean; reason: string }> {
  if (auth.supabaseEnabled && auth.accessToken) {
    try {
      await accessApiRequest(
        `/api/access/commands/${encodeURIComponent(commandId)}/advance`,
        auth.accessToken,
        {
          method: 'POST',
          body: JSON.stringify({ targetState: 'acknowledged' }),
        }
      );
      return { blocked: false, reason: 'Unexpectedly accepted' };
    } catch (err) {
      return {
        blocked: true,
        reason: err instanceof Error ? err.message : 'Replay blocked server-side.',
      };
    }
  }
  const res = demoAccessSecurityStore.simulateReplayAttempt(commandId, actor);
  return { blocked: res.blocked, reason: res.reason };
}

