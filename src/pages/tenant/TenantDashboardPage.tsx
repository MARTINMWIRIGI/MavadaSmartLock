import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Battery,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  Home,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
  Wifi,
  Wrench,
} from 'lucide-react';
import { BrandMark } from '../../components/common/BrandMark';
import {
  DashboardLoadingSkeleton,
  MAVADA_EASE,
  TabContentTransition,
} from '../../components/motion/MotionPrimitives';
import { PWAInstallButton } from '../../components/pwa/PWAInstallButton';
import { TenantProfileAndHouseholdView } from '../../components/tenant/TenantProfileAndHouseholdView';
import { TenantSupportRequestsView } from '../../components/tenant/TenantSupportRequestsView';
import { VisitorManagementView } from '../../components/tenant/VisitorManagementView';
import { MetricCard, SectionCard } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { InlineNotice } from '../../components/ui/ToastContainer';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { DEVICE_TYPE_LABELS } from '../../data/demoData';
import {
  fetchNotificationPreferences,
  saveNotificationPreferences,
} from '../../services/commercialService';
import {
  demoTenantStore,
  fetchTenantWorkspace,
  markAllTenantNotificationsRead,
  markTenantNotificationRead,
} from '../../services/tenantService';
import type {
  LockCommandPhase,
  NotificationCategory,
  NotificationPreferenceRecord,
  SmartLockDevice,
  TenantWorkspaceData,
} from '../../types/portal';

type TenantTab = 'overview' | 'locks' | 'visitors' | 'history' | 'requests' | 'unit';

const DESKTOP_TABS: { id: TenantTab; label: string }[] = [
  { id: 'overview', label: 'Home' },
  { id: 'locks', label: 'My SmartLocks' },
  { id: 'visitors', label: 'Visitors' },
  { id: 'history', label: 'Access History' },
  { id: 'requests', label: 'Maintenance' },
  { id: 'unit', label: 'Household & Profile' },
];

export const TenantDashboardPage: React.FC = () => {
  const { user, accessToken, supabaseEnabled, signOut } = useAuth();
  const { notify } = useNotification();

  const authCtx = useMemo(
    () => ({ supabaseEnabled, accessToken }),
    [supabaseEnabled, accessToken]
  );

  const [activeTab, setActiveTab] = useState<TenantTab>('overview');
  const [workspace, setWorkspace] = useState<TenantWorkspaceData>(() =>
    demoTenantStore.getWorkspace(undefined, user?.email)
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [commandPhases, setCommandPhases] = useState<Record<string, LockCommandPhase>>({});
  const [historyFilter, setHistoryFilter] = useState<'all' | 'Tenant' | 'Visitor'>('all');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifModalTab, setNotifModalTab] = useState<'inbox' | 'preferences'>('inbox');
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferenceRecord | null>(null);
  const [savingNotifPrefs, setSavingNotifPrefs] = useState(false);

  const refreshWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchTenantWorkspace(authCtx, user?.email);
      setWorkspace(data);
      const pref = await fetchNotificationPreferences(
        authCtx,
        'tenant',
        data.profile.email,
        data.organisation.id
      );
      setNotifPrefs(pref);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load your resident workspace.'
      );
    } finally {
      setLoading(false);
    }
  }, [authCtx, user?.email]);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  const unreadNotifications = useMemo(
    () => workspace.notifications.filter((n) => !n.isRead).length,
    [workspace.notifications]
  );

  const activeVisitorCount = useMemo(
    () => workspace.visitorInvitations.filter((v) => v.status === 'active').length,
    [workspace.visitorInvitations]
  );

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') return workspace.accessHistory;
    return workspace.accessHistory.filter((evt) => evt.actorType === historyFilter);
  }, [workspace.accessHistory, historyFilter]);

  const handleSimulatedUnlock = (device: SmartLockDevice) => {
    if (workspace.profile.accessStatus !== 'active') {
      notify({
        tone: 'alert',
        title: 'Resident Access Suspended',
        message: 'Contact estate management to restore lock access.',
      });
      return;
    }
    const current = commandPhases[device.id] ?? 'idle';
    if (current === 'submitted' || current === 'accepted') return;

    setCommandPhases((prev) => ({ ...prev, [device.id]: 'submitted' }));

    setTimeout(() => {
      setCommandPhases((prev) => ({ ...prev, [device.id]: 'accepted' }));
    }, 450);

    setTimeout(() => {
      setCommandPhases((prev) => ({ ...prev, [device.id]: 'physically_verified' }));
      if (!supabaseEnabled) {
        demoTenantStore.recordResidentSimulatedUnlock(device, undefined, user?.email);
        void refreshWorkspace();
      }
      notify({
        tone: 'success',
        title: `${device.accessPointName} (Simulated)`,
        message: 'Simulated physical verification complete. No real hardware actuated.',
      });
    }, 1150);
  };

  const handleResetLock = (deviceId: string) => {
    setCommandPhases((prev) => ({ ...prev, [deviceId]: 'idle' }));
  };

  const handleMarkRead = async (id: string) => {
    try {
      await markTenantNotificationRead(authCtx, id, user?.email);
      await refreshWorkspace();
    } catch {
      // ignore transient click error
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllTenantNotificationsRead(authCtx, user?.email);
      await refreshWorkspace();
      notify({ tone: 'info', title: 'All notifications marked as read' });
    } catch {
      // ignore
    }
  };

  const tenantAccessActive = workspace.profile.accessStatus === 'active';
  const primaryDevice = workspace.assignedDevices[0];

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#111113] flex flex-col pb-20 md:pb-8">
      {/* Compact Sticky App Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <BrandMark size="sm" />

          <nav
            aria-label="Tenant portal sections"
            className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600"
          >
            {DESKTOP_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative py-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active ? 'text-[#0E148B] font-semibold' : 'hover:text-[#111113]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <motion.span
                      layoutId="tenant-desktop-tab"
                      transition={{ duration: 0.2, ease: MAVADA_EASE }}
                      className="absolute inset-x-0 -bottom-[11px] h-0.5 rounded-full bg-[#0E148B]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label={`Notifications (${unreadNotifications} unread)`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#111113] transition-colors hover:bg-slate-50 cursor-pointer"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0E148B] px-1 text-[10px] font-semibold text-white tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <PWAInstallButton variant="subtle" />
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label="Sign out"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-6">
          {loadError && (
            <InlineNotice tone="alert" title="Tenant Workspace Error" message={loadError} />
          )}

          {loading && <DashboardLoadingSkeleton message="Loading resident access data..." />}

          {/* Resident Hero Banner */}
          <section className="rounded-2xl border border-[#0C1A4B] bg-[#07102E] p-5 text-white shadow-sm sm:p-6 mavada-navy-grid">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold text-[#19AEFD]">
                  {workspace.organisation.name} · {workspace.estate?.name ?? 'Residence'}
                </p>
                <h1 className="mt-1 font-display text-xl font-bold tracking-tight sm:text-2xl">
                  {workspace.unit?.unitCode ?? 'Assigned Unit'} · {workspace.profile.fullName}
                </h1>
                <p className="mt-1 text-xs text-slate-300 tabular-nums">
                  {workspace.building?.name ?? 'Building'} · {workspace.floor?.label ?? 'Floor'} ·
                  Lease{' '}
                  {workspace.profile.leaseStart && workspace.profile.leaseEnd
                    ? `${workspace.profile.leaseStart} → ${workspace.profile.leaseEnd}`
                    : 'Active'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 sm:flex-col sm:items-end">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold capitalize ${
                    tenantAccessActive
                      ? 'bg-[#03B624]/15 text-[#4ADE80]'
                      : 'bg-amber-500/20 text-amber-200'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Access {workspace.profile.accessStatus}</span>
                </span>
                <span className="text-[11px] text-slate-300">
                  Mavada SmartLock Resident Portal
                </span>
              </div>
            </div>
          </section>

          <TabContentTransition tabKey={activeTab} className="space-y-6">
            {activeTab === 'overview' && (
              <>
                <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  <MetricCard
                    label="Assigned Locks"
                    value={workspace.assignedDevices.length || workspace.accessPoints.length}
                    detail="Ready for access"
                    icon={KeyRound}
                    tone="accent"
                  />
                  <MetricCard
                    label="Active Visitor Passes"
                    value={activeVisitorCount}
                    detail={`${workspace.visitorInvitations.length} total invitations`}
                    icon={UserCheck}
                    tone="success"
                  />
                  <MetricCard
                    label="Household Members"
                    value={workspace.householdMembers.length}
                    detail={workspace.unit?.unitCode ?? 'Resident unit'}
                    icon={Users}
                  />
                  <MetricCard
                    label="Unread Alerts"
                    value={unreadNotifications}
                    detail={`${workspace.requests.length} logged tickets`}
                    icon={Bell}
                  />
                </section>

                {/* Primary Door Quick Access + Quick Actions */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {primaryDevice && (
                    <div className="lg:col-span-5">
                      <SectionCard
                        title="Primary Access Lock"
                        description={`${primaryDevice.accessPointName} · ${primaryDevice.locationLabel}`}
                      >
                        {(() => {
                          const phase = commandPhases[primaryDevice.id] ?? 'idle';
                          const isVerified = phase === 'physically_verified';
                          const isPending = phase === 'submitted' || phase === 'accepted';
                          return (
                            <div className="space-y-4">
                              <div className="flex items-center justify-between text-xs text-slate-600">
                                <span className="inline-flex items-center gap-1.5 font-medium text-[#048A1A]">
                                  <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                                  {primaryDevice.connectivity === 'online_simulated'
                                    ? 'Online (Simulated)'
                                    : 'Attention Needed'}
                                </span>
                                {primaryDevice.batteryPercent !== null && (
                                  <span className="inline-flex items-center gap-1 tabular-nums">
                                    <Battery className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                                    {primaryDevice.batteryPercent}%
                                  </span>
                                )}
                              </div>

                              <div className="rounded-xl bg-[#F7F9FC] p-3.5 text-xs">
                                <p className="font-semibold text-[#111113]">
                                  {phase === 'idle' && 'Locked · Ready to Unlock'}
                                  {phase === 'submitted' && '1/3 Sending command...'}
                                  {phase === 'accepted' && '2/3 Device acknowledged...'}
                                  {phase === 'physically_verified' &&
                                    '3/3 Unlocked (Simulated Verification)'}
                                </p>
                              </div>

                              {isVerified ? (
                                <button
                                  type="button"
                                  onClick={() => handleResetLock(primaryDevice.id)}
                                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-[#111113] hover:bg-slate-50 cursor-pointer"
                                >
                                  <Lock className="h-4 w-4" aria-hidden="true" />
                                  <span>Return to Locked State</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isPending || !tenantAccessActive}
                                  onClick={() => handleSimulatedUnlock(primaryDevice)}
                                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0E148B] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0A0F6E] disabled:bg-slate-300 disabled:text-slate-600 cursor-pointer"
                                >
                                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                                  <span>
                                    {isPending ? 'Verifying Lock...' : 'Unlock Primary Door'}
                                  </span>
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </SectionCard>
                    </div>
                  )}

                  <div className={primaryDevice ? 'lg:col-span-7' : 'lg:col-span-12'}>
                    <SectionCard
                      title="Quick Resident Actions"
                      description="Common tasks for your residence and guests"
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveTab('locks')}
                          className="flex min-h-[54px] items-center justify-center gap-2 rounded-xl bg-[#07102E] px-3 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#0C1A4B] cursor-pointer"
                        >
                          <KeyRound className="h-4 w-4 shrink-0 text-[#19AEFD]" aria-hidden="true" />
                          <span>All SmartLocks</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('visitors')}
                          className="flex min-h-[54px] items-center justify-center gap-2 rounded-xl bg-[#0E148B] px-3 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#0A0F6E] cursor-pointer"
                        >
                          <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Invite Visitor</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('unit')}
                          className="flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F7F9FC] px-3 py-3 text-xs font-semibold text-[#111113] transition-colors hover:bg-slate-100 cursor-pointer"
                        >
                          <Users className="h-4 w-4 shrink-0 text-[#0E148B]" aria-hidden="true" />
                          <span>Household</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('requests')}
                          className="flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F7F9FC] px-3 py-3 text-xs font-semibold text-[#111113] transition-colors hover:bg-slate-100 cursor-pointer"
                        >
                          <Wrench className="h-4 w-4 shrink-0 text-[#048A1A]" aria-hidden="true" />
                          <span>Maintenance</span>
                        </button>
                      </div>
                    </SectionCard>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <SectionCard
                    title="Recent Notifications"
                    noPadding
                    action={
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(true)}
                        className="text-xs font-semibold text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
                      >
                        View All
                      </button>
                    }
                  >
                    <div className="divide-y divide-slate-100">
                      {workspace.notifications.slice(0, 3).map((notif) => (
                        <div key={notif.id} className="px-5 py-3.5">
                          <div className="flex items-center justify-between text-xs">
                            <span
                              className={`font-semibold ${
                                notif.isRead ? 'text-slate-700' : 'text-[#0E148B]'
                              }`}
                            >
                              {notif.title}
                            </span>
                            <span className="font-mono text-slate-400 tabular-nums">
                              {notif.createdAt.slice(0, 16)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">{notif.message}</p>
                        </div>
                      ))}
                    </div>
                  </SectionCard>

                  <SectionCard
                    title="Recent Access Events"
                    noPadding
                    action={
                      <button
                        type="button"
                        onClick={() => setActiveTab('history')}
                        className="text-xs font-semibold text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
                      >
                        Full History
                      </button>
                    }
                  >
                    <div className="divide-y divide-slate-100">
                      {workspace.accessHistory.slice(0, 3).map((evt) => (
                        <div key={evt.id} className="px-5 py-3.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#111113]">
                              {evt.accessPointName}
                            </span>
                            <span className="font-mono text-slate-400 tabular-nums">
                              {evt.occurredAt.slice(0, 16).replace('T', ' ')}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            {evt.actorName} ({evt.actorType}) · {evt.outcome}
                          </p>
                        </div>
                      ))}
                    </div>
                  </SectionCard>
                </div>
              </>
            )}

            {activeTab === 'locks' && (
              <div className="space-y-4">
                {workspace.assignedDevices.length === 0 ? (
                  <SectionCard
                    title="Permitted Access Points"
                    description="SmartLock hardware telemetry appears once hardware profiles are paired."
                  >
                    <div className="space-y-2 text-xs text-slate-600">
                      {workspace.accessPoints.map((ap) => (
                        <div
                          key={ap.id}
                          className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3"
                        >
                          <span className="font-semibold text-[#111113]">{ap.name}</span>
                          <span>{DEVICE_TYPE_LABELS[ap.deviceType]}</span>
                        </div>
                      ))}
                    </div>
                  </SectionCard>
                ) : (
                  <section
                    aria-label="Assigned smart locks"
                    className="grid grid-cols-1 gap-4 lg:grid-cols-3"
                  >
                    {workspace.assignedDevices.map((device) => {
                      const phase = commandPhases[device.id] ?? 'idle';
                      const isVerified = phase === 'physically_verified';
                      const isPending = phase === 'submitted' || phase === 'accepted';

                      return (
                        <article
                          key={device.id}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 transition-all duration-200 hover:shadow-sm"
                        >
                          <div>
                            <div className="flex items-center justify-between text-xs text-slate-500">
                              <span className="font-mono font-semibold text-[#111113]">
                                {device.id}
                              </span>
                              <span className="font-semibold text-[#0E148B]">
                                {device.simulationTag}
                              </span>
                            </div>

                            <h2 className="mt-2 font-display text-lg font-bold text-[#111113]">
                              {device.accessPointName}
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {DEVICE_TYPE_LABELS[device.deviceType]} · {device.locationLabel}
                            </p>

                            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
                              <span className="inline-flex items-center gap-1.5 font-medium">
                                <Wifi
                                  className={`h-3.5 w-3.5 ${
                                    device.connectivity === 'online_simulated'
                                      ? 'text-[#048A1A]'
                                      : 'text-amber-600'
                                  }`}
                                  aria-hidden="true"
                                />
                                {device.connectivity === 'online_simulated'
                                  ? 'Online (Simulated)'
                                  : device.connectivity === 'degraded_simulated'
                                  ? 'Degraded (Simulated)'
                                  : 'Offline (Simulated)'}
                              </span>
                              {device.batteryPercent !== null ? (
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Battery className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                                  {device.batteryPercent}%
                                </span>
                              ) : (
                                <span>Mains Powered</span>
                              )}
                            </div>

                            <p className="mt-1.5 text-[11px] text-slate-400">
                              {device.transportMode} · Last seen {device.lastCommunication}
                            </p>

                            <div className="mt-4 rounded-xl bg-[#F7F9FC] p-3.5 text-xs">
                              <p className="font-semibold text-slate-700">Lock Verification State</p>
                              <div className="mt-1.5 flex items-center gap-2">
                                {phase === 'idle' && (
                                  <>
                                    <Lock className="h-4 w-4 text-slate-600" aria-hidden="true" />
                                    <span className="font-medium text-slate-800">
                                      Locked (Ready for simulated test)
                                    </span>
                                  </>
                                )}
                                {phase === 'submitted' && (
                                  <>
                                    <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
                                    <span className="font-medium text-amber-800">
                                      1/3 Sent to Transport — Not yet confirmed
                                    </span>
                                  </>
                                )}
                                {phase === 'accepted' && (
                                  <>
                                    <Clock className="h-4 w-4 text-[#0E148B]" aria-hidden="true" />
                                    <span className="font-medium text-[#0E148B]">
                                      2/3 Acknowledged — Confirming physical state
                                    </span>
                                  </>
                                )}
                                {phase === 'physically_verified' && (
                                  <>
                                    <CheckCircle2
                                      className="h-4 w-4 text-[#048A1A]"
                                      aria-hidden="true"
                                    />
                                    <span className="font-semibold text-[#048A1A]">
                                      3/3 Physically Confirmed Unlock (Simulated)
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="mt-5">
                            {isVerified ? (
                              <button
                                type="button"
                                onClick={() => handleResetLock(device.id)}
                                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-[#111113] transition-colors hover:bg-slate-50 cursor-pointer"
                              >
                                <Lock className="h-4 w-4" aria-hidden="true" />
                                <span>Return to Locked State</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isPending || !tenantAccessActive}
                                onClick={() => handleSimulatedUnlock(device)}
                                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0E148B] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0A0F6E] disabled:bg-slate-300 disabled:text-slate-600 cursor-pointer"
                              >
                                <KeyRound className="h-4 w-4" aria-hidden="true" />
                                <span>
                                  {isPending
                                    ? 'Verifying Physical Lock...'
                                    : 'Simulate Unlock Command'}
                                </span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </section>
                )}
              </div>
            )}

            {activeTab === 'visitors' && (
              <VisitorManagementView
                invitations={workspace.visitorInvitations}
                accessEvents={workspace.accessHistory}
                accessPoints={workspace.accessPoints}
                estate={workspace.estate}
                unit={workspace.unit}
                userEmail={user?.email}
                tenantAccessActive={tenantAccessActive}
                authCtx={authCtx}
                onRefresh={refreshWorkspace}
                onNotify={notify}
              />
            )}

            {activeTab === 'history' && (
              <SectionCard
                title="Unit & Gate Access History (Simulated)"
                description={`Strictly scoped to ${workspace.unit?.unitCode ?? 'your residence'}`}
                noPadding
                action={
                  <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                    {(['all', 'Tenant', 'Visitor'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setHistoryFilter(mode)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          historyFilter === mode
                            ? 'bg-white text-[#111113] shadow-xs'
                            : 'text-slate-600 hover:text-[#111113]'
                        }`}
                      >
                        {mode === 'all' ? 'All Events' : `${mode}s`}
                      </button>
                    ))}
                  </div>
                }
              >
                {filteredHistory.length === 0 ? (
                  <p className="px-5 py-8 text-center text-xs text-slate-500">
                    No access events match this filter.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredHistory.map((evt) => (
                      <div
                        key={evt.id}
                        className="flex flex-col justify-between gap-1 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#111113]">
                            {evt.accessPointName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {evt.actorName} ({evt.actorType}) · {evt.method}
                          </p>
                        </div>
                        <div className="text-xs sm:text-right">
                          <p
                            className={`font-semibold ${
                              evt.outcome.toLowerCase().includes('denied')
                                ? 'text-red-700'
                                : 'text-[#048A1A]'
                            }`}
                          >
                            {evt.outcome}
                          </p>
                          <p className="font-mono tabular-nums text-slate-500">
                            {evt.occurredAt.slice(0, 19).replace('T', ' ')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            )}

            {activeTab === 'requests' && (
              <TenantSupportRequestsView
                requests={workspace.requests}
                unit={workspace.unit}
                userEmail={user?.email}
                authCtx={authCtx}
                onRefresh={refreshWorkspace}
                onNotify={notify}
              />
            )}

            {activeTab === 'unit' && (
              <TenantProfileAndHouseholdView
                profile={workspace.profile}
                organisation={workspace.organisation}
                estate={workspace.estate}
                building={workspace.building}
                floor={workspace.floor}
                unit={workspace.unit}
                householdMembers={workspace.householdMembers}
                authCtx={authCtx}
                onRefresh={refreshWorkspace}
                onNotify={notify}
              />
            )}
          </TabContentTransition>
        </div>
      </main>

      {/* Mobile Bottom Thumb-Zone App Navigation */}
      <nav
        aria-label="Mobile tenant navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {(
            [
              { id: 'overview', label: 'Home', icon: LayoutDashboard },
              { id: 'locks', label: 'Locks', icon: KeyRound },
              { id: 'visitors', label: 'Visitors', icon: UserCheck },
              { id: 'requests', label: 'Support', icon: Wrench },
              { id: 'unit', label: 'Profile', icon: Home },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#0E148B] font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-[11px] leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Tenant Notifications & Preferences Modal */}
      <Modal
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        title="Resident Notifications & Preferences"
        subtitle={`${unreadNotifications} unread alerts for ${workspace.unit?.unitCode ?? 'your unit'}`}
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            {notifModalTab === 'inbox' ? (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                disabled={unreadNotifications === 0}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
                <span>Mark All Read</span>
              </button>
            ) : (
              <span className="text-xs text-slate-500">SMS alerts planned post-MVP</span>
            )}
            <button
              type="button"
              onClick={() => setNotificationsOpen(false)}
              className="min-h-[40px] rounded-xl bg-[#07102E] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Done
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit">
            <button
              type="button"
              onClick={() => setNotifModalTab('inbox')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                notifModalTab === 'inbox' ? 'bg-white text-[#111113] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Alerts ({workspace.notifications.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setNotifModalTab('preferences')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                notifModalTab === 'preferences'
                  ? 'bg-white text-[#111113] shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Preferences</span>
            </button>
          </div>

          {notifModalTab === 'inbox' ? (
            workspace.notifications.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No notifications yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {workspace.notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`py-3.5 first:pt-1 last:pb-1 ${notif.isRead ? 'opacity-75' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#111113]">
                          {notif.title}{' '}
                          {!notif.isRead && (
                            <span className="ml-1 text-[11px] font-semibold text-[#0E148B]">
                              · Unread
                            </span>
                          )}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">{notif.message}</p>
                        <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                          {notif.createdAt.slice(0, 19).replace('T', ' ')}
                        </p>
                      </div>
                      {!notif.isRead && (
                        <button
                          type="button"
                          onClick={() => void handleMarkRead(notif.id)}
                          className="shrink-0 text-xs font-semibold text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            notifPrefs && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingNotifPrefs(true);
                  try {
                    const updated = await saveNotificationPreferences(authCtx, notifPrefs);
                    setNotifPrefs(updated);
                    notify({ tone: 'success', title: 'Resident Notification Preferences Saved' });
                  } finally {
                    setSavingNotifPrefs(false);
                  }
                }}
                className="space-y-4"
              >
                <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 text-xs">
                  <label className="flex items-center justify-between py-1 cursor-pointer">
                    <span>In-App Resident Alerts</span>
                    <input
                      type="checkbox"
                      checked={notifPrefs.inAppEnabled}
                      onChange={(e) =>
                        setNotifPrefs({ ...notifPrefs, inAppEnabled: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-[#0E148B]"
                    />
                  </label>
                  <label className="flex items-center justify-between py-1 cursor-pointer">
                    <span>Email Summaries</span>
                    <input
                      type="checkbox"
                      checked={notifPrefs.emailDigestEnabled}
                      onChange={(e) =>
                        setNotifPrefs({ ...notifPrefs, emailDigestEnabled: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-[#0E148B]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(
                    [
                      ['visitor', 'Visitor Pass Check-Ins'],
                      ['access', 'Unit Lock Activity'],
                      ['security', 'Security Alerts'],
                      ['maintenance', 'Maintenance Ticket Updates'],
                      ['device', 'Lock Battery & Health'],
                      ['system', 'Estate Notices'],
                    ] as [NotificationCategory, string][]
                  ).map(([catKey, catLabel]) => (
                    <label
                      key={catKey}
                      className="flex items-center justify-between rounded-lg bg-[#F7F9FC] px-3 py-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <span>{catLabel}</span>
                      <input
                        type="checkbox"
                        checked={notifPrefs.categories[catKey]}
                        onChange={(e) =>
                          setNotifPrefs({
                            ...notifPrefs,
                            categories: {
                              ...notifPrefs.categories,
                              [catKey]: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#0E148B]"
                      />
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label htmlFor="t-qh-start" className="block font-medium text-slate-700">
                      Quiet Hours Start
                    </label>
                    <input
                      id="t-qh-start"
                      type="time"
                      value={notifPrefs.quietHoursStart}
                      onChange={(e) =>
                        setNotifPrefs({ ...notifPrefs, quietHoursStart: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label htmlFor="t-qh-end" className="block font-medium text-slate-700">
                      Quiet Hours End
                    </label>
                    <input
                      id="t-qh-end"
                      type="time"
                      value={notifPrefs.quietHoursEnd}
                      onChange={(e) =>
                        setNotifPrefs({ ...notifPrefs, quietHoursEnd: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingNotifPrefs}
                    className="min-h-[40px] rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A0F6E] cursor-pointer"
                  >
                    {savingNotifPrefs ? 'Saving...' : 'Save Preferences'}
                  </button>
                </div>
              </form>
            )
          )}
        </div>
      </Modal>
    </div>
  );
};
