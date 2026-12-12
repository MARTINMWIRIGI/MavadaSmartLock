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
  | 'shared_entrance'
  | 'common_area';

export type OccupancyStatus = 'vacant' | 'occupied' | 'reserved' | 'maintenance';
export type TenantAccessStatus = 'active' | 'suspended' | 'revoked';
export type InvitationStatus = 'pending' | 'accepted' | 'revoked' | 'expired';

export type ConnectivityStatus = 'online_simulated' | 'offline_simulated' | 'degraded_simulated';
export type LockPhysicalState = 'locked' | 'unlocked' | 'interlock_hold';
export type DoorSensorState = 'closed' | 'open' | 'unknown';
export type DeviceMaintenanceStatus =
  | 'operational'
  | 'maintenance_required'
  | 'under_maintenance'
  | 'faulty'
  | 'retired';
export type CommissioningStatus = 'pending_install' | 'commissioned' | 'decommissioned';

export type SimulatedDeviceEventType =
  | 'online'
  | 'offline'
  | 'low_battery'
  | 'door_opened'
  | 'door_closed'
  | 'access_granted'
  | 'access_denied'
  | 'tamper_alert'
  | 'device_fault';

export type DeviceEventType =
  | SimulatedDeviceEventType
  | 'device_registered'
  | 'device_assigned'
  | 'device_replaced'
  | 'firmware_updated'
  | 'maintenance_updated';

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
  unitLayout?: string;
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
  accessPointId: string | null;
  accessPointName: string;
  organisationId: string;
  estateId?: string | null;
  estateName: string;
  locationLabel: string;
  deviceType: DeviceType;
  modelName?: string;
  connectivity: ConnectivityStatus;
  transportMode:
    | '4G LTE eSIM (Planned — Simulated)'
    | '4G LTE eSIM (Planned)'
    | 'Wi-Fi Bridge (Simulated)'
    | 'Wi-Fi Bridge'
    | 'Gate Controller (Simulated)'
    | 'Gate Controller';
  supportsBattery?: boolean;
  batteryPercent: number | null;
  firmwareVersion: string;
  installedAt: string;
  installerName?: string;
  installationNotes?: string;
  lastCommunication: string;
  physicalState: LockPhysicalState;
  doorSensorState?: DoorSensorState;
  maintenanceStatus?: DeviceMaintenanceStatus;
  commissioningStatus?: CommissioningStatus;
  replacedByDeviceId?: string | null;
  supportsBiometricLocalOnly: boolean;
  hasDoorSensor: boolean;
  hasTamperSensor: boolean;
  supportsSafetyInterlock?: boolean;
  isSimulated: true;
  simulationTag: 'SIMULATED';
}

export interface DeviceEventRecord {
  id: string;
  organisationId: string;
  deviceId: string;
  deviceCode: string;
  accessPointId?: string | null;
  accessPointName?: string;
  eventType: DeviceEventType;
  severity: 'info' | 'warning' | 'critical';
  summary: string;
  protocolAdapter: string;
  isSimulated: true;
  simulationLabel: 'SIMULATED';
  occurredAt: string;
}

export interface DeviceWorkspaceData {
  devices: SmartLockDevice[];
  events: DeviceEventRecord[];
  accessPoints: AccessPoint[];
  estates: Estate[];
  organisations: Organisation[];
}

export interface AccessHistoryRecord {
  id: string;
  timestamp: string;
  actorName: string;
  actorType: 'Tenant' | 'Visitor' | 'Estate Staff' | 'Simulator';
  accessPointName: string;
  deviceId: string;
  outcome:
    | 'Physically Verified'
    | 'Physically Verified (Simulated)'
    | 'Blocked by Safety Interlock'
    | 'Command Rejected';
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

export type VisitorInvitationStatus = 'active' | 'expired' | 'revoked';

export interface VisitorInvitationRecord {
  id: string;
  organisationId: string;
  estateId: string;
  unitId: string;
  tenantProfileId: string;
  visitorName: string;
  visitorPhone: string;
  visitorEmail?: string;
  permittedAccessPointIds: string[];
  accessPointLabel: string;
  pinCode: string;
  validFrom: string;
  validUntil: string;
  status: VisitorInvitationStatus;
  notes?: string;
  revokedAt?: string | null;
  createdAt: string;
}

export interface VisitorAccessEvent {
  id: string;
  organisationId: string;
  unitId: string;
  tenantProfileId?: string | null;
  invitationId?: string | null;
  accessPointId?: string | null;
  accessPointName: string;
  actorName: string;
  actorType: 'Tenant' | 'Visitor' | 'Estate Staff' | 'Simulator';
  outcome: string;
  method: string;
  isSimulated: true;
  occurredAt: string;
}

export interface TenantRequestRecord {
  id: string;
  organisationId: string;
  unitId: string;
  tenantProfileId: string;
  requestType: 'maintenance' | 'support';
  category: string;
  subject: string;
  details: string;
  priority: 'normal' | 'urgent';
  status: 'open' | 'in_review' | 'resolved';
  createdAt: string;
}

export interface TenantNotificationRecord {
  id: string;
  organisationId: string;
  tenantProfileId: string;
  title: string;
  message: string;
  category: 'visitor' | 'access' | 'maintenance' | 'support' | 'lease' | 'system';
  isRead: boolean;
  createdAt: string;
}

export interface TenantWorkspaceData {
  profile: TenantProfile;
  organisation: {
    id: string;
    name: string;
    primaryContact: string;
    primaryContactEmail?: string;
  };
  estate: Estate | null;
  building: BuildingBlock | null;
  floor: FloorLevel | null;
  unit: PropertyUnit | null;
  accessPoints: AccessPoint[];
  assignedDevices: SmartLockDevice[];
  householdMembers: HouseholdMember[];
  visitorInvitations: VisitorInvitationRecord[];
  accessHistory: VisitorAccessEvent[];
  requests: TenantRequestRecord[];
  notifications: TenantNotificationRecord[];
}

// ============================================================================
// STAGE 6: SOFTWARE ACCESS MANAGEMENT, SECURITY FOUNDATION & SIGNED COMMANDS
// ============================================================================

export type AccessSubjectType = 'tenant' | 'staff' | 'visitor';
export type AccessPermissionScope = 'unit' | 'access_point' | 'device' | 'estate';
export type AccessPermissionLevel =
  | 'entry'
  | 'schedule_limited'
  | 'supervisory'
  | 'emergency_override';
export type PermissionRecordStatus = 'active' | 'suspended' | 'revoked' | 'expired';

export interface AccessPermissionRule {
  id: string;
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
  status: PermissionRecordStatus;
  grantedBy: string;
  reason?: string;
  validFrom?: string | null;
  validUntil?: string | null;
  createdAt: string;
}

export interface UserDeviceAssignment {
  id: string;
  organisationId: string;
  subjectType: AccessSubjectType;
  subjectRef: string;
  subjectName: string;
  subjectRole: string;
  deviceId: string;
  accessPointId?: string | null;
  accessPointName: string;
  status: 'active' | 'suspended' | 'revoked';
  assignedBy: string;
  validUntil?: string | null;
  createdAt: string;
}

export interface PermissionChangeRecord {
  id: string;
  organisationId: string;
  targetType:
    | 'access_permission'
    | 'device_assignment'
    | 'tenant_access_status'
    | 'staff_permission'
    | 'visitor_permission';
  targetId: string;
  subjectName: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  previousState: Record<string, unknown>;
  newState: Record<string, unknown>;
  reason?: string;
  createdAt: string;
}

export type AccessEventCategory =
  | 'access_granted'
  | 'access_denied'
  | 'failed_access'
  | 'tamper_alert'
  | 'remote_command'
  | 'emergency_access';

export type AccessEventOutcome =
  | 'granted'
  | 'denied'
  | 'failed'
  | 'blocked_interlock'
  | 'expired'
  | 'tamper_detected';

export interface UnifiedAccessEvent {
  id: string;
  organisationId: string;
  estateId?: string | null;
  unitId?: string | null;
  accessPointId?: string | null;
  accessPointName: string;
  deviceId: string;
  actorName: string;
  actorType: 'Tenant' | 'Staff' | 'Visitor' | 'Emergency' | 'Simulator';
  eventCategory: AccessEventCategory;
  outcome: AccessEventOutcome;
  method: string;
  failureReason?: string;
  isSimulated: true;
  simulationLabel: 'SIMULATED';
  occurredAt: string;
}

export type IncidentType =
  | 'tamper_alert'
  | 'failed_access_burst'
  | 'interlock_fault'
  | 'offline_device'
  | 'replay_attempt'
  | 'emergency_override';

export interface SecurityIncidentRecord {
  id: string;
  organisationId: string;
  estateName: string;
  deviceId: string;
  accessEventId?: string | null;
  incidentType: IncidentType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  summary: string;
  status: 'open' | 'investigating' | 'resolved';
  assignedTo?: string;
  resolutionNotes?: string;
  isSimulated: true;
  createdAt: string;
}

export type EmergencyRequestStatus =
  | 'requested'
  | 'authorised'
  | 'denied'
  | 'active'
  | 'expired'
  | 'revoked';

export interface EmergencyAccessRequestRecord {
  id: string;
  organisationId: string;
  estateName: string;
  accessPointId?: string | null;
  accessPointName: string;
  deviceId: string;
  requestedByName: string;
  requestedByRole: string;
  incidentReference?: string;
  justification: string;
  status: EmergencyRequestStatus;
  authorisedByName?: string | null;
  authorisedAt?: string | null;
  expiresAt?: string | null;
  isSimulated: true;
  createdAt: string;
}

export type RemoteCommandLifecycleState =
  | 'requested'
  | 'authorised'
  | 'sent'
  | 'acknowledged'
  | 'physically_confirmed'
  | 'failed'
  | 'expired';

export interface RemoteAccessCommandRecord {
  id: string;
  organisationId: string;
  deviceId: string;
  deviceSerial: string;
  deviceKeyId: string;
  accessPointName: string;
  actorName: string;
  actorRole: string;
  commandAction: 'unlock' | 'lock' | 'emergency_unlock' | 'status_probe';
  lifecycleState: RemoteCommandLifecycleState;
  nonce: string;
  signatureAlgorithm: string;
  commandSignature: string;
  issuedAt: string;
  expiresAt: string;
  acknowledgedAt?: string | null;
  physicallyConfirmedAt?: string | null;
  failureReason?: string | null;
  isSimulated: true;
  simulationLabel: 'SIMULATED';
}

export interface AccessSecurityWorkspaceData {
  permissions: AccessPermissionRule[];
  deviceAssignments: UserDeviceAssignment[];
  permissionHistory: PermissionChangeRecord[];
  accessEvents: UnifiedAccessEvent[];
  incidents: SecurityIncidentRecord[];
  emergencyRequests: EmergencyAccessRequestRecord[];
  remoteCommands: RemoteAccessCommandRecord[];
  auditLogs: AuditLogEntry[];
  devices: SmartLockDevice[];
  tenants: TenantProfile[];
  staffMembers: StaffMember[];
  visitorInvitations: VisitorInvitationRecord[];
  accessPoints: AccessPoint[];
  organisations: Organisation[];
}

// ============================================================================
// STAGE 7: COMMERCIAL BILLING, OPERATIONAL REPORTS & IN-APP NOTIFICATIONS
// ============================================================================

export type BillingCycle = 'monthly' | 'annual';
export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'suspended' | 'cancelled';

export interface SubscriptionPlanRecord {
  id: string;
  code: string;
  name: string;
  targetAudience: string;
  billingCycle: BillingCycle;
  baseMonthlyFeeKes: number;
  perLockFeeKes: number;
  includedLocks: number;
  maxLocks: number;
  features: string[];
  isActive: boolean;
}

export interface CustomerSubscriptionRecord {
  id: string;
  organisationId: string;
  organisationName: string;
  planId: string;
  planName: string;
  status: SubscriptionStatus;
  contractedLockQuantity: number;
  activeLockQuantity: number;
  customRateKes?: number | null;
  billingCycle: BillingCycle;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  nextBillingDate: string;
  notes?: string;
}

export interface LockQuantityRecord {
  id: string;
  organisationId: string;
  organisationName: string;
  subscriptionId: string;
  previousQuantity: number;
  newQuantity: number;
  activeInstalledLocks: number;
  changeReason: string;
  recordedBy: string;
  effectiveDate: string;
  createdAt: string;
}

export type CommercialInvoiceStatus =
  | 'draft'
  | 'issued'
  | 'partially_paid'
  | 'paid'
  | 'overdue'
  | 'void';

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitPriceKes: number;
  totalKes: number;
}

export interface CommercialInvoiceRecord {
  id: string;
  invoiceNumber: string;
  organisationId: string;
  organisationName: string;
  subscriptionId: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  dueDate: string;
  lockQuantityBilled: number;
  subtotalKes: number;
  taxKes: number;
  totalAmountKes: number;
  amountVerifiedPaidKes: number;
  status: CommercialInvoiceStatus;
  lineItems: InvoiceLineItem[];
  notes?: string;
  issuedBy: string;
  createdAt: string;
}

export type PaymentChannel =
  | 'bank_transfer_manual'
  | 'eft_manual'
  | 'cheque_manual'
  | 'future_mpesa_c2b'
  | 'future_mpesa_stk';

export type PaymentRecordState =
  | 'recorded_unverified'
  | 'pending_callback'
  | 'verified_successful'
  | 'failed_callback'
  | 'reversed';

export type PaymentVerificationSource =
  | 'none'
  | 'manual_finance_reconciliation'
  | 'future_mpesa_callback_pending'
  | 'verified_gateway_callback';

export interface PaymentRecord {
  id: string;
  organisationId: string;
  organisationName: string;
  invoiceId: string;
  invoiceNumber: string;
  paymentReference: string;
  paymentChannel: PaymentChannel;
  amountKes: number;
  paymentState: PaymentRecordState;
  recordedBy: string;
  recordedAt: string;
  verificationSource: PaymentVerificationSource;
  gatewayTransactionId?: string | null;
  callbackVerifiedAt?: string | null;
  notes?: string;
}

export interface CommercialSummaryMetrics {
  totalInvoicedKes: number;
  verifiedCollectedKes: number;
  recordedUnverifiedKes: number;
  pendingCallbackKes: number;
  outstandingBalanceKes: number;
  activeSubscriptions: number;
  contractedLocksTotal: number;
  installedLocksTotal: number;
}

export interface CommercialWorkspaceData {
  plans: SubscriptionPlanRecord[];
  subscriptions: CustomerSubscriptionRecord[];
  lockQuantityHistory: LockQuantityRecord[];
  invoices: CommercialInvoiceRecord[];
  payments: PaymentRecord[];
  summary: CommercialSummaryMetrics;
  organisations: Organisation[];
}

export type ReportCategoryTab =
  | 'revenue'
  | 'devices'
  | 'occupancy'
  | 'access_history'
  | 'visitors'
  | 'security_incidents'
  | 'maintenance';

export interface OperationalReportFilter {
  organisationId?: string;
  startDate: string;
  endDate: string;
  search?: string;
  statusFilter?: string;
}

export interface RevenueReportRow {
  organisationId: string;
  organisationName: string;
  planName: string;
  subscriptionStatus: SubscriptionStatus;
  invoiceCount: number;
  totalInvoicedKes: number;
  verifiedRevenueKes: number;
  recordedUnverifiedKes: number;
  outstandingBalanceKes: number;
}

export interface OccupancyReportRow {
  organisationId: string;
  organisationName: string;
  estateId: string;
  estateName: string;
  buildingCount: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  reservedUnits: number;
  maintenanceUnits: number;
  occupancyRatePct: number;
}

export interface MaintenanceReportRow {
  id: string;
  sourceType: 'resident_request' | 'device_health';
  organisationId: string;
  organisationName: string;
  locationLabel: string;
  subject: string;
  priority: string;
  status: string;
  reportedAt: string;
}

export interface OperationalReportsBundle {
  revenueRows: RevenueReportRow[];
  deviceRows: SmartLockDevice[];
  occupancyRows: OccupancyReportRow[];
  accessRows: UnifiedAccessEvent[];
  visitorInvitations: VisitorInvitationRecord[];
  visitorEvents: VisitorAccessEvent[];
  incidentRows: SecurityIncidentRecord[];
  maintenanceRows: MaintenanceReportRow[];
  auditLogs: AuditLogEntry[];
  organisations: Organisation[];
}

export type NotificationCategory =
  | 'billing'
  | 'device'
  | 'security'
  | 'access'
  | 'visitor'
  | 'maintenance'
  | 'system';

export interface InAppNotificationItem {
  id: string;
  organisationId: string | null;
  recipientEmail: string | null;
  portalScope: PortalSlug | 'all';
  category: NotificationCategory;
  severity: 'info' | 'warning' | 'alert';
  title: string;
  message: string;
  actionTab?: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationPreferenceRecord {
  userEmail: string;
  organisationId: string | null;
  portalScope: PortalSlug;
  inAppEnabled: boolean;
  emailDigestEnabled: boolean;
  smsAlertsFutureEnabled: boolean;
  categories: Record<NotificationCategory, boolean>;
  quietHoursStart: string;
  quietHoursEnd: string;
  updatedAt: string;
}



