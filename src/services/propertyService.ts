import {
  DEMO_ACCESS_POINTS,
  DEMO_BUILDINGS,
  DEMO_ESTATES,
  DEMO_FLOORS,
  DEMO_HOUSEHOLD_MEMBERS,
  DEMO_ORGANISATIONS,
  DEMO_STAFF_MEMBERS,
  DEMO_TENANT_INVITATIONS,
  DEMO_TENANT_PROFILES,
  DEMO_UNITS,
} from '../data/demoData';
import type {
  AccessPoint,
  AppRole,
  BuildingBlock,
  DeviceType,
  Estate,
  FloorLevel,
  HouseholdMember,
  InvitationStatus,
  OccupancyStatus,
  Organisation,
  PropertyUnit,
  PropertyWorkspaceData,
  StaffMember,
  TenantAccessStatus,
  TenantInvitation,
  TenantProfile,
} from '../types/portal';

export interface ServiceAuthContext {
  supabaseEnabled: boolean;
  accessToken: string | null;
}

export interface UpdateOrganisationInput {
  organisationId: string;
  name: string;
  primaryContact?: string;
  primaryContactEmail?: string;
}

export interface CreateEstateInput {
  organisationId: string;
  name: string;
  location: string;
  description?: string;
}

export interface UpdateEstateInput extends CreateEstateInput {
  id: string;
}

export interface CreateBuildingInput {
  organisationId: string;
  estateId: string;
  name: string;
  code?: string;
}

export interface UpdateBuildingInput {
  id: string;
  organisationId: string;
  name: string;
  code?: string;
}

export interface CreateFloorInput {
  organisationId: string;
  estateId: string;
  buildingId: string;
  label: string;
  levelNumber: number;
}

export interface UpdateFloorInput {
  id: string;
  organisationId: string;
  label: string;
  levelNumber: number;
}

export interface CreateUnitInput {
  organisationId: string;
  estateId: string;
  buildingId: string;
  floorId: string;
  unitCode: string;
  unitType: 'Residential Apartment' | 'Commercial Office';
  occupancyStatus: OccupancyStatus;
}

export interface UpdateUnitInput {
  id: string;
  organisationId: string;
  unitCode?: string;
  unitType?: 'Residential Apartment' | 'Commercial Office';
  occupancyStatus?: OccupancyStatus;
}

export interface CreateAccessPointInput {
  organisationId: string;
  estateId: string;
  buildingId?: string;
  floorId?: string;
  unitId?: string;
  name: string;
  deviceType: DeviceType;
  requiresSafetyInterlock: boolean;
}

export interface RegisterTenantInput {
  organisationId: string;
  unitId: string | null;
  fullName: string;
  email: string;
  phone: string;
  nationalIdMasked?: string;
  emergencyContact?: string;
  leaseStart: string | null;
  leaseEnd: string | null;
  accessStatus: TenantAccessStatus;
}

export interface UpdateTenantInput {
  id: string;
  organisationId: string;
  fullName?: string;
  phone?: string;
  emergencyContact?: string;
  leaseStart?: string | null;
  leaseEnd?: string | null;
  accessStatus?: TenantAccessStatus;
}

export interface TransferTenantInput {
  organisationId: string;
  tenantProfileId: string;
  targetUnitId: string;
  leaseStart?: string | null;
  leaseEnd?: string | null;
}

export interface CreateInvitationInput {
  organisationId: string;
  unitId: string;
  tenantProfileId?: string;
  fullName: string;
  email: string;
}

export interface UpdateInvitationStatusInput {
  id: string;
  organisationId: string;
  status: InvitationStatus;
}

export interface AddHouseholdMemberInput {
  organisationId: string;
  tenantProfileId: string;
  unitId: string;
  fullName: string;
  relationship: string;
  phone: string;
  accessStatus?: TenantAccessStatus;
}

export interface UpdateStaffRoleInput {
  membershipId: string;
  organisationId: string;
  role: AppRole;
  status?: 'active' | 'invited' | 'suspended';
}

export interface RegisterStaffInput {
  organisationId: string;
  fullName: string;
  email: string;
  password: string;
  role: AppRole;
}

function makeDemoId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export class DemoPropertyStore {
  private organisations: Organisation[];
  private estates: Estate[];
  private buildings: BuildingBlock[];
  private floors: FloorLevel[];
  private units: PropertyUnit[];
  private accessPoints: AccessPoint[];
  private tenants: TenantProfile[];
  private invitations: TenantInvitation[];
  private householdMembers: HouseholdMember[];
  private staffMembers: StaffMember[];

  constructor() {
    this.organisations = DEMO_ORGANISATIONS.map((o) => ({ ...o }));
    this.estates = DEMO_ESTATES.map((e) => ({ ...e }));
    this.buildings = DEMO_BUILDINGS.map((b) => ({ ...b }));
    this.floors = DEMO_FLOORS.map((f) => ({ ...f }));
    this.units = DEMO_UNITS.map((u) => ({ ...u }));
    this.accessPoints = DEMO_ACCESS_POINTS.map((ap) => ({ ...ap }));
    this.tenants = DEMO_TENANT_PROFILES.map((t) => ({ ...t }));
    this.invitations = DEMO_TENANT_INVITATIONS.map((i) => ({ ...i }));
    this.householdMembers = DEMO_HOUSEHOLD_MEMBERS.map((h) => ({ ...h }));
    this.staffMembers = DEMO_STAFF_MEMBERS.map((s) => ({ ...s }));
  }

  getWorkspace(organisationId: string): PropertyWorkspaceData {
    const org = this.organisations.find((o) => o.id === organisationId);
    if (!org) {
      throw new Error('Organisation not found.');
    }

    const orgEstates = this.estates
      .filter((e) => e.organisationId === organisationId)
      .map((e) => {
        const bCount = this.buildings.filter((b) => b.estateId === e.id).length;
        const eUnits = this.units.filter((u) => u.estateId === e.id);
        return {
          ...e,
          buildingCount: bCount,
          unitCount: eUnits.length,
          occupiedUnits: eUnits.filter((u) => u.occupancyStatus === 'occupied').length,
        };
      });

    const orgBuildings = this.buildings
      .filter((b) => b.organisationId === organisationId)
      .map((b) => ({
        ...b,
        floors: this.floors.filter((f) => f.buildingId === b.id).length,
        units: this.units.filter((u) => u.buildingId === b.id).length,
      }));

    const orgFloors = this.floors
      .filter((f) => f.organisationId === organisationId)
      .sort((a, b) => a.levelNumber - b.levelNumber);

    const orgTenants = this.tenants.filter((t) => t.organisationId === organisationId);
    const orgHousehold = this.householdMembers.filter((h) => h.organisationId === organisationId);

    const orgUnits = this.units
      .filter((u) => u.organisationId === organisationId)
      .map((u) => {
        const activeTenant = orgTenants.find((t) => t.unitId === u.id);
        const hhCount = orgHousehold.filter((h) => h.unitId === u.id).length;
        return {
          ...u,
          tenantName: activeTenant?.fullName ?? u.tenantName,
          leaseStart: activeTenant?.leaseStart ?? u.leaseStart,
          leaseEnd: activeTenant?.leaseEnd ?? u.leaseEnd,
          householdMembers: hhCount,
        };
      });

    const orgAccessPoints = this.accessPoints.filter((ap) => ap.organisationId === organisationId);

    return {
      organisation: {
        ...org,
        estateCount: orgEstates.length,
        unitCount: orgUnits.length,
        deviceCount: orgAccessPoints.length,
      },
      estates: orgEstates,
      buildings: orgBuildings,
      floors: orgFloors,
      units: orgUnits,
      accessPoints: orgAccessPoints,
      tenants: orgTenants,
      invitations: this.invitations.filter((inv) => inv.organisationId === organisationId),
      householdMembers: orgHousehold,
      staffMembers: this.staffMembers.filter((s) => s.organisationId === organisationId),
    };
  }

  getAllOrganisations(): Organisation[] {
    return this.organisations.map((org) => ({
      ...org,
      estateCount: this.estates.filter((e) => e.organisationId === org.id).length,
      unitCount: this.units.filter((u) => u.organisationId === org.id).length,
      deviceCount: this.accessPoints.filter((ap) => ap.organisationId === org.id).length,
    }));
  }

  updateOrganisation(input: UpdateOrganisationInput): Organisation {
    const idx = this.organisations.findIndex((o) => o.id === input.organisationId);
    if (idx === -1) throw new Error('Organisation not found.');
    const trimmedName = input.name.trim();
    if (trimmedName.length < 2) throw new Error('Organisation name must be at least 2 characters.');
    this.organisations[idx] = {
      ...this.organisations[idx],
      name: trimmedName,
      primaryContact: input.primaryContact?.trim() || this.organisations[idx].primaryContact,
      primaryContactEmail:
        input.primaryContactEmail?.trim() || this.organisations[idx].primaryContactEmail,
    };
    return this.organisations[idx];
  }

  createEstate(input: CreateEstateInput): Estate {
    if (!input.name.trim()) throw new Error('Estate name is required.');
    const estate: Estate = {
      id: makeDemoId('est'),
      organisationId: input.organisationId,
      name: input.name.trim(),
      location: input.location.trim(),
      description: input.description?.trim() || undefined,
      buildingCount: 0,
      unitCount: 0,
      occupiedUnits: 0,
    };
    this.estates.unshift(estate);
    return estate;
  }

  updateEstate(input: UpdateEstateInput): Estate {
    const idx = this.estates.findIndex(
      (e) => e.id === input.id && e.organisationId === input.organisationId
    );
    if (idx === -1) throw new Error('Estate not found inside this organisation.');
    this.estates[idx] = {
      ...this.estates[idx],
      name: input.name.trim(),
      location: input.location.trim(),
      description: input.description?.trim() || undefined,
    };
    return this.estates[idx];
  }

  createBuilding(input: CreateBuildingInput): BuildingBlock {
    const estate = this.estates.find(
      (e) => e.id === input.estateId && e.organisationId === input.organisationId
    );
    if (!estate) throw new Error('Organisation isolation violation: parent estate not found.');
    if (!input.name.trim()) throw new Error('Building name is required.');
    const bld: BuildingBlock = {
      id: makeDemoId('bld'),
      organisationId: input.organisationId,
      estateId: input.estateId,
      name: input.name.trim(),
      code: input.code?.trim() || undefined,
      floors: 0,
      units: 0,
    };
    this.buildings.push(bld);
    return bld;
  }

  updateBuilding(input: UpdateBuildingInput): BuildingBlock {
    const idx = this.buildings.findIndex(
      (b) => b.id === input.id && b.organisationId === input.organisationId
    );
    if (idx === -1) throw new Error('Building not found in organisation.');
    this.buildings[idx] = {
      ...this.buildings[idx],
      name: input.name.trim(),
      code: input.code?.trim() || undefined,
    };
    return this.buildings[idx];
  }

  createFloor(input: CreateFloorInput): FloorLevel {
    const building = this.buildings.find(
      (b) =>
        b.id === input.buildingId &&
        b.estateId === input.estateId &&
        b.organisationId === input.organisationId
    );
    if (!building) {
      throw new Error('Organisation isolation violation: parent building not found.');
    }
    if (!input.label.trim()) throw new Error('Floor label is required.');
    const floor: FloorLevel = {
      id: makeDemoId('flr'),
      organisationId: input.organisationId,
      estateId: input.estateId,
      buildingId: input.buildingId,
      label: input.label.trim(),
      levelNumber: input.levelNumber,
    };
    this.floors.push(floor);
    return floor;
  }

  updateFloor(input: UpdateFloorInput): FloorLevel {
    const idx = this.floors.findIndex(
      (f) => f.id === input.id && f.organisationId === input.organisationId
    );
    if (idx === -1) throw new Error('Floor not found in organisation.');
    this.floors[idx] = {
      ...this.floors[idx],
      label: input.label.trim(),
      levelNumber: input.levelNumber,
    };
    return this.floors[idx];
  }

  createUnit(input: CreateUnitInput): PropertyUnit {
    const floor = this.floors.find(
      (f) =>
        f.id === input.floorId &&
        f.buildingId === input.buildingId &&
        f.estateId === input.estateId &&
        f.organisationId === input.organisationId
    );
    if (!floor) throw new Error('Organisation isolation violation: parent floor not found.');
    const trimmedCode = input.unitCode.trim();
    if (!trimmedCode) throw new Error('Unit code is required.');
    const duplicate = this.units.some(
      (u) =>
        u.buildingId === input.buildingId &&
        u.unitCode.toLowerCase() === trimmedCode.toLowerCase()
    );
    if (duplicate) throw new Error(`Unit "${trimmedCode}" already exists in this building.`);

    const unit: PropertyUnit = {
      id: makeDemoId('unit'),
      organisationId: input.organisationId,
      estateId: input.estateId,
      buildingId: input.buildingId,
      floorId: input.floorId,
      unitCode: trimmedCode,
      unitType: input.unitType,
      occupancyStatus: input.occupancyStatus,
      tenantName: null,
      leaseStart: null,
      leaseEnd: null,
      householdMembers: 0,
    };
    this.units.push(unit);
    return unit;
  }

  updateUnit(input: UpdateUnitInput): PropertyUnit {
    const idx = this.units.findIndex(
      (u) => u.id === input.id && u.organisationId === input.organisationId
    );
    if (idx === -1) throw new Error('Unit not found in organisation.');
    this.units[idx] = {
      ...this.units[idx],
      unitCode: input.unitCode?.trim() || this.units[idx].unitCode,
      unitType: input.unitType ?? this.units[idx].unitType,
      occupancyStatus: input.occupancyStatus ?? this.units[idx].occupancyStatus,
    };
    return this.units[idx];
  }

  createAccessPoint(input: CreateAccessPointInput): AccessPoint {
    const estate = this.estates.find(
      (e) => e.id === input.estateId && e.organisationId === input.organisationId
    );
    if (!estate) throw new Error('Organisation isolation violation: estate not found.');
    if (
      input.unitId &&
      !this.units.some((u) => u.id === input.unitId && u.organisationId === input.organisationId)
    ) {
      throw new Error('Organisation isolation violation: unit not found in organisation.');
    }
    const ap: AccessPoint = {
      id: makeDemoId('ap'),
      organisationId: input.organisationId,
      estateId: input.estateId,
      buildingId: input.buildingId,
      floorId: input.floorId,
      unitId: input.unitId,
      name: input.name.trim(),
      deviceType: input.deviceType,
      requiresSafetyInterlock: input.requiresSafetyInterlock,
    };
    this.accessPoints.push(ap);
    return ap;
  }

  registerTenant(input: RegisterTenantInput): TenantProfile {
    if (input.leaseStart && input.leaseEnd && input.leaseEnd < input.leaseStart) {
      throw new Error('Lease end date cannot precede lease start date.');
    }
    if (
      input.unitId &&
      !this.units.some((u) => u.id === input.unitId && u.organisationId === input.organisationId)
    ) {
      throw new Error('Assigned unit does not belong to this organisation.');
    }
    const duplicate = this.tenants.some(
      (t) =>
        t.organisationId === input.organisationId &&
        t.email.toLowerCase() === input.email.trim().toLowerCase()
    );
    if (duplicate) {
      throw new Error('A tenant with this email already exists in this organisation.');
    }

    const tenant: TenantProfile = {
      id: makeDemoId('ten'),
      organisationId: input.organisationId,
      unitId: input.unitId,
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      nationalIdMasked: input.nationalIdMasked?.trim() || undefined,
      emergencyContact: input.emergencyContact?.trim() || undefined,
      leaseStart: input.leaseStart,
      leaseEnd: input.leaseEnd,
      accessStatus: input.accessStatus,
    };
    this.tenants.unshift(tenant);

    if (input.unitId) {
      const unitIdx = this.units.findIndex(
        (u) => u.id === input.unitId && u.organisationId === input.organisationId
      );
      if (unitIdx !== -1) {
        this.units[unitIdx] = {
          ...this.units[unitIdx],
          occupancyStatus: 'occupied',
          tenantName: tenant.fullName,
          leaseStart: tenant.leaseStart,
          leaseEnd: tenant.leaseEnd,
        };
      }
    }
    return tenant;
  }

  updateTenant(input: UpdateTenantInput): TenantProfile {
    if (input.leaseStart && input.leaseEnd && input.leaseEnd < input.leaseStart) {
      throw new Error('Lease end date cannot precede lease start date.');
    }
    const idx = this.tenants.findIndex(
      (t) => t.id === input.id && t.organisationId === input.organisationId
    );
    if (idx === -1) throw new Error('Tenant profile not found in organisation.');

    const updated: TenantProfile = {
      ...this.tenants[idx],
      fullName: input.fullName?.trim() || this.tenants[idx].fullName,
      phone: input.phone !== undefined ? input.phone.trim() : this.tenants[idx].phone,
      emergencyContact:
        input.emergencyContact !== undefined
          ? input.emergencyContact.trim() || undefined
          : this.tenants[idx].emergencyContact,
      leaseStart: input.leaseStart !== undefined ? input.leaseStart : this.tenants[idx].leaseStart,
      leaseEnd: input.leaseEnd !== undefined ? input.leaseEnd : this.tenants[idx].leaseEnd,
      accessStatus: input.accessStatus ?? this.tenants[idx].accessStatus,
    };
    this.tenants[idx] = updated;

    if (updated.unitId) {
      const unitIdx = this.units.findIndex((u) => u.id === updated.unitId);
      if (unitIdx !== -1) {
        this.units[unitIdx] = {
          ...this.units[unitIdx],
          tenantName: updated.fullName,
          leaseStart: updated.leaseStart,
          leaseEnd: updated.leaseEnd,
        };
      }
    }
    return updated;
  }

  transferTenantUnit(input: TransferTenantInput): TenantProfile {
    const tIdx = this.tenants.findIndex(
      (t) => t.id === input.tenantProfileId && t.organisationId === input.organisationId
    );
    if (tIdx === -1) {
      throw new Error('Tenant profile not found in this organisation.');
    }
    const targetIdx = this.units.findIndex(
      (u) => u.id === input.targetUnitId && u.organisationId === input.organisationId
    );
    if (targetIdx === -1) {
      throw new Error('Target unit does not exist within your organisation scope.');
    }

    const tenant = this.tenants[tIdx];
    const previousUnitId = tenant.unitId;

    if (previousUnitId && previousUnitId !== input.targetUnitId) {
      const prevIdx = this.units.findIndex(
        (u) => u.id === previousUnitId && u.organisationId === input.organisationId
      );
      if (prevIdx !== -1) {
        this.units[prevIdx] = {
          ...this.units[prevIdx],
          occupancyStatus: 'vacant',
          tenantName: null,
          leaseStart: null,
          leaseEnd: null,
          householdMembers: 0,
        };
      }
    }

    const nextLeaseStart =
      input.leaseStart !== undefined ? input.leaseStart : tenant.leaseStart;
    const nextLeaseEnd = input.leaseEnd !== undefined ? input.leaseEnd : tenant.leaseEnd;
    if (nextLeaseStart && nextLeaseEnd && nextLeaseEnd < nextLeaseStart) {
      throw new Error('Lease end date cannot precede lease start date.');
    }

    const updatedTenant: TenantProfile = {
      ...tenant,
      unitId: input.targetUnitId,
      leaseStart: nextLeaseStart,
      leaseEnd: nextLeaseEnd,
    };
    this.tenants[tIdx] = updatedTenant;

    this.householdMembers = this.householdMembers.map((h) =>
      h.tenantProfileId === tenant.id && h.organisationId === input.organisationId
        ? { ...h, unitId: input.targetUnitId }
        : h
    );

    const movedMembers = this.householdMembers.filter(
      (h) => h.unitId === input.targetUnitId && h.organisationId === input.organisationId
    ).length;

    this.units[targetIdx] = {
      ...this.units[targetIdx],
      occupancyStatus: 'occupied',
      tenantName: updatedTenant.fullName,
      leaseStart: updatedTenant.leaseStart,
      leaseEnd: updatedTenant.leaseEnd,
      householdMembers: movedMembers,
    };

    return updatedTenant;
  }

  createInvitation(input: CreateInvitationInput): TenantInvitation {
    const unitExists = this.units.some(
      (u) => u.id === input.unitId && u.organisationId === input.organisationId
    );
    if (!unitExists) {
      throw new Error('Invitation unit does not belong to this organisation.');
    }
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const invite: TenantInvitation = {
      id: makeDemoId('inv'),
      organisationId: input.organisationId,
      unitId: input.unitId,
      tenantProfileId: input.tenantProfileId ?? null,
      email: input.email.trim().toLowerCase(),
      fullName: input.fullName.trim(),
      inviteCode: `MVD-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      status: 'pending',
      expiresAt: expires,
    };
    this.invitations.unshift(invite);
    return invite;
  }

  updateInvitationStatus(input: UpdateInvitationStatusInput): TenantInvitation {
    const idx = this.invitations.findIndex(
      (i) => i.id === input.id && i.organisationId === input.organisationId
    );
    if (idx === -1) throw new Error('Invitation not found.');
    this.invitations[idx] = { ...this.invitations[idx], status: input.status };
    return this.invitations[idx];
  }

  addHouseholdMember(input: AddHouseholdMemberInput): HouseholdMember {
    const tenantExists = this.tenants.some(
      (t) => t.id === input.tenantProfileId && t.organisationId === input.organisationId
    );
    const unitExists = this.units.some(
      (u) => u.id === input.unitId && u.organisationId === input.organisationId
    );
    if (!tenantExists || !unitExists) {
      throw new Error('Tenant profile and unit must belong to the same organisation.');
    }
    const member: HouseholdMember = {
      id: makeDemoId('hh'),
      organisationId: input.organisationId,
      tenantProfileId: input.tenantProfileId,
      unitId: input.unitId,
      fullName: input.fullName.trim(),
      relationship: input.relationship.trim(),
      phone: input.phone.trim(),
      accessStatus: input.accessStatus ?? 'active',
    };
    this.householdMembers.push(member);
    return member;
  }

  removeHouseholdMember(id: string, organisationId: string): void {
    const idx = this.householdMembers.findIndex(
      (h) => h.id === id && h.organisationId === organisationId
    );
    if (idx === -1) throw new Error('Household member not found in organisation.');
    this.householdMembers.splice(idx, 1);
  }

  registerDemoStaff(input: RegisterStaffInput): StaffMember {
    if (input.role === 'super_admin') {
      throw new Error('Organisation portals cannot provision Super Admin accounts.');
    }
    const staff: StaffMember = {
      id: makeDemoId('stf'),
      organisationId: input.organisationId,
      userId: makeDemoId('usr'),
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      status: 'active',
    };
    this.staffMembers.unshift(staff);
    return staff;
  }

  updateStaffRole(input: UpdateStaffRoleInput): StaffMember {
    if (input.role === 'super_admin') {
      throw new Error('Super Admin role cannot be assigned inside an organisation.');
    }
    const idx = this.staffMembers.findIndex(
      (s) => s.id === input.membershipId && s.organisationId === input.organisationId
    );
    if (idx === -1) throw new Error('Staff membership not found in organisation.');
    this.staffMembers[idx] = {
      ...this.staffMembers[idx],
      role: input.role,
      status: input.status ?? this.staffMembers[idx].status,
    };
    return this.staffMembers[idx];
  }
}

export const demoPropertyStore = new DemoPropertyStore();

async function apiRequest<T>(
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

export async function fetchPropertyWorkspace(
  auth: ServiceAuthContext,
  organisationId: string
): Promise<PropertyWorkspaceData> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return apiRequest<PropertyWorkspaceData>(
      `/api/property/workspace?organisationId=${encodeURIComponent(organisationId)}`,
      auth.accessToken
    );
  }
  return demoPropertyStore.getWorkspace(organisationId);
}

export async function updateOrganisation(
  auth: ServiceAuthContext,
  input: UpdateOrganisationInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest(`/api/property/organisation/${encodeURIComponent(input.organisationId)}`, auth.accessToken, {
      method: 'PATCH',
      body: JSON.stringify({
        name: input.name,
        primaryContact: input.primaryContact,
        primaryContactEmail: input.primaryContactEmail,
      }),
    });
    return;
  }
  demoPropertyStore.updateOrganisation(input);
}

export async function createEstate(
  auth: ServiceAuthContext,
  input: CreateEstateInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest('/api/property/estates', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoPropertyStore.createEstate(input);
}

export async function updateEstate(
  auth: ServiceAuthContext,
  input: UpdateEstateInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest(`/api/property/estates/${encodeURIComponent(input.id)}`, auth.accessToken, {
      method: 'PATCH',
      body: JSON.stringify({
        organisationId: input.organisationId,
        name: input.name,
        location: input.location,
        description: input.description,
      }),
    });
    return;
  }
  demoPropertyStore.updateEstate(input);
}

export async function createBuilding(
  auth: ServiceAuthContext,
  input: CreateBuildingInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest('/api/property/buildings', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoPropertyStore.createBuilding(input);
}

export async function updateBuilding(
  auth: ServiceAuthContext,
  input: UpdateBuildingInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest(`/api/property/buildings/${encodeURIComponent(input.id)}`, auth.accessToken, {
      method: 'PATCH',
      body: JSON.stringify({
        organisationId: input.organisationId,
        name: input.name,
        code: input.code,
      }),
    });
    return;
  }
  demoPropertyStore.updateBuilding(input);
}

export async function createFloor(
  auth: ServiceAuthContext,
  input: CreateFloorInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest('/api/property/floors', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoPropertyStore.createFloor(input);
}

export async function updateFloor(
  auth: ServiceAuthContext,
  input: UpdateFloorInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest(`/api/property/floors/${encodeURIComponent(input.id)}`, auth.accessToken, {
      method: 'PATCH',
      body: JSON.stringify({
        organisationId: input.organisationId,
        label: input.label,
        levelNumber: input.levelNumber,
      }),
    });
    return;
  }
  demoPropertyStore.updateFloor(input);
}

export async function createUnit(
  auth: ServiceAuthContext,
  input: CreateUnitInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest('/api/property/units', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoPropertyStore.createUnit(input);
}

export async function updateUnit(
  auth: ServiceAuthContext,
  input: UpdateUnitInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest(`/api/property/units/${encodeURIComponent(input.id)}`, auth.accessToken, {
      method: 'PATCH',
      body: JSON.stringify({
        organisationId: input.organisationId,
        unitCode: input.unitCode,
        unitType: input.unitType,
        occupancyStatus: input.occupancyStatus,
      }),
    });
    return;
  }
  demoPropertyStore.updateUnit(input);
}

export async function createAccessPoint(
  auth: ServiceAuthContext,
  input: CreateAccessPointInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest('/api/property/access-points', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoPropertyStore.createAccessPoint(input);
}

export async function registerTenant(
  auth: ServiceAuthContext,
  input: RegisterTenantInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest('/api/property/tenants', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoPropertyStore.registerTenant(input);
}

export async function updateTenant(
  auth: ServiceAuthContext,
  input: UpdateTenantInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest(`/api/property/tenants/${encodeURIComponent(input.id)}`, auth.accessToken, {
      method: 'PATCH',
      body: JSON.stringify({
        organisationId: input.organisationId,
        fullName: input.fullName,
        phone: input.phone,
        emergencyContact: input.emergencyContact,
        leaseStart: input.leaseStart,
        leaseEnd: input.leaseEnd,
        accessStatus: input.accessStatus,
      }),
    });
    return;
  }
  demoPropertyStore.updateTenant(input);
}

export async function transferTenantUnit(
  auth: ServiceAuthContext,
  input: TransferTenantInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest('/api/property/tenants/transfer', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoPropertyStore.transferTenantUnit(input);
}

export async function createInvitation(
  auth: ServiceAuthContext,
  input: CreateInvitationInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest('/api/property/invitations', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoPropertyStore.createInvitation(input);
}

export async function updateInvitationStatus(
  auth: ServiceAuthContext,
  input: UpdateInvitationStatusInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest(
      `/api/property/invitations/${encodeURIComponent(input.id)}`,
      auth.accessToken,
      {
        method: 'PATCH',
        body: JSON.stringify({
          organisationId: input.organisationId,
          status: input.status,
        }),
      }
    );
    return;
  }
  demoPropertyStore.updateInvitationStatus(input);
}

export async function addHouseholdMember(
  auth: ServiceAuthContext,
  input: AddHouseholdMemberInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest('/api/property/household-members', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoPropertyStore.addHouseholdMember(input);
}

export async function removeHouseholdMember(
  auth: ServiceAuthContext,
  id: string,
  organisationId: string
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest(
      `/api/property/household-members/${encodeURIComponent(id)}?organisationId=${encodeURIComponent(organisationId)}`,
      auth.accessToken,
      { method: 'DELETE' }
    );
    return;
  }
  demoPropertyStore.removeHouseholdMember(id, organisationId);
}

export async function registerStaffMember(
  auth: ServiceAuthContext,
  input: RegisterStaffInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest('/api/management/provision-member', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify({
        organisationId: input.organisationId,
        fullName: input.fullName,
        email: input.email,
        password: input.password,
        role: input.role,
      }),
    });
    return;
  }
  demoPropertyStore.registerDemoStaff(input);
}

export async function updateStaffMemberRole(
  auth: ServiceAuthContext,
  input: UpdateStaffRoleInput
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await apiRequest(
      `/api/property/staff/${encodeURIComponent(input.membershipId)}`,
      auth.accessToken,
      {
        method: 'PATCH',
        body: JSON.stringify({
          organisationId: input.organisationId,
          role: input.role,
          status: input.status,
        }),
      }
    );
    return;
  }
  demoPropertyStore.updateStaffRole(input);
}
