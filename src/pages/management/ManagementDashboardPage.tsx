import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  Cpu,
  CreditCard,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { CommercialBillingWorkspace } from '../../components/commercial/CommercialBillingWorkspace';
import { BrandMark } from '../../components/common/BrandMark';
import { DemoBanner } from '../../components/common/DemoBanner';
import { DeviceManagementWorkspace } from '../../components/devices/DeviceManagementWorkspace';
import { PropertyHierarchyView } from '../../components/management/PropertyHierarchyView';
import { StaffManagementView } from '../../components/management/StaffManagementView';
import { TenantsManagementView } from '../../components/management/TenantsManagementView';
import { NotificationCenterControl } from '../../components/notifications/NotificationCenterControl';
import { OperationalReportsWorkspace } from '../../components/reports/OperationalReportsWorkspace';
import { AccessSecurityWorkspace } from '../../components/security/AccessSecurityWorkspace';
import { MetricCard, SectionCard } from '../../components/ui/Card';
import { FormField, SelectInput, TextInput } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { InlineNotice } from '../../components/ui/ToastContainer';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import {
  DEMO_ACCESS_HISTORY,
  DEMO_AUDIT_LOGS,
  DEMO_DEVICES,
  DEMO_ORGANISATIONS,
  DEMO_VISITOR_PASSES,
  DEVICE_TYPE_LABELS,
} from '../../data/demoData';
import { demoPropertyStore, fetchPropertyWorkspace } from '../../services/propertyService';
import { demoTenantStore } from '../../services/tenantService';
import {
  AuditLogEntry,
  PropertyWorkspaceData,
  ROLE_DEFINITIONS,
  VisitorPass,
} from '../../types/portal';

type ManagementTab =
  | 'dashboard'
  | 'hierarchy'
  | 'tenants'
  | 'devices'
  | 'security'
  | 'visitors'
  | 'reports'
  | 'billing'
  | 'team';

const NAV_ITEMS: { id: ManagementTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Estate Dashboard', icon: LayoutDashboard },
  { id: 'hierarchy', label: 'Property Hierarchy', icon: Layers },
  { id: 'tenants', label: 'Tenants & Leases', icon: Users },
  { id: 'devices', label: 'SmartLocks', icon: Cpu },
  { id: 'security', label: 'Access & Security', icon: ShieldCheck },
  { id: 'visitors', label: 'Visitors & History', icon: History },
  { id: 'reports', label: 'Reports & Exports', icon: BarChart3 },
  { id: 'billing', label: 'Billing & Subscriptions', icon: CreditCard },
  { id: 'team', label: 'Org, Staff & Audit', icon: Building2 },
];

export const ManagementDashboardPage: React.FC = () => {
  const { user, accessToken, supabaseEnabled, hasPermission, signOut } = useAuth();
  const { notify } = useNotification();

  const [activeTab, setActiveTab] = useState<ManagementTab>('dashboard');
  const [selectedOrgId, setSelectedOrgId] = useState<string>(
    user?.memberships[0]?.organisationId ?? user?.organisationId ?? 'org-01'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [workspace, setWorkspace] = useState<PropertyWorkspaceData>(() =>
    demoPropertyStore.getWorkspace(user?.organisationId ?? 'org-01')
  );
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [visitorPasses, setVisitorPasses] = useState<VisitorPass[]>(DEMO_VISITOR_PASSES);
  const [visitorModalOpen, setVisitorModalOpen] = useState(false);
  const [visitorName, setVisitorName] = useState('');
  const [visitorUnit, setVisitorUnit] = useState('Unit B-402');
  const [visitorScope, setVisitorScope] = useState('Pedestrian Gate + Block B Lobby');
  const [formError, setFormError] = useState<string | null>(null);

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(DEMO_AUDIT_LOGS);

  const authCtx = useMemo(
    () => ({ supabaseEnabled, accessToken }),
    [supabaseEnabled, accessToken]
  );

  const canManageOrg = hasPermission('org:manage');
  const canManageEstates = hasPermission('estates:manage');
  const canManageUnits = hasPermission('tenants:manage') || hasPermission('estates:manage');
  const canProvisionStaff =
    hasPermission('members:provision_org') || hasPermission('members:provision_staff');
  const canViewBilling =
    hasPermission('billing:view') ||
    hasPermission('org:manage') ||
    user?.role === 'org_owner' ||
    user?.role === 'accountant' ||
    user?.role === 'estate_manager';
  const canManageCommercial =
    user?.role === 'org_owner' || user?.role === 'accountant' || user?.role === 'super_admin';

  const availableOrganisations = useMemo(() => {
    if (supabaseEnabled && user?.memberships && user.memberships.length > 0) {
      return user.memberships.map((m) => ({
        id: m.organisationId,
        name: m.organisationName,
        planTier: `${ROLE_DEFINITIONS[m.role].label}`,
      }));
    }
    return DEMO_ORGANISATIONS.slice(0, 2);
  }, [supabaseEnabled, user?.memberships]);

  const selectedOrg = useMemo(
    () =>
      availableOrganisations.find((o) => o.id === selectedOrgId) ?? availableOrganisations[0],
    [availableOrganisations, selectedOrgId]
  );

  const refreshWorkspace = useCallback(async () => {
    if (!selectedOrg?.id) return;
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const data = await fetchPropertyWorkspace(authCtx, selectedOrg.id);
      setWorkspace(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load property workspace.';
      setWorkspaceError(message);
    } finally {
      setWorkspaceLoading(false);
    }
  }, [authCtx, selectedOrg?.id]);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  useEffect(() => {
    if (!supabaseEnabled || !accessToken || !selectedOrg?.id) return;
    const loadOrgAudit = async () => {
      const resp = await fetch(
        `/api/audit-logs?organisationId=${encodeURIComponent(selectedOrg.id)}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!resp.ok) return;
      const rows = (await resp.json()) as Array<{
        id: string;
        actor_user_id: string | null;
        actor_email: string | null;
        actor_role: string;
        organisation_id: string | null;
        action: string;
        target_type: string;
        target_id: string | null;
        metadata: Record<string, unknown>;
        created_at: string;
      }>;
      setAuditLogs(
        rows.map((r) => ({
          id: r.id,
          actorUserId: r.actor_user_id,
          actorEmail: r.actor_email,
          actorRole: r.actor_role,
          organisationId: r.organisation_id,
          action: r.action,
          targetType: r.target_type,
          targetId: r.target_id,
          metadata: r.metadata ?? {},
          createdAt: r.created_at,
        }))
      );
    };
    void loadOrgAudit();
  }, [supabaseEnabled, accessToken, selectedOrg?.id]);

  const orgDevices = useMemo(
    () => DEMO_DEVICES.filter((d) => d.organisationId === selectedOrgId),
    [selectedOrgId]
  );

  const handleOrgChange = (nextOrgId: string) => {
    setSelectedOrgId(nextOrgId);
    const nextOrg = availableOrganisations.find((o) => o.id === nextOrgId);
    if (nextOrg) {
      notify({
        tone: 'info',
        title: 'Organisation Scope Switched',
        message: `Scoped strictly to ${nextOrg.name}.`,
      });
    }
  };

  const handleCreateVisitorPass = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = visitorName.trim();
    if (trimmed.length < 2) {
      setFormError('Please enter the visitor full name.');
      return;
    }
    setFormError(null);
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    const created: VisitorPass = {
      id: `VP-${Math.floor(320 + Math.random() * 600)}`,
      visitorName: trimmed,
      phoneMasked: '+254 7** *** 118',
      unitCode: visitorUnit,
      accessScope: visitorScope,
      validFrom: 'Today 09:00',
      validUntil: 'Today 18:00',
      pinCodeDemo: pin,
      status: 'Scheduled (Demo)',
    };
    setVisitorPasses((prev) => [created, ...prev]);
    setVisitorName('');
    setVisitorModalOpen(false);
    setActiveTab('visitors');
    notify({
      tone: 'success',
      title: 'Demo Visitor Pass Issued',
      message: `${trimmed} scheduled for ${visitorUnit} (Demo PIN ${pin}).`,
    });
  };

  const currentTitle = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Estate Dashboard';
  const activeRoleDef = user ? ROLE_DEFINITIONS[user.role] : ROLE_DEFINITIONS.org_owner;
  const occupiedCount = workspace.units.filter((u) => u.occupancyStatus === 'occupied').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="border-b border-slate-200 px-6 py-5">
          <BrandMark />
          <p className="mt-2 text-xs text-slate-500">{activeRoleDef.label}</p>
        </div>

        <div className="border-b border-slate-200 px-4 py-3">
          <label htmlFor="org-switcher" className="block text-[11px] font-medium text-slate-500">
            Active Organisation Scope
          </label>
          <select
            id="org-switcher"
            value={selectedOrg.id}
            onChange={(e) => handleOrgChange(e.target.value)}
            className="mt-1.5 w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {availableOrganisations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        </div>

        <nav aria-label="Estate management sections" className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full min-h-[42px] items-center gap-3 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0A192F] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <p className="truncate text-xs font-medium text-slate-900">{user?.fullName}</p>
          <p className="truncate text-xs text-slate-500">{user?.email}</p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-3 flex w-full min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <BrandMark />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="border-b border-slate-200 px-4 py-3">
              <select
                value={selectedOrg.id}
                onChange={(e) => handleOrgChange(e.target.value)}
                aria-label="Select organisation"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900"
              >
                {availableOrganisations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full min-h-[44px] items-center gap-3 rounded-lg px-3.5 py-2 text-sm font-medium ${
                      active ? 'bg-[#0A192F] text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <DemoBanner />

        <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-xs text-slate-500">
                  {workspace.organisation.name} / {currentTitle}
                </p>
                <h1 className="truncate font-display text-lg font-semibold text-slate-900">
                  {currentTitle}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <NotificationCenterControl
                portalScope="management"
                organisationId={selectedOrgId}
                userEmail={user?.email ?? 'owner.demo@kilimaniridge.co.ke'}
                authCtx={authCtx}
                onNavigateTab={(tabId) => setActiveTab(tabId as ManagementTab)}
                onNotify={notify}
              />
              <button
                type="button"
                onClick={() => setActiveTab('tenants')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Tenants</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('hierarchy')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>Hierarchy</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-6xl space-y-6">
            {workspaceError && (
              <InlineNotice tone="alert" title="Workspace Sync Error" message={workspaceError} />
            )}

            {workspaceLoading && (
              <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-xs text-slate-600">
                Syncing property hierarchy for {selectedOrg.name}...
              </div>
            )}

            {activeTab === 'dashboard' && (
              <>
                <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <MetricCard
                    label="Managed Estates"
                    value={workspace.estates.length}
                    detail={workspace.organisation.planTier}
                  />
                  <MetricCard
                    label="Apartment & Office Units"
                    value={workspace.units.length}
                    detail={`${occupiedCount} occupied · ${
                      workspace.units.filter((u) => u.occupancyStatus === 'vacant').length
                    } vacant`}
                  />
                  <MetricCard
                    label="Active Tenant Profiles"
                    value={workspace.tenants.length}
                    detail={`${workspace.householdMembers.length} household members`}
                    tone="accent"
                  />
                  <MetricCard
                    label="Access Points & Locks"
                    value={workspace.accessPoints.length}
                    detail={`${orgDevices.length} simulated locks`}
                  />
                </section>

                <SectionCard
                  title={`Estates in ${workspace.organisation.name}`}
                  description="Click Manage Hierarchy to edit estates, blocks, floors, units, and access points."
                  noPadding
                  action={
                    <button
                      type="button"
                      onClick={() => setActiveTab('hierarchy')}
                      className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                    >
                      Manage Hierarchy
                    </button>
                  }
                >
                  <div className="divide-y divide-slate-100">
                    {workspace.estates.map((estate) => (
                      <div
                        key={estate.id}
                        className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{estate.name}</p>
                          <p className="text-xs text-slate-500">{estate.location}</p>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
                          <span>{estate.buildingCount} buildings</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {estate.occupiedUnits}/{estate.unitCount} units occupied
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </>
            )}

            {activeTab === 'hierarchy' && (
              <PropertyHierarchyView
                workspace={workspace}
                devices={orgDevices}
                authCtx={authCtx}
                canManageEstates={canManageEstates}
                canManageUnits={canManageUnits}
                onRefresh={refreshWorkspace}
                onNotify={notify}
              />
            )}

            {activeTab === 'tenants' && (
              <TenantsManagementView
                workspace={workspace}
                authCtx={authCtx}
                canManageTenants={canManageUnits}
                onRefresh={refreshWorkspace}
                onNotify={notify}
              />
            )}

            {activeTab === 'devices' && (
              <DeviceManagementWorkspace
                scopeMode="organisation"
                organisationId={selectedOrgId}
                authCtx={authCtx}
                canManageDevices={
                  user?.role === 'org_owner' ||
                  user?.role === 'estate_manager' ||
                  user?.role === 'maintenance_technician' ||
                  user?.role === 'super_admin'
                }
                canSimulateEvents={
                  user?.role === 'org_owner' ||
                  user?.role === 'estate_manager' ||
                  user?.role === 'security_officer' ||
                  user?.role === 'maintenance_technician' ||
                  user?.role === 'super_admin'
                }
                onNotify={notify}
              />
            )}

            {activeTab === 'security' && (
              <AccessSecurityWorkspace
                scopeMode="organisation"
                organisationId={selectedOrgId}
                authCtx={authCtx}
                actor={{
                  name: user?.fullName ?? 'Estate Manager',
                  email: user?.email ?? 'estate@kilimaniridge.co.ke',
                  role: user?.role ?? 'estate_manager',
                }}
                canManagePermissions={
                  hasPermission('security:manage') ||
                  user?.role === 'org_owner' ||
                  user?.role === 'estate_manager' ||
                  user?.role === 'property_manager' ||
                  user?.role === 'security_officer'
                }
                canAuthoriseCommands={
                  user?.role === 'org_owner' ||
                  user?.role === 'estate_manager' ||
                  user?.role === 'security_officer' ||
                  user?.role === 'super_admin'
                }
                onNotify={notify}
              />
            )}

            {activeTab === 'reports' && (
              <OperationalReportsWorkspace
                scopeMode="organisation"
                organisationId={selectedOrgId}
                authCtx={authCtx}
                canViewRevenueReport={canViewBilling}
                onNotify={notify}
              />
            )}

            {activeTab === 'billing' &&
              (canViewBilling ? (
                <CommercialBillingWorkspace
                  scopeMode="organisation"
                  organisationId={selectedOrgId}
                  authCtx={authCtx}
                  actor={{
                    email: user?.email ?? 'owner.demo@kilimaniridge.co.ke',
                    role: user?.role ?? 'org_owner',
                  }}
                  canManageCommercial={canManageCommercial}
                  canManagePlans={false}
                  onNotify={notify}
                />
              ) : (
                <InlineNotice
                  tone="warning"
                  title="Billing Access Restricted"
                  message="Commercial invoices and recorded/verified payments are restricted to Organisation Owner, Accountant, and Estate Manager roles."
                />
              ))}

            {activeTab === 'visitors' && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <SectionCard
                  title={`Visitor Invitations (${workspace.organisation.name})`}
                  description="Active, expired, and revoked resident/staff passes"
                  noPadding
                  action={
                    <button
                      type="button"
                      onClick={() => setVisitorModalOpen(true)}
                      className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                    >
                      + New Gate Pass
                    </button>
                  }
                >
                  <div className="divide-y divide-slate-100">
                    {demoTenantStore
                      .getOrganisationVisitorsAndEvents(selectedOrgId)
                      .invitations.map((inv) => (
                        <div key={inv.id} className="px-5 py-4 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-semibold text-slate-900">
                              PIN: {inv.pinCode} (Simulated)
                            </span>
                            <span
                              className={`font-semibold capitalize ${
                                inv.status === 'active'
                                  ? 'text-emerald-700'
                                  : inv.status === 'revoked'
                                  ? 'text-red-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {inv.status}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-slate-900">
                            {inv.visitorName} · {inv.visitorPhone}
                          </p>
                          <p className="text-xs text-slate-500">
                            {inv.accessPointLabel} · {inv.validFrom.replace('T', ' ')} →{' '}
                            {inv.validUntil.replace('T', ' ')}
                          </p>
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                const res = demoTenantStore.simulateVisitorAccess(
                                  inv.id,
                                  inv.permittedAccessPointIds[0],
                                  undefined,
                                  undefined,
                                  true
                                );
                                notify({
                                  tone: res.allowed ? 'success' : 'warning',
                                  title: res.allowed
                                    ? 'Gate Check-In Simulated'
                                    : 'Gate Entry Blocked',
                                  message: `${inv.visitorName}: ${res.outcome}`,
                                });
                                void refreshWorkspace();
                              }}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Simulate Gate Event
                            </button>
                            {inv.status === 'active' && (
                              <button
                                type="button"
                                onClick={() => {
                                  demoTenantStore.revokeInvitationAsManager(inv.id, selectedOrgId);
                                  notify({
                                    tone: 'info',
                                    title: 'Invitation Revoked',
                                    message: inv.visitorName,
                                  });
                                  void refreshWorkspace();
                                }}
                                className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    {visitorPasses.slice(2).map((vp) => (
                      <div key={vp.id} className="px-5 py-4">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-mono font-medium text-slate-900">{vp.id}</span>
                          <span>{vp.status}</span>
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-900">
                          {vp.visitorName} · {vp.unitCode}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {vp.accessScope} · {vp.validFrom} to {vp.validUntil}
                        </p>
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard title="Access Event History (Simulated)" noPadding>
                  <div className="divide-y divide-slate-100">
                    {demoTenantStore
                      .getOrganisationVisitorsAndEvents(selectedOrgId)
                      .events.map((evt) => (
                        <div key={evt.id} className="px-5 py-4">
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="font-medium text-slate-800">
                              {evt.actorName} ({evt.actorType})
                            </span>
                            <span className="font-mono tabular-nums">{evt.occurredAt}</span>
                          </div>
                          <p className="mt-1 text-sm text-slate-700">{evt.accessPointName}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {evt.outcome} · {evt.method}
                          </p>
                        </div>
                      ))}
                    {DEMO_ACCESS_HISTORY.slice(0, 1).map((evt) => (
                      <div key={evt.id} className="px-5 py-4">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-medium text-slate-800">{evt.actorName}</span>
                          <span className="font-mono tabular-nums">{evt.timestamp}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-700">{evt.accessPointName}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {evt.outcome} · {evt.method}
                        </p>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </div>
            )}

            {activeTab === 'team' && (
              <StaffManagementView
                workspace={workspace}
                auditLogs={auditLogs}
                authCtx={authCtx}
                currentRole={user?.role ?? 'org_owner'}
                canManageOrg={canManageOrg}
                canProvisionStaff={canProvisionStaff}
                onRefresh={refreshWorkspace}
                onNotify={notify}
              />
            )}
          </div>
        </main>
      </div>

      <Modal
        open={visitorModalOpen}
        onClose={() => setVisitorModalOpen(false)}
        title="Issue Temporary Visitor Pass (Demo)"
        subtitle={`Scoped to ${workspace.organisation.name}`}
      >
        <form id="mgmt-visitor-form" onSubmit={handleCreateVisitorPass} className="space-y-4">
          <FormField id="mgmt-visitor-name" label="Visitor Full Name" error={formError ?? undefined}>
            <TextInput
              id="mgmt-visitor-name"
              value={visitorName}
              onChange={(e) => setVisitorName(e.target.value)}
              placeholder="e.g. Samuel Njoroge"
            />
          </FormField>

          <FormField id="mgmt-visitor-unit" label="Destination Unit">
            <SelectInput
              id="mgmt-visitor-unit"
              value={visitorUnit}
              onChange={(e) => setVisitorUnit(e.target.value)}
            >
              {workspace.units.map((u) => (
                <option key={u.id} value={u.unitCode}>
                  {u.unitCode}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField id="mgmt-visitor-scope" label="Allowed Access Scope">
            <SelectInput
              id="mgmt-visitor-scope"
              value={visitorScope}
              onChange={(e) => setVisitorScope(e.target.value)}
            >
              <option value="Pedestrian Gate + Block B Lobby">Pedestrian Gate + Block B Lobby</option>
              <option value="Pedestrian Gate Only">Pedestrian Gate Only</option>
              <option value="Main Gatehouse Check-In">Main Gatehouse Check-In</option>
            </SelectInput>
          </FormField>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setVisitorModalOpen(false)}
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] cursor-pointer"
            >
              Create Demo Pass
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
