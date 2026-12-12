import {
  DEMO_ACCESS_POINTS,
  DEMO_BUILDINGS,
  DEMO_DEVICES,
  DEMO_ESTATES,
  DEMO_FLOORS,
  DEMO_HOUSEHOLD_MEMBERS,
  DEMO_ORGANISATIONS,
  DEMO_TENANT_NOTIFICATIONS,
  DEMO_TENANT_PROFILES,
  DEMO_TENANT_REQUESTS,
  DEMO_UNITS,
  DEMO_VISITOR_ACCESS_EVENTS,
  DEMO_VISITOR_INVITATIONS,
} from '../data/demoData';
import type {
  AccessPoint,
  HouseholdMember,
  SmartLockDevice,
  TenantNotificationRecord,
  TenantProfile,
  TenantRequestRecord,
  TenantWorkspaceData,
  VisitorAccessEvent,
  VisitorInvitationRecord,
  VisitorInvitationStatus,
} from '../types/portal';
import type { ServiceAuthContext } from './propertyService';

export interface UpdateTenantProfileSelfInput {
  fullName: string;
  phone: string;
  emergencyContact?: string;
}

export interface AddOwnHouseholdMemberInput {
  fullName: string;
  relationship: string;
  phone: string;
}

export interface CreateVisitorInvitationInput {
  visitorName: string;
  visitorPhone: string;
  visitorEmail?: string;
  permittedAccessPointIds: string[];
  validFrom: string;
  validUntil: string;
  notes?: string;
}

export interface CreateTenantRequestInput {
  requestType: 'maintenance' | 'support';
  category: string;
  subject: string;
  details: string;
  priority: 'normal' | 'urgent';
}

export interface SimulatedVisitorAccessResult {
  allowed: boolean;
  outcome: string;
  event: VisitorAccessEvent;
}

export interface ResidentLockCommandResult {
  ok: boolean;
  confirmedPhysicalChange: boolean;
  lifecycleState: 'sent' | 'physically_confirmed' | 'failed';
  physicalState: 'locked' | 'unlocked' | 'interlock_hold';
  isSimulated: boolean;
  updatedAt: string;
  message: string;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function formatNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export class DemoTenantStore {
  private profiles: TenantProfile[];
  private householdMembers: HouseholdMember[];
  private visitorInvitations: VisitorInvitationRecord[];
  private accessEvents: VisitorAccessEvent[];
  private requests: TenantRequestRecord[];
  private notifications: TenantNotificationRecord[];
  private deviceMap: Map<string, SmartLockDevice>;

  constructor() {
    this.profiles = DEMO_TENANT_PROFILES.map((p) => ({ ...p }));
    this.householdMembers = DEMO_HOUSEHOLD_MEMBERS.map((h) => ({ ...h }));
    this.visitorInvitations = DEMO_VISITOR_INVITATIONS.map((v) => ({
      ...v,
      permittedAccessPointIds: [...v.permittedAccessPointIds],
    }));
    this.accessEvents = DEMO_VISITOR_ACCESS_EVENTS.map((e) => ({ ...e }));
    this.requests = DEMO_TENANT_REQUESTS.map((r) => ({ ...r }));
    this.notifications = DEMO_TENANT_NOTIFICATIONS.map((n) => ({ ...n }));
    this.deviceMap = new Map(DEMO_DEVICES.map((d) => [d.id, { ...d }]));
  }

  private resolveProfile(tenantProfileId?: string, userEmail?: string): TenantProfile {
    if (tenantProfileId) {
      const exact = this.profiles.find((p) => p.id === tenantProfileId);
      if (!exact) throw new Error('Tenant profile not found.');
      return exact;
    }
    if (userEmail) {
      const byEmail = this.profiles.find(
        (p) => p.email.toLowerCase() === userEmail.trim().toLowerCase()
      );
      if (byEmail) return byEmail;
    }
    return this.profiles[0];
  }

  private getPermittedAccessPoints(profile: TenantProfile): AccessPoint[] {
    const unit = DEMO_UNITS.find((u) => u.id === profile.unitId);
    if (!unit) return [];
    return DEMO_ACCESS_POINTS.filter(
      (ap) =>
        ap.organisationId === profile.organisationId &&
        ap.estateId === unit.estateId &&
        (ap.unitId === unit.id ||
          (!ap.unitId && (!ap.buildingId || ap.buildingId === unit.buildingId)))
    );
  }

  private computeEffectiveStatus(
    inv: VisitorInvitationRecord,
    nowMs = Date.now()
  ): VisitorInvitationStatus {
    if (inv.status === 'revoked') return 'revoked';
    if (inv.status === 'expired') return 'expired';
    const untilMs = new Date(inv.validUntil).getTime();
    if (!Number.isNaN(untilMs) && untilMs < nowMs) return 'expired';
    return 'active';
  }

  getWorkspace(tenantProfileId?: string, userEmail?: string): TenantWorkspaceData {
    const profile = this.resolveProfile(tenantProfileId, userEmail);
    const org =
      DEMO_ORGANISATIONS.find((o) => o.id === profile.organisationId) ?? DEMO_ORGANISATIONS[0];
    const unit = DEMO_UNITS.find((u) => u.id === profile.unitId) ?? null;
    const estate = unit ? DEMO_ESTATES.find((e) => e.id === unit.estateId) ?? null : null;
    const building = unit ? DEMO_BUILDINGS.find((b) => b.id === unit.buildingId) ?? null : null;
    const floor = unit ? DEMO_FLOORS.find((f) => f.id === unit.floorId) ?? null : null;

    const accessPoints = this.getPermittedAccessPoints(profile).sort((a, b) => {
      const aOwnUnit = a.unitId === unit?.id ? 0 : 1;
      const bOwnUnit = b.unitId === unit?.id ? 0 : 1;
      return aOwnUnit - bOwnUnit;
    });
    const apOrder = new Map(accessPoints.map((a, index) => [a.id, index]));
    const apIds = new Set(accessPoints.map((a) => a.id));
    const assignedDevices: SmartLockDevice[] = Array.from(this.deviceMap.values())
      .filter(
        (d) =>
          d.organisationId === profile.organisationId &&
          d.accessPointId !== null &&
          apIds.has(d.accessPointId) &&
          d.commissioningStatus !== 'decommissioned'
      )
      .sort(
        (a, b) =>
          (apOrder.get(a.accessPointId ?? '') ?? 999) -
          (apOrder.get(b.accessPointId ?? '') ?? 999)
      )
      .map((d) => ({ ...d }));

    const householdMembers = this.householdMembers.filter(
      (h) => h.tenantProfileId === profile.id && h.organisationId === profile.organisationId
    );

    const visitorInvitations = this.visitorInvitations
      .filter(
        (v) => v.tenantProfileId === profile.id && v.organisationId === profile.organisationId
      )
      .map((v) => ({
        ...v,
        status: this.computeEffectiveStatus(v),
      }));

    const accessHistory = this.accessEvents.filter(
      (e) => e.tenantProfileId === profile.id && e.organisationId === profile.organisationId
    );

    const requests = this.requests.filter(
      (r) => r.tenantProfileId === profile.id && r.organisationId === profile.organisationId
    );

    const notifications = this.notifications.filter(
      (n) => n.tenantProfileId === profile.id && n.organisationId === profile.organisationId
    );

    return {
      profile: { ...profile },
      organisation: {
        id: org.id,
        name: org.name,
        primaryContact: org.primaryContact,
        primaryContactEmail: org.primaryContactEmail,
      },
      estate: estate ? { ...estate } : null,
      building: building ? { ...building } : null,
      floor: floor ? { ...floor } : null,
      unit: unit
        ? {
            ...unit,
            tenantName: profile.fullName,
            householdMembers: householdMembers.length,
          }
        : null,
      accessPoints,
      assignedDevices,
      householdMembers,
      visitorInvitations,
      accessHistory,
      requests,
      notifications,
    };
  }

  updateOwnProfile(
    input: UpdateTenantProfileSelfInput,
    tenantProfileId?: string,
    userEmail?: string
  ): TenantProfile {
    const profile = this.resolveProfile(tenantProfileId, userEmail);
    const idx = this.profiles.findIndex((p) => p.id === profile.id);
    if (idx === -1) throw new Error('Tenant profile not found.');
    const trimmed = input.fullName.trim();
    if (trimmed.length < 2) throw new Error('Full name must be at least 2 characters.');

    this.profiles[idx] = {
      ...this.profiles[idx],
      fullName: trimmed,
      phone: input.phone.trim(),
      emergencyContact: input.emergencyContact?.trim() || undefined,
    };
    return this.profiles[idx];
  }

  addHouseholdMember(
    input: AddOwnHouseholdMemberInput,
    tenantProfileId?: string,
    userEmail?: string
  ): HouseholdMember {
    const profile = this.resolveProfile(tenantProfileId, userEmail);
    if (!profile.unitId) throw new Error('Assigned unit required.');
    if (profile.accessStatus !== 'active') {
      throw new Error('Your resident access is currently suspended or revoked.');
    }
    if (input.fullName.trim().length < 2) {
      throw new Error('Household member full name is required.');
    }
    const member: HouseholdMember = {
      id: makeId('hh'),
      organisationId: profile.organisationId,
      tenantProfileId: profile.id,
      unitId: profile.unitId,
      fullName: input.fullName.trim(),
      relationship: input.relationship.trim() || 'Family Member',
      phone: input.phone.trim(),
      accessStatus: 'active',
    };
    this.householdMembers.push(member);
    return member;
  }

  removeHouseholdMember(
    memberId: string,
    tenantProfileId?: string,
    userEmail?: string
  ): void {
    const profile = this.resolveProfile(tenantProfileId, userEmail);
    const idx = this.householdMembers.findIndex(
      (h) => h.id === memberId && h.tenantProfileId === profile.id
    );
    if (idx === -1) {
      throw new Error('Permission denied: household member does not belong to your profile.');
    }
    this.householdMembers.splice(idx, 1);
  }

  createVisitorInvitation(
    input: CreateVisitorInvitationInput,
    tenantProfileId?: string,
    userEmail?: string
  ): VisitorInvitationRecord {
    const profile = this.resolveProfile(tenantProfileId, userEmail);
    const unit = DEMO_UNITS.find((u) => u.id === profile.unitId);
    if (!unit) throw new Error('Assigned unit required.');
    if (profile.accessStatus !== 'active') {
      throw new Error('Resident access is not active.');
    }
    if (input.visitorName.trim().length < 2) {
      throw new Error('Visitor full name is required.');
    }
    if (input.visitorPhone.trim().length < 4) {
      throw new Error('Visitor phone contact is required.');
    }
    if (input.permittedAccessPointIds.length === 0) {
      throw new Error('Select at least one permitted property access point.');
    }

    const fromDate = new Date(input.validFrom);
    const untilDate = new Date(input.validUntil);
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(untilDate.getTime())) {
      throw new Error('Provide valid start and expiry date/time values.');
    }
    if (untilDate <= fromDate) {
      throw new Error('Access expiry time must be after access start time.');
    }

    const permitted = this.getPermittedAccessPoints(profile);
    const selectedAps = input.permittedAccessPointIds
      .map((id) => permitted.find((ap) => ap.id === id))
      .filter((ap): ap is AccessPoint => Boolean(ap));

    if (selectedAps.length !== input.permittedAccessPointIds.length) {
      throw new Error(
        'Permission denied: selected access points include doors outside your unit scope.'
      );
    }

    const pinCode = String(Math.floor(100000 + Math.random() * 900000));
    const accessPointLabel = selectedAps.map((a) => a.name).join(' · ');

    const inv: VisitorInvitationRecord = {
      id: makeId('vis-inv'),
      organisationId: profile.organisationId,
      estateId: unit.estateId,
      unitId: unit.id,
      tenantProfileId: profile.id,
      visitorName: input.visitorName.trim(),
      visitorPhone: input.visitorPhone.trim(),
      visitorEmail: input.visitorEmail?.trim() || undefined,
      permittedAccessPointIds: selectedAps.map((a) => a.id),
      accessPointLabel,
      pinCode,
      validFrom: input.validFrom,
      validUntil: input.validUntil,
      status: untilDate.getTime() < Date.now() ? 'expired' : 'active',
      notes: input.notes?.trim() || undefined,
      revokedAt: null,
      createdAt: new Date().toISOString(),
    };

    this.visitorInvitations.unshift(inv);
    this.notifications.unshift({
      id: makeId('notif'),
      organisationId: profile.organisationId,
      tenantProfileId: profile.id,
      title: 'Visitor Invitation Created',
      message: `${inv.visitorName} issued Temporary PIN ${inv.pinCode} (${accessPointLabel}).`,
      category: 'visitor',
      isRead: false,
      createdAt: formatNow(),
    });
    return inv;
  }

  revokeVisitorInvitation(
    invitationId: string,
    tenantProfileId?: string,
    userEmail?: string
  ): VisitorInvitationRecord {
    const profile = this.resolveProfile(tenantProfileId, userEmail);
    const idx = this.visitorInvitations.findIndex(
      (v) => v.id === invitationId && v.tenantProfileId === profile.id
    );
    if (idx === -1) {
      throw new Error('Permission denied: invitation not found in your resident account.');
    }

    const revokedAt = new Date().toISOString();
    this.visitorInvitations[idx] = {
      ...this.visitorInvitations[idx],
      status: 'revoked',
      revokedAt,
    };

    this.notifications.unshift({
      id: makeId('notif'),
      organisationId: profile.organisationId,
      tenantProfileId: profile.id,
      title: 'Visitor Invitation Revoked',
      message: `Revoked PIN ${this.visitorInvitations[idx].pinCode} for ${this.visitorInvitations[idx].visitorName}.`,
      category: 'visitor',
      isRead: false,
      createdAt: formatNow(),
    });

    return this.visitorInvitations[idx];
  }

  simulateVisitorAccess(
    invitationId: string,
    accessPointId?: string,
    tenantProfileId?: string,
    userEmail?: string,
    bypassOwnerCheck = false
  ): SimulatedVisitorAccessResult {
    const profile = bypassOwnerCheck
      ? undefined
      : this.resolveProfile(tenantProfileId, userEmail);

    const idx = this.visitorInvitations.findIndex((v) =>
      bypassOwnerCheck
        ? v.id === invitationId
        : v.id === invitationId && v.tenantProfileId === profile!.id
    );
    if (idx === -1) {
      throw new Error('Permission denied: visitor invitation not found.');
    }

    const inv = this.visitorInvitations[idx];
    const targetApId = accessPointId ?? inv.permittedAccessPointIds[0] ?? null;
    const ap = DEMO_ACCESS_POINTS.find((a) => a.id === targetApId);
    const apName = ap?.name ?? inv.accessPointLabel;

    const nowMs = Date.now();
    const fromMs = new Date(inv.validFrom).getTime();
    const untilMs = new Date(inv.validUntil).getTime();

    let allowed = true;
    let outcome = 'Entry Granted';

    if (inv.status === 'revoked') {
      allowed = false;
      outcome = 'Denied — Invitation Revoked';
    } else if (inv.status === 'expired' || (!Number.isNaN(untilMs) && untilMs < nowMs)) {
      allowed = false;
      outcome = 'Denied — Invitation Expired';
      this.visitorInvitations[idx] = { ...inv, status: 'expired' };
    } else if (!Number.isNaN(fromMs) && fromMs > nowMs) {
      allowed = false;
      outcome = 'Denied — Before Access Start Window';
    }

    const event: VisitorAccessEvent = {
      id: makeId('va-evt'),
      organisationId: inv.organisationId,
      unitId: inv.unitId,
      tenantProfileId: inv.tenantProfileId,
      invitationId: inv.id,
      accessPointId: targetApId,
      accessPointName: apName,
      actorName: inv.visitorName,
      actorType: 'Visitor',
      outcome,
      method: 'Temporary Visitor PIN',
      isSimulated: true,
      occurredAt: formatNow(),
    };

    this.accessEvents.unshift(event);

    this.notifications.unshift({
      id: makeId('notif'),
      organisationId: inv.organisationId,
      tenantProfileId: inv.tenantProfileId,
      title: allowed ? 'Visitor Access Recorded' : 'Visitor Access Blocked',
      message: `${inv.visitorName} at ${apName}: ${outcome}.`,
      category: 'access',
      isRead: false,
      createdAt: formatNow(),
    });

    return { allowed, outcome, event };
  }

  recordResidentSimulatedUnlock(
    device: SmartLockDevice,
    tenantProfileId?: string,
    userEmail?: string
  ): VisitorAccessEvent {
    const profile = this.resolveProfile(tenantProfileId, userEmail);
    if (!profile.unitId) throw new Error('Assigned unit required.');

    const event: VisitorAccessEvent = {
      id: makeId('va-evt'),
      organisationId: profile.organisationId,
      unitId: profile.unitId,
      tenantProfileId: profile.id,
      invitationId: null,
      accessPointId: device.accessPointId,
      accessPointName: device.accessPointName,
      actorName: profile.fullName,
      actorType: 'Tenant',
      outcome: 'Your door was unlocked',
      method: 'Mavada Resident App',
      isSimulated: true,
      occurredAt: formatNow(),
    };

    this.accessEvents.unshift(event);
    return event;
  }

  executeResidentLockCommand(
    deviceCode: string,
    action: 'unlock' | 'lock',
    tenantProfileId?: string,
    userEmail?: string
  ): ResidentLockCommandResult {
    const profile = this.resolveProfile(tenantProfileId, userEmail);
    if (!profile.unitId) {
      throw new Error('Your residence unit is not linked to a smart lock yet.');
    }
    if (profile.accessStatus !== 'active') {
      throw new Error("You don't have permission to perform this action.");
    }

    const device = this.deviceMap.get(deviceCode);
    if (!device || device.organisationId !== profile.organisationId) {
      throw new Error("You don't have permission to control this lock.");
    }

    const permittedApIds = new Set(this.getPermittedAccessPoints(profile).map((a) => a.id));
    if (!device.accessPointId || !permittedApIds.has(device.accessPointId)) {
      throw new Error("You don't have permission to control this door.");
    }

    if (device.connectivity === 'offline_simulated') {
      throw new Error('Your smart lock is not responding. Check your connection.');
    }

    if (device.maintenanceStatus === 'faulty' || device.maintenanceStatus === 'retired') {
      throw new Error('This lock is under maintenance. Contact estate support for help.');
    }

    if (device.physicalState === 'interlock_hold') {
      throw new Error('Safety hold is active on this gate. Remote opening is paused.');
    }

    const nowLabel = formatNow();
    const nextState: 'locked' | 'unlocked' = action === 'unlock' ? 'unlocked' : 'locked';
    this.deviceMap.set(device.id, {
      ...device,
      physicalState: nextState,
      doorSensorState: action === 'unlock' ? 'open' : 'closed',
      lastCommunication: nowLabel,
    });

    const outcome =
      action === 'unlock'
        ? 'Your door was unlocked'
        : 'Your door was locked';

    this.accessEvents.unshift({
      id: makeId('va-evt'),
      organisationId: profile.organisationId,
      unitId: profile.unitId,
      tenantProfileId: profile.id,
      invitationId: null,
      accessPointId: device.accessPointId,
      accessPointName: device.accessPointName,
      actorName: profile.fullName,
      actorType: 'Tenant',
      outcome,
      method: 'Mavada Resident App',
      isSimulated: true,
      occurredAt: nowLabel,
    });

    return {
      ok: true,
      confirmedPhysicalChange: true,
      lifecycleState: 'physically_confirmed',
      physicalState: nextState,
      isSimulated: true,
      updatedAt: nowLabel,
      message: outcome,
    };
  }

  createRequest(
    input: CreateTenantRequestInput,
    tenantProfileId?: string,
    userEmail?: string
  ): TenantRequestRecord {
    const profile = this.resolveProfile(tenantProfileId, userEmail);
    if (!profile.unitId) throw new Error('Assigned unit required.');
    if (input.subject.trim().length < 3) {
      throw new Error('Request subject must be at least 3 characters.');
    }

    const reqRecord: TenantRequestRecord = {
      id: makeId('req'),
      organisationId: profile.organisationId,
      unitId: profile.unitId,
      tenantProfileId: profile.id,
      requestType: input.requestType,
      category: input.category.trim() || 'General',
      subject: input.subject.trim(),
      details: input.details.trim(),
      priority: input.priority,
      status: 'open',
      createdAt: formatNow(),
    };

    this.requests.unshift(reqRecord);
    this.notifications.unshift({
      id: makeId('notif'),
      organisationId: profile.organisationId,
      tenantProfileId: profile.id,
      title:
        input.requestType === 'maintenance'
          ? 'Maintenance Request Logged'
          : 'Support Request Logged',
      message: `${reqRecord.subject} (${reqRecord.priority} priority)`,
      category: input.requestType,
      isRead: false,
      createdAt: formatNow(),
    });
    return reqRecord;
  }

  markNotificationRead(notificationId: string, tenantProfileId?: string, userEmail?: string): void {
    const profile = this.resolveProfile(tenantProfileId, userEmail);
    const idx = this.notifications.findIndex(
      (n) => n.id === notificationId && n.tenantProfileId === profile.id
    );
    if (idx === -1) throw new Error('Notification not found.');
    this.notifications[idx] = { ...this.notifications[idx], isRead: true };
  }

  markAllNotificationsRead(tenantProfileId?: string, userEmail?: string): void {
    const profile = this.resolveProfile(tenantProfileId, userEmail);
    this.notifications = this.notifications.map((n) =>
      n.tenantProfileId === profile.id ? { ...n, isRead: true } : n
    );
  }

  // Management portal view (organisation-scoped)
  getOrganisationVisitorsAndEvents(organisationId: string): {
    invitations: VisitorInvitationRecord[];
    events: VisitorAccessEvent[];
  } {
    const invitations = this.visitorInvitations
      .filter((v) => v.organisationId === organisationId)
      .map((v) => ({ ...v, status: this.computeEffectiveStatus(v) }));
    const events = this.accessEvents.filter((e) => e.organisationId === organisationId);
    return { invitations, events };
  }

  getOrganisationRequests(organisationId: string): TenantRequestRecord[] {
    return this.requests
      .filter((r) => r.organisationId === organisationId)
      .map((r) => ({ ...r }));
  }

  revokeInvitationAsManager(invitationId: string, organisationId: string): VisitorInvitationRecord {
    const idx = this.visitorInvitations.findIndex(
      (v) => v.id === invitationId && v.organisationId === organisationId
    );
    if (idx === -1) {
      throw new Error('Organisation isolation violation: invitation not found in organisation.');
    }
    this.visitorInvitations[idx] = {
      ...this.visitorInvitations[idx],
      status: 'revoked',
      revokedAt: new Date().toISOString(),
    };
    return this.visitorInvitations[idx];
  }
}

export const demoTenantStore = new DemoTenantStore();

async function tenantApiRequest<T>(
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
    throw new Error(payload.error || `Request failed with status ${resp.status}.`);
  }
  return payload;
}

export async function fetchTenantWorkspace(
  auth: ServiceAuthContext,
  userEmail?: string
): Promise<TenantWorkspaceData> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return tenantApiRequest<TenantWorkspaceData>('/api/tenant/workspace', auth.accessToken);
  }
  return demoTenantStore.getWorkspace(undefined, userEmail);
}

export async function updateOwnTenantProfile(
  auth: ServiceAuthContext,
  input: UpdateTenantProfileSelfInput,
  userEmail?: string
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await tenantApiRequest('/api/tenant/profile', auth.accessToken, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return;
  }
  demoTenantStore.updateOwnProfile(input, undefined, userEmail);
}

export async function addOwnHouseholdMember(
  auth: ServiceAuthContext,
  input: AddOwnHouseholdMemberInput,
  userEmail?: string
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await tenantApiRequest('/api/tenant/household-members', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoTenantStore.addHouseholdMember(input, undefined, userEmail);
}

export async function removeOwnHouseholdMember(
  auth: ServiceAuthContext,
  memberId: string,
  userEmail?: string
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await tenantApiRequest(
      `/api/tenant/household-members/${encodeURIComponent(memberId)}`,
      auth.accessToken,
      { method: 'DELETE' }
    );
    return;
  }
  demoTenantStore.removeHouseholdMember(memberId, undefined, userEmail);
}

export async function createVisitorInvitation(
  auth: ServiceAuthContext,
  input: CreateVisitorInvitationInput,
  userEmail?: string
): Promise<VisitorInvitationRecord> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return tenantApiRequest<VisitorInvitationRecord>('/api/tenant/visitors', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }
  return demoTenantStore.createVisitorInvitation(input, undefined, userEmail);
}

export async function revokeVisitorInvitation(
  auth: ServiceAuthContext,
  invitationId: string,
  userEmail?: string
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await tenantApiRequest(
      `/api/tenant/visitors/${encodeURIComponent(invitationId)}/revoke`,
      auth.accessToken,
      { method: 'POST' }
    );
    return;
  }
  demoTenantStore.revokeVisitorInvitation(invitationId, undefined, userEmail);
}

export async function simulateVisitorAccess(
  auth: ServiceAuthContext,
  invitationId: string,
  accessPointId?: string,
  userEmail?: string
): Promise<SimulatedVisitorAccessResult> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return tenantApiRequest<SimulatedVisitorAccessResult>(
      `/api/tenant/visitors/${encodeURIComponent(invitationId)}/simulate-access`,
      auth.accessToken,
      {
        method: 'POST',
        body: JSON.stringify(accessPointId ? { accessPointId } : {}),
      }
    );
  }
  return demoTenantStore.simulateVisitorAccess(invitationId, accessPointId, undefined, userEmail);
}

export async function createTenantRequest(
  auth: ServiceAuthContext,
  input: CreateTenantRequestInput,
  userEmail?: string
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await tenantApiRequest('/api/tenant/requests', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoTenantStore.createRequest(input, undefined, userEmail);
}

export async function markTenantNotificationRead(
  auth: ServiceAuthContext,
  notificationId: string,
  userEmail?: string
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await tenantApiRequest(
      `/api/tenant/notifications/${encodeURIComponent(notificationId)}/read`,
      auth.accessToken,
      { method: 'PATCH' }
    );
    return;
  }
  demoTenantStore.markNotificationRead(notificationId, undefined, userEmail);
}

export async function markAllTenantNotificationsRead(
  auth: ServiceAuthContext,
  userEmail?: string
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await tenantApiRequest('/api/tenant/notifications/read-all', auth.accessToken, {
      method: 'POST',
    });
    return;
  }
  demoTenantStore.markAllNotificationsRead(undefined, userEmail);
}

export async function sendTenantLockCommand(
  auth: ServiceAuthContext,
  deviceCode: string,
  action: 'unlock' | 'lock',
  userEmail?: string
): Promise<ResidentLockCommandResult> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return tenantApiRequest<ResidentLockCommandResult>(
      `/api/tenant/locks/${encodeURIComponent(deviceCode)}/command`,
      auth.accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ action }),
      }
    );
  }
  return demoTenantStore.executeResidentLockCommand(deviceCode, action, undefined, userEmail);
}
