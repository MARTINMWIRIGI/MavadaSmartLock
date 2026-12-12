import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  Cpu,
  CreditCard,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { CommercialBillingWorkspace } from '../../components/commercial/CommercialBillingWorkspace';
import { DeviceManagementWorkspace } from '../../components/devices/DeviceManagementWorkspace';
import { DashboardNavItem, DashboardShell } from '../../components/layout/DashboardShell';
import { NotificationCenterControl } from '../../components/notifications/NotificationCenterControl';
import { OperationalReportsWorkspace } from '../../components/reports/OperationalReportsWorkspace';
import { AccessSecurityWorkspace } from '../../components/security/AccessSecurityWorkspace';
import { MetricCard, SectionCard } from '../../components/ui/Card';
import { DataTable, TableColumn } from '../../components/ui/DataTable';
import { FormField, SelectInput, TextInput } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { InlineNotice } from '../../components/ui/ToastContainer';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import {
  DEMO_AUDIT_LOGS,
  DEMO_DEVICES,
  DEMO_ESTATES,
  DEMO_INVOICES,
  DEMO_ORGANISATIONS,
  DEMO_SECURITY_INCIDENTS,
  DEVICE_TYPE_LABELS,
} from '../../data/demoData';
import { supabase } from '../../lib/supabaseClient';
import { demoPropertyStore, updateOrganisation } from '../../services/propertyService';
import {
  AppRole,
  AuditLogEntry,
  Organisation,
  ROLE_DEFINITIONS,
  SmartLockDevice,
} from '../../types/portal';

type AdminTab =
  | 'overview'
  | 'organisations'
  | 'devices'
  | 'billing'
  | 'reports'
  | 'security'
  | 'config';

const NAV_ITEMS: DashboardNavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'organisations', label: 'Organisations', icon: Building2 },
  { id: 'devices', label: 'SmartLocks & Devices', icon: Cpu },
  { id: 'billing', label: 'Subscriptions & Billing', icon: CreditCard },
  { id: 'reports', label: 'Reports & Exports', icon: BarChart3 },
  { id: 'security', label: 'Security & Audit', icon: ShieldAlert },
  { id: 'config', label: 'Roles & Settings', icon: Settings },
];

export const AdminDashboardPage: React.FC = () => {
  const { user, accessToken, supabaseEnabled, signOut } = useAuth();
  const { notify } = useNotification();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedDevice, setInspectedDevice] = useState<SmartLockDevice | null>(null);

  const [organisations, setOrganisations] = useState<Organisation[]>(() =>
    demoPropertyStore.getAllOrganisations()
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(DEMO_AUDIT_LOGS);

  // Create Organisation Modal State
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgContactName, setOrgContactName] = useState('');
  const [orgContactEmail, setOrgContactEmail] = useState('');
  const [orgSubmitting, setOrgSubmitting] = useState(false);

  // Edit Organisation Modal State
  const [editingOrg, setEditingOrg] = useState<Organisation | null>(null);
  const [editOrgName, setEditOrgName] = useState('');
  const [editOrgContact, setEditOrgContact] = useState('');
  const [editOrgEmail, setEditOrgEmail] = useState('');

  // Provision Account Modal State
  const [provisionModalOpen, setProvisionModalOpen] = useState(false);
  const [acctName, setAcctName] = useState('');
  const [acctEmail, setAcctEmail] = useState('');
  const [acctPassword, setAcctPassword] = useState('');
  const [acctRole, setAcctRole] = useState<AppRole>('org_owner');
  const [acctOrgId, setAcctOrgId] = useState<string>(DEMO_ORGANISATIONS[0].id);
  const [acctSubmitting, setAcctSubmitting] = useState(false);

  useEffect(() => {
    const client = supabase;
    if (!supabaseEnabled || !accessToken || !client) return;

    const loadLiveRecords = async () => {
      const { data: orgRows } = await client
        .from('organisations')
        .select('id, name, slug, plan_tier, status, primary_contact_name')
        .order('created_at', { ascending: false });

      if (orgRows && orgRows.length > 0) {
        setOrganisations(
          orgRows.map((r) => ({
            id: String(r.id),
            name: String(r.name),
            slug: String(r.slug),
            planTier: String(r.plan_tier ?? 'Standard'),
            estateCount: 0,
            unitCount: 0,
            deviceCount: 0,
            status: String(r.status ?? 'active'),
            primaryContact: String(r.primary_contact_name ?? '—'),
          }))
        );
        setAcctOrgId(String(orgRows[0].id));
      }

      const auditResp = await fetch('/api/audit-logs', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (auditResp.ok) {
        const rows = (await auditResp.json()) as Array<{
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
      }
    };

    void loadLiveRecords();
  }, [supabaseEnabled, accessToken]);

  const filteredOrgs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return organisations;
    return organisations.filter(
      (org) =>
        org.name.toLowerCase().includes(q) || org.primaryContact.toLowerCase().includes(q)
    );
  }, [searchQuery, organisations]);

  const onlineDeviceCount = useMemo(
    () => DEMO_DEVICES.filter((d) => d.connectivity === 'online_simulated').length,
    []
  );

  const openAlertsCount = useMemo(
    () => DEMO_SECURITY_INCIDENTS.filter((i) => i.status !== 'Resolved').length,
    []
  );

  const handleCreateOrganisation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim() || !orgSlug.trim()) return;

    if (!supabaseEnabled || !accessToken) {
      const demoOrg: Organisation = {
        id: `org-demo-${Date.now()}`,
        name: `${orgName.trim()} (Demo)`,
        slug: orgSlug.trim().toLowerCase(),
        planTier: 'Standard (Demo)',
        estateCount: 0,
        unitCount: 0,
        deviceCount: 0,
        status: 'Demo Active',
        primaryContact: orgContactName.trim() || 'Assigned Owner',
      };
      setOrganisations((prev) => [demoOrg, ...prev]);
      setOrgModalOpen(false);
      setOrgName('');
      setOrgSlug('');
      notify({
        tone: 'info',
        title: 'Demo Organisation Added Locally',
        message: 'Connect Supabase credentials to persist organisations to PostgreSQL.',
      });
      return;
    }

    setOrgSubmitting(true);
    try {
      const resp = await fetch('/api/admin/organisations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          name: orgName.trim(),
          slug: orgSlug.trim().toLowerCase(),
          planTier: 'Standard',
          primaryContactName: orgContactName.trim(),
          primaryContactEmail: orgContactEmail.trim(),
        }),
      });
      const payload = (await resp.json()) as { id?: string; name?: string; error?: string };
      if (!resp.ok) {
        notify({ tone: 'alert', title: 'Organisation Creation Failed', message: payload.error });
        return;
      }
      setOrganisations((prev) => [
        {
          id: String(payload.id),
          name: String(payload.name),
          slug: orgSlug.trim().toLowerCase(),
          planTier: 'Standard',
          estateCount: 0,
          unitCount: 0,
          deviceCount: 0,
          status: 'active',
          primaryContact: orgContactName.trim() || '—',
        },
        ...prev,
      ]);
      setOrgModalOpen(false);
      setOrgName('');
      setOrgSlug('');
      notify({
        tone: 'success',
        title: 'Organisation Created in Supabase',
        message: `${payload.name} recorded with an immutable audit log entry.`,
      });
    } finally {
      setOrgSubmitting(false);
    }
  };

  const handleProvisionAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acctName.trim() || !acctEmail.trim() || acctPassword.length < 8) {
      notify({
        tone: 'warning',
        title: 'Invalid Input',
        message: 'Enter full name, valid email, and an 8+ character password.',
      });
      return;
    }

    if (!supabaseEnabled || !accessToken) {
      setProvisionModalOpen(false);
      notify({
        tone: 'info',
        title: 'Provisioning Requires Live Supabase',
        message: `Server-side provisioning for ${ROLE_DEFINITIONS[acctRole].label} activates once Supabase keys are configured.`,
      });
      return;
    }

    setAcctSubmitting(true);
    try {
      const resp = await fetch('/api/admin/provision-account', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          fullName: acctName.trim(),
          email: acctEmail.trim(),
          password: acctPassword,
          role: acctRole,
          organisationId: acctRole === 'super_admin' ? undefined : acctOrgId,
        }),
      });
      const payload = (await resp.json()) as { email?: string; role?: AppRole; error?: string };
      if (!resp.ok) {
        notify({ tone: 'alert', title: 'Account Provisioning Failed', message: payload.error });
        return;
      }
      setProvisionModalOpen(false);
      setAcctName('');
      setAcctEmail('');
      setAcctPassword('');
      notify({
        tone: 'success',
        title: 'Account Provisioned Server-Side',
        message: `${payload.email} assigned ${ROLE_DEFINITIONS[acctRole].label} role.`,
      });
    } finally {
      setAcctSubmitting(false);
    }
  };

  const openEditOrg = (org: Organisation) => {
    setEditingOrg(org);
    setEditOrgName(org.name);
    setEditOrgContact(org.primaryContact);
    setEditOrgEmail(org.primaryContactEmail ?? '');
  };

  const handleEditOrganisation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrg || editOrgName.trim().length < 2) return;
    setOrgSubmitting(true);
    try {
      await updateOrganisation(
        { supabaseEnabled, accessToken },
        {
          organisationId: editingOrg.id,
          name: editOrgName.trim(),
          primaryContact: editOrgContact.trim(),
          primaryContactEmail: editOrgEmail.trim(),
        }
      );
      setOrganisations((prev) =>
        prev.map((o) =>
          o.id === editingOrg.id
            ? {
                ...o,
                name: editOrgName.trim(),
                primaryContact: editOrgContact.trim() || o.primaryContact,
                primaryContactEmail: editOrgEmail.trim() || o.primaryContactEmail,
              }
            : o
        )
      );
      notify({
        tone: 'success',
        title: 'Organisation Updated',
        message: `${editOrgName.trim()} saved.`,
      });
      setEditingOrg(null);
    } catch (err) {
      notify({
        tone: 'alert',
        title: 'Organisation Update Failed',
        message: err instanceof Error ? err.message : 'Unable to update organisation.',
      });
    } finally {
      setOrgSubmitting(false);
    }
  };

  const orgColumns: TableColumn<Organisation>[] = [
    {
      key: 'name',
      header: 'Organisation',
      render: (org) => <span className="font-semibold text-[#111113]">{org.name}</span>,
    },
    {
      key: 'contact',
      header: 'Primary Contact',
      render: (org) => <span className="text-slate-600">{org.primaryContact}</span>,
    },
    {
      key: 'tier',
      header: 'Plan Tier',
      render: (org) => <span className="text-slate-600">{org.planTier}</span>,
    },
    {
      key: 'estates',
      header: 'Estates',
      align: 'right',
      render: (org) => <span className="text-slate-700">{org.estateCount}</span>,
    },
    {
      key: 'units',
      header: 'Units',
      align: 'right',
      render: (org) => <span className="text-slate-700">{org.unitCount}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (org) => <span className="text-xs font-semibold text-[#048A1A]">{org.status}</span>,
    },
    {
      key: 'actions',
      header: 'Manage',
      align: 'right',
      render: (org) => (
        <button
          type="button"
          onClick={() => openEditOrg(org)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#111113] transition-colors hover:bg-slate-50 cursor-pointer"
        >
          Edit
        </button>
      ),
    },
  ];

  return (
    <DashboardShell
      portalLabel="Super Admin Console"
      breadcrumbPrefix="Mavada Super Admin"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as AdminTab)}
      navLayoutId="admin-nav-active"
      userFullName={user?.fullName}
      userEmail={user?.email}
      onSignOut={() => void signOut()}
      headerActions={
        <>
          <NotificationCenterControl
            portalScope="admin"
            userEmail={user?.email ?? 'admin@mavadatech.co.ke'}
            authCtx={{ supabaseEnabled, accessToken }}
            onNavigateTab={(tabId) => setActiveTab(tabId as AdminTab)}
            onNotify={notify}
          />
          <button
            type="button"
            onClick={() => setProvisionModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#111113] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="h-4 w-4 text-[#0E148B]" aria-hidden="true" />
            <span className="hidden sm:inline">Provision Account</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('devices')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0E148B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A0F6E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Activity className="h-4 w-4" aria-hidden="true" />
            <span>Simulator</span>
          </button>
        </>
      }
    >
      {activeTab === 'overview' && (
        <>
          {/* Compact Welcome Header */}
          <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#0C1A4B] bg-[#07102E] p-6 text-white sm:flex-row sm:items-center mavada-navy-grid">
            <div>
              <p className="text-xs font-semibold text-[#19AEFD]">
                Mavada Technologies · Platform Operations
              </p>
              <h2 className="mt-1 font-display text-xl font-bold tracking-tight sm:text-2xl">
                Welcome back, {user?.fullName ?? 'Platform Administrator'}
              </h2>
              <p className="mt-1 text-xs text-slate-300 sm:text-sm">
                Oversee customer organisations, registered SmartLocks, subscriptions, and security telemetry.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setOrgModalOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0E148B] px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-[#19AEFD]/40 transition-colors hover:bg-[#132795] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New Organisation</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('billing')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/15 cursor-pointer whitespace-nowrap"
              >
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Subscriptions</span>
              </button>
            </div>
          </section>

          {/* Key Statistics */}
          <section
            aria-label="Platform summary metrics"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <MetricCard
              label="Customer Organisations"
              value={organisations.length}
              detail={`${DEMO_ESTATES.length} active estates`}
              icon={Building2}
              tone="accent"
            />
            <MetricCard
              label="Registered Devices"
              value={DEMO_DEVICES.length}
              detail={`${onlineDeviceCount}/${DEMO_DEVICES.length} online`}
              icon={Cpu}
              tone="success"
            />
            <MetricCard
              label="Security Alerts"
              value={openAlertsCount}
              detail="Gate interlock & telemetry checks"
              icon={ShieldAlert}
              tone={openAlertsCount > 0 ? 'alert' : 'default'}
            />
            <MetricCard
              label="RBAC Roles Active"
              value={Object.keys(ROLE_DEFINITIONS).length}
              detail="Protected by PostgreSQL RLS"
              icon={ShieldCheck}
            />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Organisations Snapshot */}
            <SectionCard
              title="Organisations Overview"
              description="Customer portfolios provisioned on Mavada SmartLock"
              noPadding
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('organisations')}
                  className="text-xs font-semibold text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
                >
                  Manage All
                </button>
              }
            >
              <div className="divide-y divide-slate-100">
                {organisations.slice(0, 4).map((org) => (
                  <div
                    key={org.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#111113]">{org.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {org.primaryContact} · {org.planTier}
                      </p>
                    </div>
                    <div className="text-right text-xs tabular-nums shrink-0">
                      <p className="font-semibold text-[#048A1A]">{org.status}</p>
                      <p className="text-slate-500">{org.unitCount} units</p>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>

            {/* Security Alerts */}
            <SectionCard
              title="Security Alerts & Interlocks"
              description="Hardware safety holds and recent platform events"
              noPadding
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('security')}
                  className="text-xs font-semibold text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
                >
                  Security Center
                </button>
              }
            >
              <div className="divide-y divide-slate-100">
                {DEMO_SECURITY_INCIDENTS.map((incident) => (
                  <div key={incident.id} className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-slate-500">
                        <span className="font-mono font-semibold text-[#111113] tabular-nums">
                          {incident.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            incident.severity === 'High'
                              ? 'font-semibold text-red-700'
                              : 'font-semibold text-amber-700'
                          }
                        >
                          {incident.severity} Severity
                        </span>
                      </div>
                      <span className="font-medium text-slate-700">{incident.status}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-800">{incident.summary}</p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      {incident.organisationName} · {incident.timestamp}
                    </p>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Subscription & Invoice Overview */}
            <SectionCard
              title="Subscription & Invoice Snapshot"
              description="Recent commercial billing records across customer accounts"
              noPadding
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('billing')}
                  className="text-xs font-semibold text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
                >
                  Open Billing
                </button>
              }
            >
              <div className="divide-y divide-slate-100">
                {DEMO_INVOICES.slice(0, 4).map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#111113]">
                        {inv.organisationName}
                      </p>
                      <p className="mt-0.5 font-mono text-slate-500 tabular-nums">
                        {inv.id} · {inv.billingPeriod}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="font-mono font-semibold text-[#111113]">
                        KES {inv.amountKes.toLocaleString('en-KE')}
                      </p>
                      <p className="mt-0.5 text-slate-500">{inv.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>

            {/* Recent Activity */}
            <SectionCard
              title="Recent Platform Activity"
              description="Latest audited actions across roles and organisations"
              noPadding
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('reports')}
                  className="text-xs font-semibold text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
                >
                  View Reports
                </button>
              }
            >
              <div className="divide-y divide-slate-100">
                {auditLogs.slice(0, 4).map((log) => (
                  <div key={log.id} className="px-5 py-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[#0E148B]">{log.action}</span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {log.createdAt.slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">
                      {log.actorEmail ?? 'System'} ({log.actorRole}) · {log.targetType}
                    </p>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {activeTab === 'organisations' && (
        <SectionCard
          title="Customer Organisations"
          description="Multi-tenant isolation enforced via Supabase Row Level Security"
          noPadding
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-48 sm:w-56">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <TextInput
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter organisations..."
                  className="pl-9 min-h-[38px]"
                />
              </div>
              <button
                type="button"
                onClick={() => setOrgModalOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0E148B] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0A0F6E] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New Organisation</span>
              </button>
            </div>
          }
        >
          <DataTable
            columns={orgColumns}
            rows={filteredOrgs}
            rowKey={(org) => org.id}
          />
        </SectionCard>
      )}

      {activeTab === 'devices' && (
        <DeviceManagementWorkspace
          scopeMode="global"
          authCtx={{ supabaseEnabled, accessToken }}
          canManageDevices={true}
          canSimulateEvents={true}
          onNotify={notify}
        />
      )}

      {activeTab === 'billing' && (
        <CommercialBillingWorkspace
          scopeMode="global"
          authCtx={{ supabaseEnabled, accessToken }}
          actor={{
            email: user?.email ?? 'admin@mavadatech.co.ke',
            role: user?.role ?? 'super_admin',
          }}
          canManageCommercial={true}
          canManagePlans={true}
          onNotify={notify}
        />
      )}

      {activeTab === 'reports' && (
        <OperationalReportsWorkspace
          scopeMode="global"
          authCtx={{ supabaseEnabled, accessToken }}
          canViewRevenueReport={true}
          onNotify={notify}
        />
      )}

      {activeTab === 'security' && (
        <AccessSecurityWorkspace
          scopeMode="global"
          authCtx={{ supabaseEnabled, accessToken }}
          actor={{
            name: user?.fullName ?? 'Super Admin',
            email: user?.email ?? 'admin@mavadatech.co.ke',
            role: user?.role ?? 'super_admin',
          }}
          canManagePermissions={true}
          canAuthoriseCommands={true}
          onNotify={notify}
        />
      )}

      {activeTab === 'config' && (
        <SectionCard
          title="Role Definitions & Security Safeguards"
          description="All 9 platform and organisation roles enforced by backend endpoints and PostgreSQL RLS."
        >
          <div className="space-y-4">
            <InlineNotice
              tone="info"
              title="Privileged Provisioning Boundary"
              message="Public tenant registration cannot create Super Admin or staff roles. Service-role credentials remain strictly on the Express server."
            />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(ROLE_DEFINITIONS) as AppRole[]).map((roleKey) => {
                const def = ROLE_DEFINITIONS[roleKey];
                return (
                  <div
                    key={roleKey}
                    className="rounded-xl border border-[#C9E0FF] bg-[#F4F9FF] p-4"
                  >
                    <p className="text-xs font-semibold text-[#0E148B]">
                      Portal: {def.portal}
                    </p>
                    <p className="mt-1 font-display text-sm font-bold text-[#07102E]">
                      {def.label}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      {def.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </SectionCard>
      )}

      {/* Device Telemetry Inspector Modal */}
      <Modal
        open={!!inspectedDevice}
        onClose={() => setInspectedDevice(null)}
        title={inspectedDevice ? `${inspectedDevice.id} · ${inspectedDevice.serialNumber}` : ''}
        subtitle={inspectedDevice?.accessPointName}
        footer={
          <button
            type="button"
            onClick={() => setInspectedDevice(null)}
            className="min-h-[40px] rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132795] cursor-pointer"
          >
            Close Inspector
          </button>
        }
      >
        {inspectedDevice && (
          <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-[#E3EEFF] bg-[#F4F9FF] p-3.5">
              <dt className="text-[#0E148B]/75">Serial Number</dt>
              <dd className="mt-1 font-mono font-semibold text-[#07102E]">
                {inspectedDevice.serialNumber}
              </dd>
            </div>
            <div className="rounded-xl border border-[#E3EEFF] bg-[#F4F9FF] p-3.5">
              <dt className="text-[#0E148B]/75">Device Type</dt>
              <dd className="mt-1 font-semibold text-[#07102E]">
                {DEVICE_TYPE_LABELS[inspectedDevice.deviceType]}
              </dd>
            </div>
            <div className="rounded-xl border border-[#E3EEFF] bg-[#F4F9FF] p-3.5">
              <dt className="text-[#0E148B]/75">Transport Layer</dt>
              <dd className="mt-1 font-semibold text-[#07102E]">
                {inspectedDevice.transportMode.replace(/\s*\([^)]*Simulated[^)]*\)/gi, '')}
              </dd>
            </div>
            <div className="rounded-xl border border-[#E3EEFF] bg-[#F4F9FF] p-3.5">
              <dt className="text-[#0E148B]/75">Firmware &amp; Install Date</dt>
              <dd className="mt-1 font-mono text-[#07102E] tabular-nums">
                {inspectedDevice.firmwareVersion} · {inspectedDevice.installedAt}
              </dd>
            </div>
          </dl>
        )}
      </Modal>

      {/* Create Organisation Modal */}
      <Modal
        open={orgModalOpen}
        onClose={() => setOrgModalOpen(false)}
        title="Create Organisation"
        subtitle="Server-side Super Admin action recorded in audit logs"
      >
        <form onSubmit={handleCreateOrganisation} className="space-y-4">
          <FormField id="new-org-name" label="Organisation Name">
            <TextInput
              id="new-org-name"
              value={orgName}
              onChange={(e) => {
                const v = e.target.value;
                setOrgName(v);
                setOrgSlug(
                  v
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '')
                );
              }}
              placeholder="e.g. Riverside Court Management"
            />
          </FormField>
          <FormField id="new-org-slug" label="URL Slug">
            <TextInput
              id="new-org-slug"
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
              placeholder="riverside-court"
            />
          </FormField>
          <FormField id="new-org-contact" label="Primary Contact Name">
            <TextInput
              id="new-org-contact"
              value={orgContactName}
              onChange={(e) => setOrgContactName(e.target.value)}
              placeholder="e.g. Catherine Wanjiru"
            />
          </FormField>
          <FormField id="new-org-email" label="Primary Contact Email">
            <TextInput
              id="new-org-email"
              type="email"
              value={orgContactEmail}
              onChange={(e) => setOrgContactEmail(e.target.value)}
              placeholder="owner@riversidecourt.co.ke"
            />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setOrgModalOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={orgSubmitting}
              className="min-h-[40px] rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A0F6E] disabled:opacity-60 cursor-pointer"
            >
              {orgSubmitting ? 'Creating...' : 'Create Organisation'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Provision Account Modal */}
      <Modal
        open={provisionModalOpen}
        onClose={() => setProvisionModalOpen(false)}
        title="Provision User Account"
        subtitle="Creates Supabase Auth user, profile, and role assignment server-side"
      >
        <form onSubmit={handleProvisionAccount} className="space-y-4">
          <FormField id="prov-name" label="Full Name">
            <TextInput
              id="prov-name"
              value={acctName}
              onChange={(e) => setAcctName(e.target.value)}
              placeholder="e.g. Peter Kamau"
            />
          </FormField>
          <FormField id="prov-email" label="Email Address">
            <TextInput
              id="prov-email"
              type="email"
              value={acctEmail}
              onChange={(e) => setAcctEmail(e.target.value)}
              placeholder="user@organisation.co.ke"
            />
          </FormField>
          <FormField id="prov-password" label="Initial Password (8+ chars)">
            <TextInput
              id="prov-password"
              type="password"
              value={acctPassword}
              onChange={(e) => setAcctPassword(e.target.value)}
              placeholder="Minimum 8 characters"
            />
          </FormField>
          <FormField id="prov-role" label="Assigned Role">
            <SelectInput
              id="prov-role"
              value={acctRole}
              onChange={(e) => setAcctRole(e.target.value as AppRole)}
            >
              {(Object.keys(ROLE_DEFINITIONS) as AppRole[]).map((key) => (
                <option key={key} value={key}>
                  {ROLE_DEFINITIONS[key].label}
                </option>
              ))}
            </SelectInput>
          </FormField>
          {acctRole !== 'super_admin' && (
            <FormField id="prov-org" label="Target Organisation">
              <SelectInput
                id="prov-org"
                value={acctOrgId}
                onChange={(e) => setAcctOrgId(e.target.value)}
              >
                {organisations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setProvisionModalOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={acctSubmitting}
              className="min-h-[40px] rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A0F6E] disabled:opacity-60 cursor-pointer"
            >
              {acctSubmitting ? 'Provisioning...' : 'Provision Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Organisation Modal */}
      <Modal
        open={Boolean(editingOrg)}
        onClose={() => setEditingOrg(null)}
        title="Edit Organisation"
        subtitle={editingOrg?.slug}
      >
        <form onSubmit={handleEditOrganisation} className="space-y-4">
          <FormField id="adm-edit-org-name" label="Organisation Name">
            <TextInput
              id="adm-edit-org-name"
              value={editOrgName}
              onChange={(e) => setEditOrgName(e.target.value)}
            />
          </FormField>
          <FormField id="adm-edit-org-contact" label="Primary Contact Name">
            <TextInput
              id="adm-edit-org-contact"
              value={editOrgContact}
              onChange={(e) => setEditOrgContact(e.target.value)}
            />
          </FormField>
          <FormField id="adm-edit-org-email" label="Primary Contact Email">
            <TextInput
              id="adm-edit-org-email"
              type="email"
              value={editOrgEmail}
              onChange={(e) => setEditOrgEmail(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditingOrg(null)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={orgSubmitting}
              className="min-h-[40px] rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A0F6E] disabled:opacity-60 cursor-pointer"
            >
              {orgSubmitting ? 'Saving...' : 'Save Organisation'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
};
