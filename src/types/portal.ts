export type AppRole =
  | 'super_admin'
  | 'org_owner'
  | 'estate_manager'
  | 'property_manager'
  | 'caretaker'
  | 'security_officer'
  | 'accountant'
  | 'maintenance_technician'
  | 'tenant';

export type PortalRole = AppRole;
export type PortalSlug = 'admin' | 'management' | 'tenant';

export interface RoleDefinition {
  key: AppRole;
  label: string;
  portal: PortalSlug;
  isPlatformWide: boolean;
  description: string;
  defaultPermissions: string[];
}

export const ROLE_DEFINITIONS: Record<AppRole, RoleDefinition> = {
  super_admin: {
    key: 'super_admin',
    label: 'Mavada Super Admin',
    portal: 'admin',
    isPlatformWide: true,
    description: 'Platform-wide governance for Mavada Technologies.',
    defaultPermissions: [
      'platform:manage_all',
      'organisations:create',
      'accounts:provision_any',
      'devices:simulate',
      'audit:read_global',
    ],
  },
  org_owner: {
    key: 'org_owner',
    label: 'Organisation Owner',
    portal: 'management',
    isPlatformWide: false,
    description: 'Full administrative control inside assigned organisation.',
    defaultPermissions: [
      'org:manage',
      'members:provision_org',
      'estates:manage',
      'tenants:manage',
      'devices:view',
      'billing:view',
      'security:manage',
      'audit:read_org',
    ],
  },
  estate_manager: {
    key: 'estate_manager',
    label: 'Estate Manager',
    portal: 'management',
    isPlatformWide: false,
    description: 'Oversees estate operations, staff provisioning, devices, and security.',
    defaultPermissions: [
      'members:provision_staff',
      'estates:manage',
      'tenants:manage',
      'devices:view',
      'security:manage',
      'audit:read_org',
    ],
  },
  property_manager: {
    key: 'property_manager',
    label: 'Property Manager',
    portal: 'management',
    isPlatformWide: false,
    description: 'Manages buildings, units, tenant leases, and visitor passes.',
    defaultPermissions: ['estates:view', 'tenants:manage', 'visitors:manage', 'devices:view'],
  },
  caretaker: {
    key: 'caretaker',
    label: 'Caretaker',
    portal: 'management',
    isPlatformWide: false,
    description: 'On-site operations, unit handovers, and visitor check-ins.',
    defaultPermissions: ['estates:view', 'visitors:manage', 'maintenance:manage'],
  },
  security_officer: {
    key: 'security_officer',
    label: 'Security Officer',
    portal: 'management',
    isPlatformWide: false,
    description: 'Monitors gatehouse entries, visitor logs, and security incidents.',
    defaultPermissions: ['visitors:manage', 'security:manage', 'audit:read_org'],
  },
  accountant: {
    key: 'accountant',
    label: 'Accountant',
    portal: 'management',
    isPlatformWide: false,
    description: 'Reviews lease billing records and financial ledgers.',
    defaultPermissions: ['billing:view', 'tenants:view_leases'],
  },
  maintenance_technician: {
    key: 'maintenance_technician',
    label: 'Maintenance Technician',
    portal: 'management',
    isPlatformWide: false,
    description: 'Handles lock health checks and maintenance service requests.',
    defaultPermissions: ['devices:view', 'maintenance:manage'],
  },
  tenant: {
    key: 'tenant',
    label: 'Tenant',
    portal: 'tenant',
    isPlatformWide: false,
    description: 'Resident access to assigned locks, visitor passes, and unit history.',
    defaultPermissions: [
      'tenant:locks_view',
      'tenant:visitors_manage',
      'tenant:history_view',
      'tenant:maintenance_submit',
    ],
  },
};

export const MANAGEMENT_ROLES: AppRole[] = [
  'org_owner',
  'estate_manager',
  'property_manager',
  'caretaker',
  'security_officer',
  'accountant',
  'maintenance_technician',
];

export interface OrganisationMembership {
  id: string;
  organisationId: string;
  organisationName: string;
  role: AppRole;
  status: 'active' | 'invited' | 'suspended';
}

export interface AuthenticatedUser {
  id: string;
  fullName: string;
  email: string;
  role: AppRole;
  portal: PortalSlug;
  isSuperAdmin: boolean;
  title: string;
  organisationId?: string;
  organisationName?: string;
  memberships: OrganisationMembership[];
  permissions: string[];
  unitId?: string;
  authMode: 'supabase' | 'demo_fallback';
}

export type DemoUser = AuthenticatedUser;

export interface AuditLogEntry {
  id: string;
  actorUserId: string | null;
  actorEmail: string | null;
  actorRole: string;
  organisationId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export type DeviceType =
  | 'apartment_door'
  | 'office_door'
  | 'estate_gate'
  | 'pedestrian_gate'
  | 'shared_entrance';

export type OccupancyStatus = 'vacant' | 'occupied' | 'reserved' | 'maintenance';
export type TenantAccessStatus = 'active' | 'suspended' | 'revoked';
export type InvitationStatus = 'pending' | 'accepted' | 'revoked' | 'expired';

export type ConnectivityStatus = 'online_simulated' | 'offline_simulated' | 'degraded_simulated';
export type LockPhysicalState = 'locked' | 'unlocked' | 'interlock_hold';
export type LockCommandPhase =
  | 'idle'
  | 'submitted'
  | 'accepted'
  | 'physically_verified'
  | 'blocked_interlock';

export interface Organisation {
  id: string;
  name: string;
  slug: string;
  planTier: string;
  estateCount: number;
  unitCount: number;
  deviceCount: number;
  status: string;
  primaryContact: string;
  primaryContactEmail?: string;
}

export interface Estate {
  id: string;
  organisationId: string;
  name: string;
  location: string;
  description?: string;
  buildingCount: number;
  unitCount: number;
  occupiedUnits: number;
}

export interface BuildingBlock {
  id: string;
  organisationId: string;
  estateId: string;
  name: string;
  code?: string;
  floors: number;
  units: number;
}

export interface FloorLevel {
  id: string;
  organisationId: string;
  estateId: string;
  buildingId: string;
  label: string;
  levelNumber: number;
}

export interface PropertyUnit {
  id: string;
  organisationId: string;
  estateId: string;
  buildingId: string;
  floorId: string;
  unitCode: string;
  unitType: 'Residential Apartment' | 'Commercial Office';
  occupancyStatus: OccupancyStatus;
  tenantName: string | null;
  leaseStart: string | null;
  leaseEnd: string | null;
  householdMembers: number;
}

export interface AccessPoint {
  id: string;
  organisationId: string;
  estateId: string;
  buildingId?: string;
  floorId?: string;
  unitId?: string;
  name: string;
  deviceType: DeviceType;
  requiresSafetyInterlock: boolean;
}

export interface TenantProfile {
  id: string;
  organisationId: string;
  userId?: string | null;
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

export interface TenantInvitation {
  id: string;
  organisationId: string;
  unitId: string;
  tenantProfileId?: string | null;
  email: string;
  fullName: string;
  inviteCode: string;
  status: InvitationStatus;
  expiresAt: string;
}

export interface HouseholdMember {
  id: string;
  organisationId: string;
  tenantProfileId: string;
  unitId: string;
  fullName: string;
  relationship: string;
  phone: string;
  accessStatus: TenantAccessStatus;
}

export interface StaffMember {
  id: string;
  organisationId: string;
  userId: string;
  fullName: string;
  email: string;
  role: AppRole;
  status: 'active' | 'invited' | 'suspended';
}

export interface PropertyWorkspaceData {
  organisation: Organisation;
  estates: Estate[];
  buildings: BuildingBlock[];
  floors: FloorLevel[];
  units: PropertyUnit[];
  accessPoints: AccessPoint[];
  tenants: TenantProfile[];
  invitations: TenantInvitation[];
  householdMembers: HouseholdMember[];
  staffMembers: StaffMember[];
}

export interface SmartLockDevice {
  id: string;
  serialNumber: string;
  accessPointId: string;
  accessPointName: string;
  organisationId: string;
  estateName: string;
  locationLabel: string;
  deviceType: DeviceType;
  connectivity: ConnectivityStatus;
  transportMode: '4G LTE eSIM (Planned)' | 'Wi-Fi Bridge (Simulated)' | 'Gate Controller (Simulated)';
  batteryPercent: number | null;
  firmwareVersion: string;
  installedAt: string;
  lastCommunication: string;
  physicalState: LockPhysicalState;
  supportsBiometricLocalOnly: boolean;
  hasDoorSensor: boolean;
  hasTamperSensor: boolean;
  isSimulated: true;
  simulationTag: 'SIMULATED';
}

export interface AccessHistoryRecord {
  id: string;
  timestamp: string;
  actorName: string;
  actorType: 'Tenant' | 'Visitor' | 'Estate Staff' | 'Simulator';
  accessPointName: string;
  deviceId: string;
  outcome: 'Physically Verified (Simulated)' | 'Blocked by Safety Interlock' | 'Command Rejected';
  method: string;
}

export interface SecurityIncident {
  id: string;
  timestamp: string;
  severity: 'High' | 'Medium' | 'Low';
  organisationName: string;
  estateName: string;
  deviceId: string;
  summary: string;
  status: 'Open' | 'Investigating' | 'Resolved';
}

export interface VisitorPass {
  id: string;
  visitorName: string;
  phoneMasked: string;
  unitCode: string;
  accessScope: string;
  validFrom: string;
  validUntil: string;
  pinCodeDemo: string;
  status: 'Scheduled (Demo)' | 'Checked In (Demo)' | 'Expired (Demo)';
}

export interface DemoInvoiceRecord {
  id: string;
  organisationName: string;
  billingPeriod: string;
  amountKes: number;
  status: 'Demo Record — Unpaid' | 'Demo Record — Paid';
  note: string;
}

export interface SupportTicket {
  id: string;
  organisationName: string;
  requesterName: string;
  subject: string;
  priority: 'Urgent' | 'Normal';
  status: 'Open' | 'In Review';
  createdAt: string;
}
