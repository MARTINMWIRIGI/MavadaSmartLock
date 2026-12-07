import React, { useEffect, useState } from 'react';
import { Building2, UserPlus } from 'lucide-react';
import {
  registerStaffMember,
  ServiceAuthContext,
  updateOrganisation,
  updateStaffMemberRole,
} from '../../services/propertyService';
import {
  AppRole,
  AuditLogEntry,
  MANAGEMENT_ROLES,
  PropertyWorkspaceData,
  ROLE_DEFINITIONS,
  StaffMember,
} from '../../types/portal';
import { SectionCard } from '../ui/Card';
import { FormField, SelectInput, TextInput } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface StaffManagementViewProps {
  workspace: PropertyWorkspaceData;
  auditLogs: AuditLogEntry[];
  authCtx: ServiceAuthContext;
  currentRole: AppRole;
  canManageOrg: boolean;
  canProvisionStaff: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (payload: { tone: 'success' | 'info' | 'warning' | 'alert'; title: string; message?: string }) => void;
}

export const StaffManagementView: React.FC<StaffManagementViewProps> = ({
  workspace,
  auditLogs,
  authCtx,
  currentRole,
  canManageOrg,
  canProvisionStaff,
  onRefresh,
  onNotify,
}) => {
  const { organisation, staffMembers } = workspace;

  const [orgName, setOrgName] = useState(organisation.name);
  const [orgContact, setOrgContact] = useState(organisation.primaryContact);
  const [orgContactEmail, setOrgContactEmail] = useState(organisation.primaryContactEmail ?? '');
  const [savingOrg, setSavingOrg] = useState(false);

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<AppRole>('security_officer');
  const [savingStaff, setSavingStaff] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);

  useEffect(() => {
    setOrgName(organisation.name);
    setOrgContact(organisation.primaryContact);
    setOrgContactEmail(organisation.primaryContactEmail ?? '');
  }, [organisation.id, organisation.name, organisation.primaryContact, organisation.primaryContactEmail]);

  const assignableStaffRoles: AppRole[] =
    currentRole === 'org_owner' || currentRole === 'super_admin'
      ? MANAGEMENT_ROLES
      : MANAGEMENT_ROLES.filter((r) => r !== 'org_owner' && r !== 'estate_manager');

  const handleSaveOrganisation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (orgName.trim().length < 2) {
      onNotify({
        tone: 'warning',
        title: 'Invalid Organisation Name',
        message: 'Organisation name must be at least 2 characters.',
      });
      return;
    }
    setSavingOrg(true);
    try {
      await updateOrganisation(authCtx, {
        organisationId: organisation.id,
        name: orgName.trim(),
        primaryContact: orgContact.trim(),
        primaryContactEmail: orgContactEmail.trim(),
      });
      onNotify({
        tone: 'success',
        title: 'Organisation Details Updated',
        message: orgName.trim(),
      });
      await onRefresh();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Update Denied',
        message: err instanceof Error ? err.message : 'Unable to update organisation.',
      });
    } finally {
      setSavingOrg(false);
    }
  };

  const handleRegisterStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (staffName.trim().length < 2 || !staffEmail.includes('@') || staffPassword.length < 8) {
      setStaffError('Provide full name, valid email, and an 8+ character password.');
      return;
    }
    setStaffError(null);
    setSavingStaff(true);
    try {
      await registerStaffMember(authCtx, {
        organisationId: organisation.id,
        fullName: staffName.trim(),
        email: staffEmail.trim(),
        password: staffPassword,
        role: staffRole,
      });
      onNotify({
        tone: 'success',
        title: 'Staff Member Registered',
        message: `${staffName.trim()} assigned ${ROLE_DEFINITIONS[staffRole].label}.`,
      });
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
      setStaffModalOpen(false);
      await onRefresh();
    } catch (err) {
      setStaffError(err instanceof Error ? err.message : 'Unable to register staff member.');
    } finally {
      setSavingStaff(false);
    }
  };

  const handleRoleChange = async (member: StaffMember, nextRole: AppRole) => {
    try {
      await updateStaffMemberRole(authCtx, {
        membershipId: member.id,
        organisationId: organisation.id,
        role: nextRole,
        status: member.status,
      });
      onNotify({
        tone: 'success',
        title: 'Staff Role Updated',
        message: `${member.fullName} → ${ROLE_DEFINITIONS[nextRole].label}`,
      });
      await onRefresh();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Role Change Denied',
        message: err instanceof Error ? err.message : 'Insufficient permissions.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Organisation Management */}
        <div className="lg:col-span-5">
          <SectionCard
            title="Organisation Management"
            description="Primary landlord / estate management entity settings"
          >
            <form onSubmit={handleSaveOrganisation} className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Building2 className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span className="font-mono">{organisation.slug}</span>
                <span aria-hidden="true">·</span>
                <span>{organisation.planTier}</span>
              </div>
              <FormField id="org-name-edit" label="Organisation Name">
                <TextInput
                  id="org-name-edit"
                  value={orgName}
                  disabled={!canManageOrg}
                  onChange={(e) => setOrgName(e.target.value)}
                />
              </FormField>
              <FormField id="org-contact-edit" label="Primary Contact Name">
                <TextInput
                  id="org-contact-edit"
                  value={orgContact}
                  disabled={!canManageOrg}
                  onChange={(e) => setOrgContact(e.target.value)}
                />
              </FormField>
              <FormField id="org-email-edit" label="Primary Contact Email">
                <TextInput
                  id="org-email-edit"
                  type="email"
                  value={orgContactEmail}
                  disabled={!canManageOrg}
                  onChange={(e) => setOrgContactEmail(e.target.value)}
                />
              </FormField>
              {canManageOrg ? (
                <button
                  type="submit"
                  disabled={savingOrg}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
                >
                  {savingOrg ? 'Saving...' : 'Save Organisation Details'}
                </button>
              ) : (
                <p className="text-xs text-slate-500">
                  Only Organisation Owners can modify organisation metadata.
                </p>
              )}
            </form>
          </SectionCard>
        </div>

        {/* Staff Registration & Role Assignment */}
        <div className="lg:col-span-7">
          <SectionCard
            title="Staff Directory & Role Assignment"
            description={`Assign operational roles strictly within ${organisation.name}`}
            noPadding
            action={
              canProvisionStaff ? (
                <button
                  type="button"
                  onClick={() => {
                    setStaffError(null);
                    setStaffModalOpen(true);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Register Staff</span>
                </button>
              ) : undefined
            }
          >
            {staffMembers.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-slate-500">
                No staff accounts listed inside this organisation.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {staffMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{member.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {member.email} · Status: {member.status}
                      </p>
                    </div>
                    <div className="w-full sm:w-56">
                      <SelectInput
                        aria-label={`Assigned role for ${member.fullName}`}
                        value={member.role}
                        disabled={!canProvisionStaff}
                        onChange={(e) => void handleRoleChange(member, e.target.value as AppRole)}
                        className="min-h-[38px] text-xs"
                      >
                        {assignableStaffRoles.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_DEFINITIONS[r].label}
                          </option>
                        ))}
                      </SelectInput>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      {/* Organisation Audit Log */}
      <SectionCard
        title="Organisation Audit Log"
        description={`Immutable security & property events scoped to ${organisation.name}`}
        noPadding
      >
        <div className="divide-y divide-slate-100">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-col justify-between gap-1 px-5 py-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  {log.action} · <span className="font-normal text-slate-600">{log.targetType}</span>
                </p>
                <p className="text-xs text-slate-500">
                  {log.actorEmail ?? 'system'} ({log.actorRole})
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-500">{log.createdAt}</span>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Staff Registration Modal */}
      <Modal
        open={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
        title="Register Staff Member"
        subtitle={`Scoped to ${organisation.name} · Super Admin cannot be assigned`}
      >
        <form onSubmit={handleRegisterStaff} className="space-y-4">
          {staffError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {staffError}
            </p>
          )}
          <FormField id="stf-name" label="Full Name">
            <TextInput
              id="stf-name"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="e.g. Samuel Kiprop"
            />
          </FormField>
          <FormField id="stf-email" label="Work Email">
            <TextInput
              id="stf-email"
              type="email"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="staff@organisation.co.ke"
            />
          </FormField>
          <FormField id="stf-pass" label="Initial Password (8+ characters)">
            <TextInput
              id="stf-pass"
              type="password"
              value={staffPassword}
              onChange={(e) => setStaffPassword(e.target.value)}
              placeholder="Minimum 8 characters"
            />
          </FormField>
          <FormField id="stf-role" label="Assigned Organisation Role">
            <SelectInput
              id="stf-role"
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as AppRole)}
            >
              {assignableStaffRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_DEFINITIONS[r].label}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStaffModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingStaff}
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
            >
              {savingStaff ? 'Registering...' : 'Register Staff'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
