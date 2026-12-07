import { ROLE_DEFINITIONS } from '../types/portal.ts';
import type { AppRole, PortalSlug } from '../types/portal.ts';

export const ALL_ROLES: readonly AppRole[] = [
  'super_admin',
  'org_owner',
  'estate_manager',
  'property_manager',
  'caretaker',
  'security_officer',
  'accountant',
  'maintenance_technician',
  'tenant',
] as const;

export const ORG_STAFF_AND_TENANT_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'property_manager',
  'caretaker',
  'security_officer',
  'accountant',
  'maintenance_technician',
  'tenant',
] as const;

export const ESTATE_MANAGER_ASSIGNABLE_ROLES: readonly AppRole[] = [
  'property_manager',
  'caretaker',
  'security_officer',
  'accountant',
  'maintenance_technician',
  'tenant',
] as const;

export function resolvePortalForRole(role: AppRole): PortalSlug {
  return ROLE_DEFINITIONS[role].portal;
}

export function canRoleAccessPortal(role: AppRole, portal: PortalSlug): boolean {
  return ROLE_DEFINITIONS[role].portal === portal;
}

export function canProvisionRole(
  actorIsSuperAdmin: boolean,
  actorOrgRole: AppRole | null,
  targetRole: AppRole
): boolean {
  if (actorIsSuperAdmin) {
    return ALL_ROLES.includes(targetRole);
  }
  if (targetRole === 'super_admin') {
    return false;
  }
  if (actorOrgRole === 'org_owner') {
    return ORG_STAFF_AND_TENANT_ROLES.includes(targetRole);
  }
  if (actorOrgRole === 'estate_manager') {
    return ESTATE_MANAGER_ASSIGNABLE_ROLES.includes(targetRole);
  }
  return false;
}

export function canPublicSignupAssignRole(requestedRole?: string): boolean {
  // Public registration can ONLY create Tenant accounts, never Super Admin or org staff.
  return !requestedRole || requestedRole === 'tenant';
}
