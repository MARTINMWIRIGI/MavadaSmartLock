import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  Cpu,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';
import { BrandMark } from '../../components/common/BrandMark';
import { DemoBanner } from '../../components/common/DemoBanner';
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
  DEMO_SUPPORT_TICKETS,
  DEVICE_TYPE_LABELS,
} from '../../data/demoData';
import { supabase } from '../../lib/supabaseClient';
import { demoPropertyStore, updateOrganisation } from '../../services/propertyService';
import {
  AppRole,
  AuditLogEntry,
  DemoInvoiceRecord,
  LockCommandPhase,
  Organisation,
  ROLE_DEFINITIONS,
  SmartLockDevice,
} from '../../types/portal';

type AdminTab =
  | 'overview'
  | 'organisations'
  | 'devices'
  | 'billing'
  | 'security'
  | 'config';

const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Global Overview', icon: LayoutDashboard },
  { id: 'organisations', label: 'Organisations & Provisioning', icon: Building2 },
  { id: 'devices', label: 'Device Simulator', icon: Cpu },
  { id: 'billing', label: 'Demo Billing', icon: CreditCard },
  { id: 'security', label: 'Audit & Security', icon: ShieldAlert },
  { id: 'config', label: 'Roles & Config', icon: Settings },
];

export const AdminDashboardPage: React.FC = () => {
  const { user, accessToken, supabaseEnabled, signOut } = useAuth();
  const { notify } = useNotification();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [deviceFilter, setDeviceFilter] = useState<'all' | 'online' | 'attention'>('all');
  const [simPhases, setSimPhases] = useState<Record<string, LockCommandPhase>>({});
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

  const filteredDevices = useMemo(() => {
    return DEMO_DEVICES.filter((device) => {
      if (deviceFilter === 'online') return device.connectivity === 'online_simulated';
      if (deviceFilter === 'attention') return device.connectivity !== 'online_simulated';
      return true;
    });
  }, [deviceFilter]);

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

  const triggerSimulatedVerification = (device: SmartLockDevice) => {
    if (device.deviceType === 'estate_gate' && device.physicalState === 'interlock_hold') {
      setSimPhases((prev) => ({ ...prev, [device.id]: 'submitted' }));
      setTimeout(() => {
        setSimPhases((prev) => ({ ...prev, [device.id]: 'blocked_interlock' }));
        notify({
          tone: 'alert',
          title: `${device.id}: Safety Interlock Triggered`,
          message: 'Simulated vehicle gate command blocked by obstruction sensor interlock.',
        });
      }, 450);
      return;
    }

    setSimPhases((prev) => ({ ...prev, [device.id]: 'submitted' }));
    setTimeout(() => {
      setSimPhases((prev) => ({ ...prev, [device.id]: 'accepted' }));
    }, 450);
    setTimeout(() => {
      setSimPhases((prev) => ({ ...prev, [device.id]: 'physically_verified' }));
      notify({
        tone: 'success',
        title: `${device.id}: Physically Verified (Simulated)`,
        message: 'Simulated unlock telemetry completed through all 3 command stages.',
      });
    }, 1100);
  };

  const resetSimulatedDevice = (deviceId: string) => {
    setSimPhases((prev) => ({ ...prev, [deviceId]: 'idle' }));
    notify({
      tone: 'info',
      title: `${deviceId}: Simulator Reset`,
      message: 'Device returned to locked demonstration state.',
    });
  };

  const orgColumns: TableColumn<Organisation>[] = [
    {
      key: 'name',
      header: 'Organisation',
      render: (org) => <span className="font-medium text-slate-900">{org.name}</span>,
    },
    {
      key: 'contact',
      header: 'Primary Contact',
      render: (org) => <span className="text-slate-600">{org.primaryContact}</span>,
    },
    {
      key: 'tier',
      header: 'Tier',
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
      render: (org) => <span className="text-xs font-medium text-blue-700">{org.status}</span>,
    },
    {
      key: 'actions',
      header: 'Manage',
      align: 'right',
      render: (org) => (
        <button
          type="button"
          onClick={() => openEditOrg(org)}
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Edit
        </button>
      ),
    },
  ];

  const invoiceColumns: TableColumn<DemoInvoiceRecord>[] = [
    {
      key: 'id',
      header: 'Invoice ID',
      render: (inv) => (
        <span className="font-mono text-xs font-medium text-slate-900 tabular-nums">{inv.id}</span>
      ),
    },
    {
      key: 'org',
      header: 'Organisation',
      render: (inv) => <span className="text-slate-800">{inv.organisationName}</span>,
    },
    {
      key: 'period',
      header: 'Period',
      render: (inv) => <span className="text-slate-600">{inv.billingPeriod}</span>,
    },
    {
      key: 'amount',
      header: 'Amount (KES)',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-slate-900">{inv.amountKes.toLocaleString('en-KE')}</span>
      ),
    },
    {
      key: 'status',
      header: 'Record Status',
      render: (inv) => <span className="text-xs font-medium text-slate-700">{inv.status}</span>,
    },
  ];

  const currentTabTitle =
    NAV_ITEMS.find((item) => item.id === activeTab)?.label ?? 'Global Overview';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <aside className="hidden w-64 shrink-0 flex-col bg-[#0A192F] text-slate-200 lg:flex">
        <div className="border-b border-slate-800 px-6 py-5">
          <BrandMark tone="light" />
          <p className="mt-2 text-xs text-slate-400">Mavada Super Admin</p>
        </div>

        <nav aria-label="Admin sections" className="flex-1 space-y-1 px-3 py-4">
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
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <p className="truncate text-xs font-medium text-white">{user?.fullName}</p>
          <p className="truncate text-xs text-slate-400">{user?.email}</p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-3 flex w-full min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-[#0A192F] text-slate-200">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <BrandMark tone="light" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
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
                      active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-800 p-4">
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-700 text-xs font-medium text-white"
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
                <p className="text-xs text-slate-500">Mavada Super Admin / {currentTabTitle}</p>
                <h1 className="truncate font-display text-lg font-semibold text-slate-900">
                  {currentTabTitle}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setProvisionModalOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Provision Account</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('devices')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0A192F] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#112442] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Activity className="h-4 w-4" aria-hidden="true" />
                <span>Simulator</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-6xl space-y-6">
            {activeTab === 'overview' && (
              <>
                <section
                  aria-label="Platform summary metrics"
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
                >
                  <MetricCard
                    label="Organisations"
                    value={organisations.length}
                    detail={`${DEMO_ESTATES.length} sample estates`}
                  />
                  <MetricCard
                    label="Simulated Devices"
                    value={DEMO_DEVICES.length}
                    detail="All hardware marked SIMULATED"
                    tone="accent"
                  />
                  <MetricCard
                    label="Open Security Events"
                    value={DEMO_SECURITY_INCIDENTS.filter((i) => i.status !== 'Resolved').length}
                    detail="1 gate safety interlock hold"
                    tone="alert"
                  />
                  <MetricCard
                    label="RBAC Roles Active"
                    value={Object.keys(ROLE_DEFINITIONS).length}
                    detail="Protected by PostgreSQL RLS"
                  />
                </section>

                <SectionCard
                  title="Active Security Alerts (Demo)"
                  description="Hardware safety interlocks and connectivity anomalies across demo estates"
                  noPadding
                  action={
                    <button
                      type="button"
                      onClick={() => setActiveTab('security')}
                      className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                    >
                      View Audit &amp; Logs
                    </button>
                  }
                >
                  <div className="divide-y divide-slate-100">
                    {DEMO_SECURITY_INCIDENTS.map((incident) => (
                      <div
                        key={incident.id}
                        className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-medium text-slate-900 tabular-nums">
                              {incident.id}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                incident.severity === 'High'
                                  ? 'font-semibold text-red-700'
                                  : 'font-medium text-amber-700'
                              }
                            >
                              {incident.severity} Severity
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{incident.organisationName}</span>
                          </div>
                          <p className="mt-1 text-sm text-slate-800">{incident.summary}</p>
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums shrink-0 sm:text-right">
                          <p className="font-medium text-slate-700">{incident.status}</p>
                          <p>{incident.timestamp}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>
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
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0A192F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#112442] cursor-pointer whitespace-nowrap"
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
              <SectionCard
                title="Device Registry & Command Simulator"
                description="All devices below are SIMULATED software models. Gate controllers enforce obstruction safety interlocks."
                noPadding
                action={
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                    {(['all', 'online', 'attention'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setDeviceFilter(mode)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          deviceFilter === mode
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {mode === 'all' ? 'All Devices' : mode === 'online' ? 'Online' : 'Attention'}
                      </button>
                    ))}
                  </div>
                }
              >
                <div className="divide-y divide-slate-100">
                  {filteredDevices.map((device) => {
                    const phase = simPhases[device.id] ?? 'idle';
                    return (
                      <div
                        key={device.id}
                        className="flex flex-col justify-between gap-4 px-5 py-4 lg:flex-row lg:items-center"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              {device.id}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-blue-700">
                              {device.simulationTag}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{DEVICE_TYPE_LABELS[device.deviceType]}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{device.firmwareVersion}</span>
                          </div>
                          <p className="text-sm font-medium text-slate-900">
                            {device.accessPointName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {device.estateName} · {device.locationLabel} · {device.transportMode}
                            {device.batteryPercent !== null
                              ? ` · Battery ${device.batteryPercent}%`
                              : ' · Mains Powered'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <span className="text-xs font-medium text-slate-700">
                            {phase === 'idle' &&
                              (device.physicalState === 'interlock_hold'
                                ? 'Safety Interlock Active'
                                : 'Locked (Simulated)')}
                            {phase === 'submitted' && '1. Command Submitted...'}
                            {phase === 'accepted' && '2. Gateway Accepted...'}
                            {phase === 'physically_verified' &&
                              '3. Physically Verified (Simulated)'}
                            {phase === 'blocked_interlock' &&
                              'Blocked: Safety Interlock Triggered'}
                          </span>

                          <button
                            type="button"
                            onClick={() => setInspectedDevice(device)}
                            className="min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Inspect
                          </button>

                          {phase === 'idle' ? (
                            <button
                              type="button"
                              onClick={() => triggerSimulatedVerification(device)}
                              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Run Unlock Simulation
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => resetSimulatedDevice(device.id)}
                              className="min-h-[38px] rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Reset Simulation
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </SectionCard>
            )}

            {activeTab === 'billing' && (
              <SectionCard
                title="Subscription & Invoice Ledger (Demo Records Only)"
                description="Placeholder ledger. No real billing or M-Pesa payment processing is connected."
                noPadding
              >
                <DataTable
                  columns={invoiceColumns}
                  rows={DEMO_INVOICES}
                  rowKey={(inv) => inv.id}
                />
              </SectionCard>
            )}

            {activeTab === 'security' && (
              <div className="space-y-6">
                <SectionCard
                  title={supabaseEnabled ? 'Global Audit Logs' : 'Audit Log Foundation (Demo)'}
                  description="Append-only security trail recorded server-side on auth, provisioning, and organisation changes."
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
                            Actor: {log.actorEmail ?? 'system'} ({log.actorRole})
                          </p>
                        </div>
                        <span className="font-mono text-xs tabular-nums text-slate-500">
                          {log.createdAt}
                        </span>
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <SectionCard title="Security Incidents (Demo)" noPadding>
                    <div className="divide-y divide-slate-100">
                      {DEMO_SECURITY_INCIDENTS.map((inc) => (
                        <div key={inc.id} className="px-5 py-4">
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="font-mono font-medium text-slate-900">{inc.id}</span>
                            <span className="tabular-nums">{inc.timestamp}</span>
                          </div>
                          <p className="mt-1.5 text-sm text-slate-800">{inc.summary}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {inc.estateName} · Device {inc.deviceId} · Status: {inc.status}
                          </p>
                        </div>
                      ))}
                    </div>
                  </SectionCard>

                  <SectionCard title="Support Tickets (Demo)" noPadding>
                    <div className="divide-y divide-slate-100">
                      {DEMO_SUPPORT_TICKETS.map((tkt) => (
                        <div key={tkt.id} className="px-5 py-4">
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="font-mono font-medium text-slate-900">{tkt.id}</span>
                            <span>{tkt.priority} Priority</span>
                          </div>
                          <p className="mt-1.5 text-sm font-medium text-slate-900">{tkt.subject}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {tkt.requesterName} · {tkt.organisationName} · {tkt.status}
                          </p>
                        </div>
                      ))}
                    </div>
                  </SectionCard>
                </div>
              </div>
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
                        <div key={roleKey} className="rounded-lg border border-slate-200 p-4">
                          <p className="text-xs font-medium text-blue-700">
                            Portal: {def.portal}
                          </p>
                          <p className="mt-1 font-display text-sm font-semibold text-slate-900">
                            {def.label}
                          </p>
                          <p className="mt-1 text-xs text-slate-600">{def.description}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </SectionCard>
            )}
          </div>
        </main>
      </div>

      {/* Device Telemetry Inspector Modal */}
      <Modal
        open={!!inspectedDevice}
        onClose={() => setInspectedDevice(null)}
        title={inspectedDevice ? `${inspectedDevice.id} · ${inspectedDevice.simulationTag}` : ''}
        subtitle={inspectedDevice?.accessPointName}
        footer={
          <button
            type="button"
            onClick={() => setInspectedDevice(null)}
            className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] cursor-pointer"
          >
            Close Inspector
          </button>
        }
      >
        {inspectedDevice && (
          <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">Serial Number</dt>
              <dd className="mt-1 font-mono font-medium text-slate-900">
                {inspectedDevice.serialNumber}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">Device Type</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {DEVICE_TYPE_LABELS[inspectedDevice.deviceType]}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">Transport Layer</dt>
              <dd className="mt-1 font-medium text-slate-900">{inspectedDevice.transportMode}</dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">Firmware &amp; Install Date</dt>
              <dd className="mt-1 font-mono text-slate-900 tabular-nums">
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
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={orgSubmitting}
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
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
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={acctSubmitting}
              className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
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
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={orgSubmitting}
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
            >
              {orgSubmitting ? 'Saving...' : 'Save Organisation'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
