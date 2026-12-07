import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  MailPlus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  addHouseholdMember,
  createInvitation,
  registerTenant,
  removeHouseholdMember,
  ServiceAuthContext,
  transferTenantUnit,
  updateInvitationStatus,
  updateTenant,
} from '../../services/propertyService';
import type {
  InvitationStatus,
  PropertyWorkspaceData,
  TenantAccessStatus,
  TenantInvitation,
  TenantProfile,
} from '../../types/portal';
import { SectionCard } from '../ui/Card';
import { DataTable, TableColumn } from '../ui/DataTable';
import { FormField, SelectInput, TextInput } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface TenantsManagementViewProps {
  workspace: PropertyWorkspaceData;
  authCtx: ServiceAuthContext;
  canManageTenants: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (payload: { tone: 'success' | 'info' | 'warning' | 'alert'; title: string; message?: string }) => void;
}

const ACCESS_STATUS_LABELS: Record<TenantAccessStatus, string> = {
  active: 'Active',
  suspended: 'Suspended',
  revoked: 'Revoked',
};

const ACCESS_STATUS_STYLES: Record<TenantAccessStatus, string> = {
  active: 'text-emerald-700',
  suspended: 'text-amber-700',
  revoked: 'text-red-700',
};

export const TenantsManagementView: React.FC<TenantsManagementViewProps> = ({
  workspace,
  authCtx,
  canManageTenants,
  onRefresh,
  onNotify,
}) => {
  const { organisation, estates, units, tenants, invitations, householdMembers } = workspace;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TenantAccessStatus>('all');
  const [estateFilter, setEstateFilter] = useState<string>('all');

  // Register Tenant Modal
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regNationalId, setRegNationalId] = useState('');
  const [regEmergency, setRegEmergency] = useState('');
  const [regUnitId, setRegUnitId] = useState('');
  const [regLeaseStart, setRegLeaseStart] = useState('2026-12-01');
  const [regLeaseEnd, setRegLeaseEnd] = useState('2027-11-30');
  const [regAccessStatus, setRegAccessStatus] = useState<TenantAccessStatus>('active');

  // Edit Tenant Modal
  const [editingTenant, setEditingTenant] = useState<TenantProfile | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmergency, setEditEmergency] = useState('');
  const [editLeaseStart, setEditLeaseStart] = useState('');
  const [editLeaseEnd, setEditLeaseEnd] = useState('');
  const [editAccessStatus, setEditAccessStatus] = useState<TenantAccessStatus>('active');

  // Transfer Tenant Modal
  const [transferTenant, setTransferTenant] = useState<TenantProfile | null>(null);
  const [targetUnitId, setTargetUnitId] = useState('');
  const [transferLeaseStart, setTransferLeaseStart] = useState('');
  const [transferLeaseEnd, setTransferLeaseEnd] = useState('');

  // Household Members Modal
  const [householdTenant, setHouseholdTenant] = useState<TenantProfile | null>(null);
  const [hhName, setHhName] = useState('');
  const [hhRelationship, setHhRelationship] = useState('Spouse');
  const [hhPhone, setHhPhone] = useState('');

  // Invitation Modal
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invUnitId, setInvUnitId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const unitMap = useMemo(() => {
    const map = new Map(units.map((u) => [u.id, u]));
    return map;
  }, [units]);

  const filteredTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tenants.filter((t) => {
      if (statusFilter !== 'all' && t.accessStatus !== statusFilter) return false;
      const unit = t.unitId ? unitMap.get(t.unitId) : undefined;
      if (estateFilter !== 'all' && unit?.estateId !== estateFilter) return false;
      if (!q) return true;
      return (
        t.fullName.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.phone.toLowerCase().includes(q) ||
        (unit?.unitCode ?? '').toLowerCase().includes(q)
      );
    });
  }, [tenants, statusFilter, estateFilter, searchQuery, unitMap]);

  const openRegisterModal = () => {
    const firstVacant = units.find((u) => u.occupancyStatus === 'vacant') ?? units[0];
    setRegName('');
    setRegEmail('');
    setRegPhone('');
    setRegNationalId('');
    setRegEmergency('');
    setRegUnitId(firstVacant?.id ?? '');
    setRegLeaseStart('2026-12-01');
    setRegLeaseEnd('2027-11-30');
    setRegAccessStatus('active');
    setModalError(null);
    setRegisterModalOpen(true);
  };

  const handleRegisterTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regName.trim().length < 2 || !regEmail.includes('@')) {
      setModalError('Enter a valid tenant full name and email address.');
      return;
    }
    if (regLeaseStart && regLeaseEnd && regLeaseEnd < regLeaseStart) {
      setModalError('Lease end date cannot be earlier than lease start date.');
      return;
    }
    setModalError(null);
    setSubmitting(true);
    try {
      await registerTenant(authCtx, {
        organisationId: organisation.id,
        unitId: regUnitId || null,
        fullName: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        nationalIdMasked: regNationalId.trim() || undefined,
        emergencyContact: regEmergency.trim() || undefined,
        leaseStart: regLeaseStart || null,
        leaseEnd: regLeaseEnd || null,
        accessStatus: regAccessStatus,
      });
      onNotify({
        tone: 'success',
        title: 'Tenant Registered',
        message: `${regName.trim()} recorded under ${organisation.name}.`,
      });
      await onRefresh();
      setRegisterModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to register tenant.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (t: TenantProfile) => {
    setEditingTenant(t);
    setEditName(t.fullName);
    setEditPhone(t.phone);
    setEditEmergency(t.emergencyContact ?? '');
    setEditLeaseStart(t.leaseStart ?? '');
    setEditLeaseEnd(t.leaseEnd ?? '');
    setEditAccessStatus(t.accessStatus);
    setModalError(null);
  };

  const handleUpdateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTenant) return;
    if (editLeaseStart && editLeaseEnd && editLeaseEnd < editLeaseStart) {
      setModalError('Lease end date cannot precede lease start date.');
      return;
    }
    setModalError(null);
    setSubmitting(true);
    try {
      await updateTenant(authCtx, {
        id: editingTenant.id,
        organisationId: organisation.id,
        fullName: editName.trim(),
        phone: editPhone.trim(),
        emergencyContact: editEmergency.trim(),
        leaseStart: editLeaseStart || null,
        leaseEnd: editLeaseEnd || null,
        accessStatus: editAccessStatus,
      });
      onNotify({
        tone: 'success',
        title: 'Tenant Profile Updated',
        message: `${editName.trim()} (${ACCESS_STATUS_LABELS[editAccessStatus]}).`,
      });
      await onRefresh();
      setEditingTenant(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to update tenant.');
    } finally {
      setSubmitting(false);
    }
  };

  const openTransferModal = (t: TenantProfile) => {
    const candidate = units.find((u) => u.id !== t.unitId && u.occupancyStatus === 'vacant') ??
      units.find((u) => u.id !== t.unitId);
    setTransferTenant(t);
    setTargetUnitId(candidate?.id ?? '');
    setTransferLeaseStart(t.leaseStart ?? '');
    setTransferLeaseEnd(t.leaseEnd ?? '');
    setModalError(null);
  };

  const handleTransferTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTenant || !targetUnitId) {
      setModalError('Select a destination unit within this organisation.');
      return;
    }
    if (transferLeaseStart && transferLeaseEnd && transferLeaseEnd < transferLeaseStart) {
      setModalError('Lease end date cannot precede lease start date.');
      return;
    }
    setModalError(null);
    setSubmitting(true);
    try {
      await transferTenantUnit(authCtx, {
        organisationId: organisation.id,
        tenantProfileId: transferTenant.id,
        targetUnitId,
        leaseStart: transferLeaseStart || null,
        leaseEnd: transferLeaseEnd || null,
      });
      const destUnit = unitMap.get(targetUnitId);
      onNotify({
        tone: 'success',
        title: 'Tenant Transferred',
        message: `${transferTenant.fullName} moved to ${destUnit?.unitCode ?? 'new unit'}.`,
      });
      await onRefresh();
      setTransferTenant(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Transfer failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddHouseholdMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!householdTenant || !householdTenant.unitId) {
      setModalError('Tenant must be assigned to a unit before adding household members.');
      return;
    }
    if (hhName.trim().length < 2) {
      setModalError('Enter household member full name.');
      return;
    }
    setModalError(null);
    setSubmitting(true);
    try {
      await addHouseholdMember(authCtx, {
        organisationId: organisation.id,
        tenantProfileId: householdTenant.id,
        unitId: householdTenant.unitId,
        fullName: hhName.trim(),
        relationship: hhRelationship.trim() || 'Family Member',
        phone: hhPhone.trim(),
      });
      setHhName('');
      setHhPhone('');
      onNotify({ tone: 'success', title: 'Household Member Added', message: hhName.trim() });
      await onRefresh();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Could not add household member.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveHousehold = async (memberId: string) => {
    setSubmitting(true);
    try {
      await removeHouseholdMember(authCtx, memberId, organisation.id);
      onNotify({ tone: 'info', title: 'Household Member Removed' });
      await onRefresh();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Removal Failed',
        message: err instanceof Error ? err.message : 'Unable to remove household member.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openInviteModal = () => {
    setInvName('');
    setInvEmail('');
    setInvUnitId(units[0]?.id ?? '');
    setModalError(null);
    setInviteModalOpen(true);
  };

  const handleSendInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invName.trim().length < 2 || !invEmail.includes('@') || !invUnitId) {
      setModalError('Enter full name, valid email, and target unit.');
      return;
    }
    setModalError(null);
    setSubmitting(true);
    try {
      await createInvitation(authCtx, {
        organisationId: organisation.id,
        unitId: invUnitId,
        fullName: invName.trim(),
        email: invEmail.trim(),
      });
      onNotify({
        tone: 'success',
        title: 'Tenant Invitation Issued',
        message: `Invite generated for ${invEmail.trim()}.`,
      });
      await onRefresh();
      setInviteModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to create invitation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInvitationAction = async (inv: TenantInvitation, status: InvitationStatus) => {
    try {
      await updateInvitationStatus(authCtx, {
        id: inv.id,
        organisationId: organisation.id,
        status,
      });
      onNotify({
        tone: 'info',
        title: `Invitation ${status}`,
        message: `${inv.fullName} (${inv.inviteCode})`,
      });
      await onRefresh();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Update Failed',
        message: err instanceof Error ? err.message : 'Could not update invitation.',
      });
    }
  };

  const tenantColumns: TableColumn<TenantProfile>[] = [
    {
      key: 'tenant',
      header: 'Tenant & Contact',
      render: (t) => (
        <div>
          <p className="font-medium text-slate-900">{t.fullName}</p>
          <p className="text-xs text-slate-500">
            {t.email} {t.phone ? `· ${t.phone}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'unit',
      header: 'Assigned Unit',
      render: (t) => {
        const unit = t.unitId ? unitMap.get(t.unitId) : undefined;
        return (
          <span className="font-medium text-slate-800">{unit ? unit.unitCode : 'Unassigned'}</span>
        );
      },
    },
    {
      key: 'lease',
      header: 'Lease Term',
      render: (t) => (
        <span className="font-mono text-xs tabular-nums text-slate-600">
          {t.leaseStart && t.leaseEnd ? `${t.leaseStart} → ${t.leaseEnd}` : 'Not set'}
        </span>
      ),
    },
    {
      key: 'household',
      header: 'Household',
      align: 'right',
      render: (t) => {
        const count = householdMembers.filter((h) => h.tenantProfileId === t.id).length;
        return (
          <button
            type="button"
            onClick={() => {
              setHouseholdTenant(t);
              setModalError(null);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer tabular-nums"
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{count}</span>
          </button>
        );
      },
    },
    {
      key: 'status',
      header: 'Access Status',
      render: (t) => (
        <span className={`text-xs font-semibold ${ACCESS_STATUS_STYLES[t.accessStatus]}`}>
          {ACCESS_STATUS_LABELS[t.accessStatus]}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (t) =>
        canManageTenants ? (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => openEditModal(t)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Profile / Lease
            </button>
            <button
              type="button"
              onClick={() => openTransferModal(t)}
              disabled={units.length < 2}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
              <span>Transfer</span>
            </button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Read-only</span>
        ),
    },
  ];

  const activeHouseholdList = householdTenant
    ? householdMembers.filter((h) => h.tenantProfileId === householdTenant.id)
    : [];

  return (
    <div className="space-y-6">
      <SectionCard
        title="Tenants, Leases & Household Management"
        description={`Organisation-isolated directory for ${organisation.name}`}
        noPadding
        action={
          canManageTenants ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openInviteModal}
                disabled={units.length === 0}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <MailPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Invite Tenant</span>
              </button>
              <button
                type="button"
                onClick={openRegisterModal}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0A192F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#112442] cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Register Tenant</span>
              </button>
            </div>
          ) : undefined
        }
      >
        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 px-5 py-4 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <TextInput
              type="search"
              aria-label="Search tenants"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tenant name, email, phone, or unit..."
              className="pl-9 min-h-[40px]"
            />
          </div>
          <div className="md:col-span-4">
            <SelectInput
              aria-label="Filter tenants by estate"
              value={estateFilter}
              onChange={(e) => setEstateFilter(e.target.value)}
              className="min-h-[40px]"
            >
              <option value="all">All Estates</option>
              {estates.map((est) => (
                <option key={est.id} value={est.id}>
                  {est.name}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="md:col-span-3">
            <SelectInput
              aria-label="Filter tenants by access status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | TenantAccessStatus)}
              className="min-h-[40px]"
            >
              <option value="all">All Access Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="revoked">Revoked</option>
            </SelectInput>
          </div>
        </div>

        <DataTable
          columns={tenantColumns}
          rows={filteredTenants}
          rowKey={(t) => t.id}
          emptyTitle="No tenants match your filter"
          emptyMessage="Register a tenant or adjust your search criteria."
        />
      </SectionCard>

      {/* Tenant Invitations */}
      <SectionCard
        title="Tenant Invitations"
        description="Track unit onboarding invitations and verification codes"
        noPadding
      >
        {invitations.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-slate-500">
            No tenant invitations issued for {organisation.name} yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {invitations.map((inv) => {
              const unit = unitMap.get(inv.unitId);
              return (
                <div
                  key={inv.id}
                  className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-900">
                        {inv.inviteCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-blue-700">{inv.status}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-500">Expires {inv.expiresAt.slice(0, 10)}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {inv.fullName} · {unit?.unitCode ?? 'Unit'}
                    </p>
                    <p className="text-xs text-slate-500">{inv.email}</p>
                  </div>
                  {canManageTenants && inv.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleInvitationAction(inv, 'accepted')}
                        className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        Mark Accepted
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleInvitationAction(inv, 'revoked')}
                        className="min-h-[36px] rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        Revoke
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Register Tenant Modal */}
      <Modal
        open={registerModalOpen}
        onClose={() => setRegisterModalOpen(false)}
        title="Register Tenant Profile"
        subtitle={`Scoped strictly to ${organisation.name}`}
      >
        <form onSubmit={handleRegisterTenant} className="space-y-4">
          {modalError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {modalError}
            </p>
          )}
          <FormField id="ten-name" label="Full Name">
            <TextInput
              id="ten-name"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="e.g. Beatrice Wanjiru"
            />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="ten-email" label="Email Address">
              <TextInput
                id="ten-email"
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="resident@example.com"
              />
            </FormField>
            <FormField id="ten-phone" label="Phone Number">
              <TextInput
                id="ten-phone"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="+254 712 000 000"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="ten-id" label="National ID / Reg (Masked)">
              <TextInput
                id="ten-id"
                value={regNationalId}
                onChange={(e) => setRegNationalId(e.target.value)}
                placeholder="ID-****4821"
              />
            </FormField>
            <FormField id="ten-emerg" label="Emergency Contact">
              <TextInput
                id="ten-emerg"
                value={regEmergency}
                onChange={(e) => setRegEmergency(e.target.value)}
                placeholder="Name & phone"
              />
            </FormField>
          </div>
          <FormField id="ten-unit" label="Assign Apartment / Office Unit">
            <SelectInput
              id="ten-unit"
              value={regUnitId}
              onChange={(e) => setRegUnitId(e.target.value)}
            >
              <option value="">Unassigned (Profile only)</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.unitCode} ({u.occupancyStatus})
                </option>
              ))}
            </SelectInput>
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="ten-start" label="Lease Start Date">
              <TextInput
                id="ten-start"
                type="date"
                value={regLeaseStart}
                onChange={(e) => setRegLeaseStart(e.target.value)}
              />
            </FormField>
            <FormField id="ten-end" label="Lease End Date">
              <TextInput
                id="ten-end"
                type="date"
                value={regLeaseEnd}
                onChange={(e) => setRegLeaseEnd(e.target.value)}
              />
            </FormField>
          </div>
          <FormField id="ten-status" label="Initial Access Status">
            <SelectInput
              id="ten-status"
              value={regAccessStatus}
              onChange={(e) => setRegAccessStatus(e.target.value as TenantAccessStatus)}
            >
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="revoked">Revoked</option>
            </SelectInput>
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setRegisterModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Registering...' : 'Register Tenant'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Tenant Profile / Lease / Access Status Modal */}
      <Modal
        open={Boolean(editingTenant)}
        onClose={() => setEditingTenant(null)}
        title="Manage Tenant Profile & Lease"
        subtitle={editingTenant?.email}
      >
        <form onSubmit={handleUpdateTenant} className="space-y-4">
          {modalError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {modalError}
            </p>
          )}
          <FormField id="edit-t-name" label="Full Name">
            <TextInput
              id="edit-t-name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
          </FormField>
          <FormField id="edit-t-phone" label="Phone Number">
            <TextInput
              id="edit-t-phone"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
            />
          </FormField>
          <FormField id="edit-t-emerg" label="Emergency Contact">
            <TextInput
              id="edit-t-emerg"
              value={editEmergency}
              onChange={(e) => setEditEmergency(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="edit-t-start" label="Lease Start Date">
              <TextInput
                id="edit-t-start"
                type="date"
                value={editLeaseStart}
                onChange={(e) => setEditLeaseStart(e.target.value)}
              />
            </FormField>
            <FormField id="edit-t-end" label="Lease End Date">
              <TextInput
                id="edit-t-end"
                type="date"
                value={editLeaseEnd}
                onChange={(e) => setEditLeaseEnd(e.target.value)}
              />
            </FormField>
          </div>
          <FormField id="edit-t-status" label="Tenant Access Status">
            <SelectInput
              id="edit-t-status"
              value={editAccessStatus}
              onChange={(e) => setEditAccessStatus(e.target.value as TenantAccessStatus)}
            >
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="revoked">Revoked</option>
            </SelectInput>
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditingTenant(null)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save Tenant Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Transfer Tenant Between Units Modal */}
      <Modal
        open={Boolean(transferTenant)}
        onClose={() => setTransferTenant(null)}
        title="Transfer Tenant Between Units"
        subtitle={
          transferTenant
            ? `${transferTenant.fullName} · Strictly within ${organisation.name}`
            : undefined
        }
      >
        <form onSubmit={handleTransferTenant} className="space-y-4">
          {modalError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {modalError}
            </p>
          )}
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            Current Unit:{' '}
            <span className="font-semibold text-slate-900">
              {transferTenant?.unitId
                ? unitMap.get(transferTenant.unitId)?.unitCode ?? 'Assigned'
                : 'None'}
            </span>
            . Transferring releases the previous unit to Vacant, occupies the destination unit, and
            moves all linked household members atomically.
          </div>
          <FormField id="tr-unit" label="Destination Unit (Same Organisation)">
            <SelectInput
              id="tr-unit"
              value={targetUnitId}
              onChange={(e) => setTargetUnitId(e.target.value)}
            >
              {units
                .filter((u) => u.id !== transferTenant?.unitId)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.unitCode} ({u.occupancyStatus})
                  </option>
                ))}
            </SelectInput>
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="tr-start" label="Updated Lease Start">
              <TextInput
                id="tr-start"
                type="date"
                value={transferLeaseStart}
                onChange={(e) => setTransferLeaseStart(e.target.value)}
              />
            </FormField>
            <FormField id="tr-end" label="Updated Lease End">
              <TextInput
                id="tr-end"
                type="date"
                value={transferLeaseEnd}
                onChange={(e) => setTransferLeaseEnd(e.target.value)}
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setTransferTenant(null)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !targetUnitId}
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Transferring...' : 'Confirm Unit Transfer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Household Members Modal */}
      <Modal
        open={Boolean(householdTenant)}
        onClose={() => setHouseholdTenant(null)}
        title="Household Members"
        subtitle={
          householdTenant
            ? `${householdTenant.fullName} · ${
                householdTenant.unitId
                  ? unitMap.get(householdTenant.unitId)?.unitCode ?? ''
                  : 'No unit assigned'
              }`
            : undefined
        }
      >
        <div className="space-y-5">
          {modalError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {modalError}
            </p>
          )}
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {activeHouseholdList.length === 0 ? (
              <p className="px-4 py-4 text-xs text-slate-500">
                No household members registered for this tenant yet.
              </p>
            ) : (
              activeHouseholdList.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-900">{member.fullName}</p>
                    <p className="text-slate-500">
                      {member.relationship} {member.phone ? `· ${member.phone}` : ''}
                    </p>
                  </div>
                  {canManageTenants && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveHousehold(member.id)}
                      aria-label={`Remove ${member.fullName}`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {canManageTenants && householdTenant?.unitId && (
            <form onSubmit={handleAddHouseholdMember} className="space-y-3 border-t border-slate-200 pt-4">
              <p className="text-xs font-semibold text-slate-900">Add Household Member</p>
              <FormField id="hh-name" label="Full Name">
                <TextInput
                  id="hh-name"
                  value={hhName}
                  onChange={(e) => setHhName(e.target.value)}
                  placeholder="e.g. Claire Ochieng"
                />
              </FormField>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField id="hh-rel" label="Relationship">
                  <TextInput
                    id="hh-rel"
                    value={hhRelationship}
                    onChange={(e) => setHhRelationship(e.target.value)}
                    placeholder="Spouse, Dependent, Staff..."
                  />
                </FormField>
                <FormField id="hh-phone" label="Phone">
                  <TextInput
                    id="hh-phone"
                    value={hhPhone}
                    onChange={(e) => setHhPhone(e.target.value)}
                    placeholder="+254 712 000 000"
                  />
                </FormField>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Adding...' : 'Add Member'}
                </button>
              </div>
            </form>
          )}
        </div>
      </Modal>

      {/* Tenant Invitation Modal */}
      <Modal
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Send Tenant Invitation"
        subtitle={`Generates an onboarding invite code scoped to ${organisation.name}`}
      >
        <form onSubmit={handleSendInvitation} className="space-y-4">
          {modalError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {modalError}
            </p>
          )}
          <FormField id="inv-name" label="Prospective Tenant Name">
            <TextInput
              id="inv-name"
              value={invName}
              onChange={(e) => setInvName(e.target.value)}
              placeholder="e.g. Janet Achieng"
            />
          </FormField>
          <FormField id="inv-email" label="Email Address">
            <TextInput
              id="inv-email"
              type="email"
              value={invEmail}
              onChange={(e) => setInvEmail(e.target.value)}
              placeholder="resident@example.com"
            />
          </FormField>
          <FormField id="inv-unit" label="Assigned Unit">
            <SelectInput
              id="inv-unit"
              value={invUnitId}
              onChange={(e) => setInvUnitId(e.target.value)}
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.unitCode} ({u.occupancyStatus})
                </option>
              ))}
            </SelectInput>
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setInviteModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Sending...' : 'Issue Invitation'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
