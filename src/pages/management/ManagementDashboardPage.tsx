import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  Cpu,
  CreditCard,
  History,
  KeyRound,
  Layers,
  LayoutDashboard,
  Plus,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { CommercialBillingWorkspace } from '../../components/commercial/CommercialBillingWorkspace';
import { DeviceManagementWorkspace } from '../../components/devices/DeviceManagementWorkspace';
import { DashboardNavItem, DashboardShell } from '../../components/layout/DashboardShell';
import { PropertyHierarchyView } from '../../components/management/PropertyHierarchyView';
import { StaffManagementView } from '../../components/management/StaffManagementView';
import { TenantsManagementView } from '../../components/management/TenantsManagementView';
import { DashboardLoadingSkeleton } from '../../components/motion/MotionPrimitives';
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
  DEMO_SECURITY_INCIDENTS,
  DEMO_VISITOR_PASSES,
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
  | 'visitors'
  | 'security'
  | 'reports'
  | 'billing'
  | 'team';

const NAV_ITEMS: DashboardNavItem[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'hierarchy', label: 'Estates & Units', icon: Layers },
  { id: 'tenants', label: 'Tenants & Household', icon: Users },
  { id: 'devices', label: 'SmartLocks & Gates', icon: Cpu },
  { id: 'visitors', label: 'Visitors & History', icon: History },
  { id: 'security', label: 'Access & Security', icon: ShieldCheck },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'billing', label: 'Billing', icon: CreditCard },
  { id: 'team', label: 'Staff & Settings', icon: Building2 },
];

export const ManagementDashboardPage: React.FC = () => {
  const { user, accessToken, supabaseEnabled, hasPermission, signOut } = useAuth();
  const { notify } = useNotification();

  const [activeTab, setActiveTab] = useState<ManagementTab>('dashboard');
  const [selectedOrgId, setSelectedOrgId] = useState<string>(
    user?.memberships[0]?.organisationId ?? user?.organisationId ?? 'org-01'
  );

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

  const onlineOrgDevices = useMemo(
    () => orgDevices.filter((d) => d.connectivity === 'online_simulated').length,
    [orgDevices]
  );

  const orgVisitorsAndEvents = useMemo(
    () => demoTenantStore.getOrganisationVisitorsAndEvents(selectedOrgId),
    [selectedOrgId, workspace]
  );

  const orgOpenIncidents = useMemo(
    () =>
      DEMO_SECURITY_INCIDENTS.filter(
        (i) => i.status !== 'Resolved' && i.organisationName === workspace.organisation.name
      ),
    [workspace.organisation.name]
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

  const activeRoleDef = user ? ROLE_DEFINITIONS[user.role] : ROLE_DEFINITIONS.org_owner;
  const occupiedCount = workspace.units.filter((u) => u.occupancyStatus === 'occupied').length;
  const vacantCount = workspace.units.filter((u) => u.occupancyStatus === 'vacant').length;
  const occupancyPct =
    workspace.units.length > 0 ? Math.round((occupiedCount / workspace.units.length) * 100) : 0;

  return (
    <DashboardShell
      portalLabel={activeRoleDef.label}
      breadcrumbPrefix={workspace.organisation.name}
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as ManagementTab)}
      navLayoutId="mgmt-nav-active"
      userFullName={user?.fullName}
      userEmail={user?.email}
      onSignOut={() => void signOut()}
      sidebarSlot={
        <div>
          <label
            htmlFor="org-switcher"
            className="block text-[11px] font-medium text-slate-300"
          >
            Active Organisation
          </label>
          <select
            id="org-switcher"
            value={selectedOrg.id}
            onChange={(e) => handleOrgChange(e.target.value)}
            className="mt-1.5 w-full min-h-[38px] rounded-xl border border-white/15 bg-[#0C1A4B] px-2.5 py-1.5 text-xs font-medium text-white focus:border-[#19AEFD] focus:outline-none"
          >
            {availableOrganisations.map((org) => (
              <option key={org.id} value={org.id} className="bg-[#07102E] text-white">
                {org.name}
              </option>
            ))}
          </select>
        </div>
      }
      headerActions={
        <>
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
            onClick={() => setVisitorModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#111113] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4 text-[#0E148B]" aria-hidden="true" />
            <span className="hidden sm:inline">Issue Gate Pass</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hierarchy')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0E148B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A0F6E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Building2 className="h-4 w-4" aria-hidden="true" />
            <span>Estates &amp; Units</span>
          </button>
        </>
      }
    >
      {workspaceError && (
        <InlineNotice tone="alert" title="Workspace Sync Error" message={workspaceError} />
      )}

      {workspaceLoading && (
        <DashboardLoadingSkeleton
          message={`Syncing property hierarchy for ${selectedOrg.name}...`}
        />
      )}

      {activeTab === 'dashboard' && (
        <>
          {/* Estate Operations Header Card */}
          <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#0C1A4B] bg-[#07102E] p-6 text-white sm:flex-row sm:items-center mavada-navy-grid">
            <div>
              <p className="text-xs font-semibold text-[#19AEFD]">
                {workspace.organisation.name} · {workspace.organisation.planTier}
              </p>
              <h2 className="mt-1 font-display text-xl font-bold tracking-tight sm:text-2xl">
                Estate Operations Overview
              </h2>
              <p className="mt-1 text-xs text-slate-300 sm:text-sm tabular-nums">
                {occupancyPct}% unit occupancy · {onlineOrgDevices}/{orgDevices.length} SmartLocks online
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('tenants')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0E148B] px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-[#19AEFD]/40 transition-colors hover:bg-[#132795] cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Manage Tenants</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('devices')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/15 cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>SmartLocks</span>
              </button>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Total Estates"
              value={workspace.estates.length}
              detail={`${workspace.buildings.length} buildings · ${workspace.accessPoints.length} access points`}
              icon={Building2}
              tone="accent"
            />
            <MetricCard
              label="Occupied & Vacant Units"
              value={`${occupiedCount} / ${workspace.units.length}`}
              detail={`${vacantCount} vacant units ready for lease`}
              icon={Layers}
            />
            <MetricCard
              label="Active Tenants"
              value={workspace.tenants.length}
              detail={`${workspace.householdMembers.length} household members`}
              icon={Users}
              tone="success"
            />
            <MetricCard
              label="Registered SmartLocks"
              value={orgDevices.length}
              detail={`${onlineOrgDevices} online · ${orgOpenIncidents.length} security alert(s)`}
              icon={Cpu}
              tone={orgOpenIncidents.length > 0 ? 'alert' : 'default'}
            />
          </section>

          <SectionCard
            title={`Estates in ${workspace.organisation.name}`}
            description="Portfolio occupancy and building summary — open Estates & Units to edit."
            noPadding
            action={
              <button
                type="button"
                onClick={() => setActiveTab('hierarchy')}
                className="text-xs font-semibold text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
              >
                Manage Hierarchy
              </button>
            }
          >
            <div className="divide-y divide-slate-100">
              {workspace.estates.map((estate) => {
                const pct =
                  estate.unitCount > 0
                    ? Math.round((estate.occupiedUnits / estate.unitCount) * 100)
                    : 0;
                return (
                  <div
                    key={estate.id}
                    className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-[#111113]">{estate.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{estate.location}</p>
                    </div>
                    <div className="flex flex-col gap-1.5 sm:items-end">
                      <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums">
                        <span>{estate.buildingCount} buildings</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#111113]">
                          {estate.occupiedUnits}/{estate.unitCount} occupied ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-40 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#048A1A]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SectionCard
              title="Visitor Activity"
              description="Active gate passes and recent arrivals"
              noPadding
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('visitors')}
                  className="text-xs font-semibold text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
                >
                  All Visitors
                </button>
              }
            >
              <div className="divide-y divide-slate-100">
                {orgVisitorsAndEvents.invitations.slice(0, 4).map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#111113]">{inv.visitorName}</p>
                      <p className="mt-0.5 truncate text-slate-500">
                        {inv.accessPointLabel} · PIN {inv.pinCode}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-semibold capitalize ${
                        inv.status === 'active'
                          ? 'text-[#048A1A]'
                          : inv.status === 'revoked'
                          ? 'text-red-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard
              title="Recent Access Events"
              description="Latest lock & gate events across this organisation"
              noPadding
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('security')}
                  className="text-xs font-semibold text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
                >
                  Security Log
                </button>
              }
            >
              <div className="divide-y divide-slate-100">
                {orgVisitorsAndEvents.events.slice(0, 4).map((evt) => (
                  <div key={evt.id} className="px-5 py-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111113]">
                        {evt.actorName} ({evt.actorType})
                      </span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {evt.occurredAt.slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">
                      {evt.accessPointName} · {evt.outcome}
                    </p>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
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
                className="text-xs font-semibold text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
              >
                + New Gate Pass
              </button>
            }
          >
            <div className="divide-y divide-slate-100">
              {orgVisitorsAndEvents.invitations.map((inv) => (
                <div key={inv.id} className="px-5 py-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-[#111113]">
                      PIN: {inv.pinCode} (Simulated)
                    </span>
                    <span
                      className={`font-semibold capitalize ${
                        inv.status === 'active'
                          ? 'text-[#048A1A]'
                          : inv.status === 'revoked'
                          ? 'text-red-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#111113]">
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
                          title: res.allowed ? 'Gate Check-In Simulated' : 'Gate Entry Blocked',
                          message: `${inv.visitorName}: ${res.outcome}`,
                        });
                        void refreshWorkspace();
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#111113] hover:bg-slate-50 cursor-pointer"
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
                        className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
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
                    <span className="font-mono font-semibold text-[#111113]">{vp.id}</span>
                    <span>{vp.status}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#111113]">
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
              {orgVisitorsAndEvents.events.map((evt) => (
                <div key={evt.id} className="px-5 py-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-[#111113]">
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
                    <span className="font-semibold text-[#111113]">{evt.actorName}</span>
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
              className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A0F6E] cursor-pointer"
            >
              Create Demo Pass
            </button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
};
