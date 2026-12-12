import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  CheckCheck,
  Globe,
  History,
  Home,
  KeyRound,
  LifeBuoy,
  LogOut,
  Menu,
  SlidersHorizontal,
  User,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { BrandMark } from '../../components/common/BrandMark';
import { MAVADA_EASE, TabContentTransition } from '../../components/motion/MotionPrimitives';
import { TenantAccessView } from '../../components/tenant/TenantAccessView';
import { TenantActivityView } from '../../components/tenant/TenantActivityView';
import { TenantHomeView, type TenantNavTab } from '../../components/tenant/TenantHomeView';
import { TenantProfileAndHouseholdView } from '../../components/tenant/TenantProfileAndHouseholdView';
import {
  TenantSupportRequestsView,
  type TenantSupportPreset,
} from '../../components/tenant/TenantSupportRequestsView';
import { VisitorManagementView } from '../../components/tenant/VisitorManagementView';
import { Modal } from '../../components/ui/Modal';
import { InlineNotice } from '../../components/ui/ToastContainer';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import {
  getSavedTenantLanguage,
  saveTenantLanguage,
  TENANT_COPY,
  toFriendlyTenantError,
  type TenantLanguage,
} from '../../i18n/tenantCopy';
import {
  fetchNotificationPreferences,
  saveNotificationPreferences,
} from '../../services/commercialService';
import {
  demoTenantStore,
  fetchTenantWorkspace,
  markAllTenantNotificationsRead,
  markTenantNotificationRead,
  sendTenantLockCommand,
} from '../../services/tenantService';
import type {
  NotificationCategory,
  NotificationPreferenceRecord,
  SmartLockDevice,
  TenantWorkspaceData,
} from '../../types/portal';

function getFirstName(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0];
  return first || 'Resident';
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const TenantDashboardPage: React.FC = () => {
  const { user, accessToken, supabaseEnabled, signOut } = useAuth();
  const { notify } = useNotification();

  const authCtx = useMemo(
    () => ({ supabaseEnabled, accessToken }),
    [supabaseEnabled, accessToken]
  );

  const [activeTab, setActiveTab] = useState<TenantNavTab>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lang, setLang] = useState<TenantLanguage>(() => getSavedTenantLanguage());
  const copy = TENANT_COPY[lang];

  const [workspace, setWorkspace] = useState<TenantWorkspaceData>(() =>
    demoTenantStore.getWorkspace(undefined, user?.email)
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isInternetOnline, setIsInternetOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [inFlightDeviceId, setInFlightDeviceId] = useState<string | null>(null);
  const [pendingLockAction, setPendingLockAction] = useState<'unlock' | 'lock' | null>(null);

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifModalTab, setNotifModalTab] = useState<'inbox' | 'preferences'>('inbox');
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferenceRecord | null>(null);
  const [savingNotifPrefs, setSavingNotifPrefs] = useState(false);

  const [supportOpen, setSupportOpen] = useState(false);
  const [supportPreset, setSupportPreset] = useState<TenantSupportPreset | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsInternetOnline(true);
    const handleOffline = () => setIsInternetOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const handleLanguageChange = (nextLang: TenantLanguage) => {
    setLang(nextLang);
    saveTenantLanguage(nextLang);
  };

  const refreshWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchTenantWorkspace(authCtx, user?.email);
      setWorkspace(data);
      try {
        const pref = await fetchNotificationPreferences(
          authCtx,
          'tenant',
          data.profile.email,
          data.organisation.id
        );
        setNotifPrefs(pref);
      } catch {
        // non-blocking preference fetch
      }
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

  const isSessionExpired = useMemo(() => {
    if (!loadError) return false;
    const lower = loadError.toLowerCase();
    return (
      lower.includes('401') ||
      lower.includes('authentication') ||
      lower.includes('jwt') ||
      lower.includes('token') ||
      lower.includes('session')
    );
  }, [loadError]);

  const handleLockAction = async (device: SmartLockDevice, action: 'unlock' | 'lock') => {
    if (inFlightDeviceId) return;
    setInFlightDeviceId(device.id);
    setPendingLockAction(action);

    try {
      const result = await sendTenantLockCommand(authCtx, device.id, action, user?.email);
      if (result.confirmedPhysicalChange) {
        notify({
          tone: 'success',
          title:
            action === 'unlock'
              ? lang === 'sw'
                ? `${device.accessPointName} imefunguliwa`
                : `${device.accessPointName} unlocked`
              : lang === 'sw'
              ? `${device.accessPointName} imefungwa`
              : `${device.accessPointName} locked`,
        });
      } else {
        notify({
          tone: 'info',
          title: copy.home.waitingConfirmation,
          message: result.message,
        });
      }
      await refreshWorkspace();
    } catch (err) {
      const friendly = toFriendlyTenantError(
        err instanceof Error ? err.message : undefined,
        lang
      );
      notify({
        tone: 'alert',
        title: lang === 'sw' ? 'Kitendo hakijafaulu' : 'Could not complete lock action',
        message: friendly,
      });
    } finally {
      setInFlightDeviceId(null);
      setPendingLockAction(null);
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await markTenantNotificationRead(authCtx, id, user?.email);
      await refreshWorkspace();
    } catch {
      // ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllTenantNotificationsRead(authCtx, user?.email);
      await refreshWorkspace();
      notify({
        tone: 'info',
        title: lang === 'sw' ? 'Taarifa zote zimesomwa' : 'All alerts marked as read',
      });
    } catch {
      // ignore
    }
  };

  const handleOpenSupportWithPreset = (preset: TenantSupportPreset) => {
    setSupportPreset(preset);
    setSupportOpen(true);
  };

  const tenantAccessActive = workspace.profile.accessStatus === 'active';
  const firstName = getFirstName(workspace.profile.fullName);

  const navItems: {
    id: TenantNavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'home', label: copy.nav.home, icon: Home },
    { id: 'activity', label: copy.nav.activity, icon: History },
    { id: 'visitors', label: copy.nav.visitors, icon: Users },
    { id: 'access', label: copy.nav.access, icon: KeyRound },
    { id: 'profile', label: copy.nav.profile, icon: User },
  ];

  const activeNavTitle =
    navItems.find((i) => i.id === activeTab)?.label ?? copy.nav.home;

  return (
    <div className="min-h-screen bg-[#F2F7FF] text-[#111113] flex flex-col pb-10">
      {/* Compact Blue-Themed Header with Hamburger Menu */}
      <header className="sticky top-0 z-30 border-b border-[#C9E0FF] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] text-[#0E148B] transition-colors hover:bg-[#DCEBFF] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="text-left cursor-pointer"
            >
              <BrandMark size="sm" />
            </button>
            <span className="hidden md:inline-block border-l border-[#C9E0FF] pl-3 text-xs font-semibold text-[#0E148B] truncate">
              {activeNavTitle}
            </span>
          </div>

          {/* Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleLanguageChange(lang === 'en' ? 'sw' : 'en')}
              aria-label="Switch language"
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] px-2.5 text-xs font-bold text-[#0E148B] hover:bg-[#DCEBFF] cursor-pointer"
            >
              {lang === 'en' ? 'SW' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() => {
                setNotifModalTab('inbox');
                setNotificationsOpen(true);
              }}
              aria-label={`${copy.header.notificationsLabel} (${unreadNotifications})`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#B6D8FF] bg-white text-[#0E148B] hover:bg-[#EFF6FF] cursor-pointer"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#19AEFD] px-1 text-[10px] font-bold text-[#07102E] tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label={copy.nav.profile}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#07102E] to-[#0E148B] text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer"
            >
              {getInitials(workspace.profile.fullName)}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Blue Hamburger Navigation Drawer (All Screen Sizes) */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-[#050B21]/65 backdrop-blur-xs"
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              aria-label="Tenant portal navigation"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.24, ease: MAVADA_EASE }}
              className="relative z-10 flex w-80 max-w-[86vw] flex-col bg-gradient-to-b from-[#07102E] via-[#0B1B5E] to-[#0E148B] text-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/12 px-5 py-4">
                <div>
                  <BrandMark tone="light" size="sm" />
                  <p className="mt-1 text-[11px] font-semibold text-[#19AEFD]">
                    Resident Access Portal
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-white hover:bg-white/15 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Resident Unit Card inside Drawer */}
              <div className="mx-4 mt-4 rounded-2xl border border-[#19AEFD]/30 bg-white/10 p-3.5 backdrop-blur-xs">
                <p className="text-[11px] font-semibold text-[#19AEFD]">
                  {workspace.estate?.name ?? 'Assigned Residence'}
                </p>
                <p className="mt-0.5 font-display text-sm font-bold text-white">
                  {workspace.unit?.unitCode ?? 'Resident Unit'} · {firstName}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-sky-100/80">
                  {workspace.profile.email}
                </p>
              </div>

              <nav className="flex-1 space-y-1.5 overflow-y-auto px-3.5 py-4">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setDrawerOpen(false);
                      }}
                      className={`flex w-full min-h-[46px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#19AEFD]/22 text-white ring-1 ring-[#19AEFD]/60 shadow-xs'
                          : 'text-sky-100/85 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[#19AEFD]' : 'text-sky-200/80'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                      {item.id === 'visitors' && activeVisitorCount > 0 && (
                        <span className="ml-auto font-mono text-xs text-[#19AEFD] tabular-nums">
                          {activeVisitorCount}
                        </span>
                      )}
                      {active && item.id !== 'visitors' && (
                        <span
                          className="ml-auto h-2 w-2 rounded-full bg-[#03B624]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}

                <div className="my-3 border-t border-white/12 pt-3 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setNotifModalTab('inbox');
                      setNotificationsOpen(true);
                    }}
                    className="flex w-full min-h-[44px] items-center justify-between rounded-xl border border-white/12 bg-white/6 px-3.5 py-2 text-xs font-semibold text-sky-100 hover:bg-white/12 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Bell className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                      <span>{copy.header.notificationsLabel}</span>
                    </span>
                    {unreadNotifications > 0 && (
                      <span className="font-mono text-xs font-bold text-[#19AEFD] tabular-nums">
                        {unreadNotifications}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setSupportOpen(true);
                    }}
                    className="flex w-full min-h-[44px] items-center gap-2.5 rounded-xl border border-white/12 bg-white/6 px-3.5 py-2 text-xs font-semibold text-sky-100 hover:bg-white/12 cursor-pointer"
                  >
                    <LifeBuoy className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                    <span>{copy.profile.helpTitle}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLanguageChange(lang === 'en' ? 'sw' : 'en')}
                    className="flex w-full min-h-[44px] items-center justify-between rounded-xl border border-white/12 bg-white/6 px-3.5 py-2 text-xs font-semibold text-sky-100 hover:bg-white/12 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Globe className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                      <span>{copy.profile.languageTitle}</span>
                    </span>
                    <span className="font-mono text-xs text-[#19AEFD]">
                      {lang === 'en' ? 'EN → SW' : 'SW → EN'}
                    </span>
                  </button>
                </div>
              </nav>

              <div className="border-t border-white/12 p-4">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    void signOut();
                  }}
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 text-xs font-semibold text-white hover:bg-white/18 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.profile.logoutBtn}</span>
                </button>
                <p className="mt-2.5 text-center text-[10px] font-medium text-sky-200/75">
                  By Mavada Technologies
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6">
        <div className="mx-auto max-w-6xl space-y-5">
          {/* Greeting Card on Mobile / Tablet */}
          <div className="flex items-center justify-between rounded-2xl border border-[#C9E0FF] bg-white px-4 py-3 shadow-2xs md:hidden">
            <div>
              <p className="font-display text-base font-bold text-[#07102E]">
                {copy.header.greeting(firstName)}
              </p>
              <p className="text-xs text-[#0E148B]/80">{copy.brandTagline}</p>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#EFF6FF] px-3 text-xs font-semibold text-[#0E148B] border border-[#B6D8FF] cursor-pointer"
            >
              <Menu className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Menu</span>
            </button>
          </div>

          {/* Offline Internet Banner */}
          {!isInternetOnline && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950"
            >
              <WifiOff className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">{copy.states.offlineBannerTitle}</p>
                <p className="mt-0.5 text-amber-900">{copy.states.offlineBannerBody}</p>
              </div>
            </div>
          )}

          {/* Session Expired / Auth Failure Recovery Card */}
          {isSessionExpired ? (
            <section className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm space-y-3">
              <h2 className="font-display text-lg font-bold text-[#07102E]">
                {copy.states.sessionExpiredTitle}
              </h2>
              <p className="mx-auto max-w-md text-sm text-slate-600">
                {copy.states.sessionExpiredBody}
              </p>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#0E148B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#132795] cursor-pointer"
              >
                {copy.states.reSignIn}
              </button>
            </section>
          ) : (
            loadError && (
              <InlineNotice
                tone="alert"
                title={lang === 'sw' ? 'Tatizo la kupakia' : 'Could not refresh'}
                message={toFriendlyTenantError(loadError, lang)}
              />
            )
          )}

          {/* Active Screen with Smooth Transition */}
          <TabContentTransition tabKey={activeTab}>
            {activeTab === 'home' && (
              <TenantHomeView
                lang={lang}
                copy={copy}
                profile={workspace.profile}
                estate={workspace.estate}
                unit={workspace.unit}
                buildingName={workspace.building?.name}
                assignedDevices={workspace.assignedDevices}
                accessPoints={workspace.accessPoints}
                accessHistory={workspace.accessHistory}
                unreadAlertsCount={unreadNotifications}
                activeVisitorCount={activeVisitorCount}
                isInternetOnline={isInternetOnline}
                refreshing={loading}
                inFlightDeviceId={inFlightDeviceId}
                pendingLockAction={pendingLockAction}
                onRefreshStatus={refreshWorkspace}
                onRequestLockAction={handleLockAction}
                onNavigateTab={setActiveTab}
                onOpenSupport={() => setSupportOpen(true)}
                onOpenNotifications={() => {
                  setNotifModalTab('inbox');
                  setNotificationsOpen(true);
                }}
              />
            )}

            {activeTab === 'activity' && (
              <TenantActivityView
                lang={lang}
                copy={copy}
                accessHistory={workspace.accessHistory}
              />
            )}

            {activeTab === 'visitors' && (
              <VisitorManagementView
                lang={lang}
                copy={copy}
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

            {activeTab === 'access' && (
              <TenantAccessView
                copy={copy}
                profile={workspace.profile}
                assignedDevices={workspace.assignedDevices}
                accessPoints={workspace.accessPoints}
                activeVisitorCount={activeVisitorCount}
                onNavigateVisitors={() => setActiveTab('visitors')}
                onRequestEstateSetup={handleOpenSupportWithPreset}
              />
            )}

            {activeTab === 'profile' && (
              <TenantProfileAndHouseholdView
                lang={lang}
                copy={copy}
                onChangeLanguage={handleLanguageChange}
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
                onOpenNotifications={() => {
                  setNotifModalTab('preferences');
                  setNotificationsOpen(true);
                }}
                onOpenSupport={() => setSupportOpen(true)}
                onSignOut={signOut}
              />
            )}
          </TabContentTransition>
        </div>
      </main>

      {/* Help, Maintenance & Support Modal */}
      <Modal
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        title={copy.profile.helpTitle}
        subtitle={`${workspace.estate?.name ?? 'Residence'} · ${
          workspace.unit?.unitCode ?? 'Assigned Unit'
        }`}
        maxWidthClass="max-w-3xl"
      >
        <TenantSupportRequestsView
          lang={lang}
          requests={workspace.requests}
          unit={workspace.unit}
          userEmail={user?.email}
          authCtx={authCtx}
          initialPreset={supportPreset}
          onClearPreset={() => setSupportPreset(null)}
          onRefresh={refreshWorkspace}
          onNotify={notify}
        />
      </Modal>

      {/* Notifications & Preferences Modal */}
      <Modal
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        title={copy.header.notificationsLabel}
        subtitle={`${unreadNotifications} ${
          lang === 'sw' ? 'hazijasomwa' : 'unread'
        } · ${workspace.unit?.unitCode ?? 'Resident unit'}`}
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            {notifModalTab === 'inbox' ? (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                disabled={unreadNotifications === 0}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B6D8FF] bg-white px-3.5 py-2 text-xs font-semibold text-[#0E148B] hover:bg-[#EFF6FF] disabled:opacity-50 cursor-pointer"
              >
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
                <span>{copy.states.markAllRead}</span>
              </button>
            ) : (
              <span className="text-xs text-slate-500">Mavada SmartLock Alerts</span>
            )}
            <button
              type="button"
              onClick={() => setNotificationsOpen(false)}
              className="min-h-[44px] rounded-xl bg-[#0E148B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#132795] cursor-pointer"
            >
              {copy.states.done}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-1 rounded-xl bg-[#EFF6FF] p-1 w-fit border border-[#C9E0FF]">
            <button
              type="button"
              onClick={() => setNotifModalTab('inbox')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                notifModalTab === 'inbox' ? 'bg-white text-[#0E148B] shadow-sm' : 'text-slate-600'
              }`}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {copy.states.alertsTab} ({workspace.notifications.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setNotifModalTab('preferences')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                notifModalTab === 'preferences'
                  ? 'bg-white text-[#0E148B] shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.states.preferencesTab}</span>
            </button>
          </div>

          {notifModalTab === 'inbox' ? (
            workspace.notifications.length === 0 ? (
              <div className="py-8 text-center space-y-1.5">
                <p className="text-sm font-semibold text-[#07102E]">
                  {copy.states.noNotificationsTitle}
                </p>
                <p className="text-xs text-slate-500">{copy.states.noNotificationsBody}</p>
              </div>
            ) : (
              <div className="divide-y divide-[#E3EEFF]">
                {workspace.notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`py-3.5 first:pt-1 last:pb-1 ${notif.isRead ? 'opacity-75' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#07102E]">{notif.title}</p>
                        <p className="mt-1 text-xs text-slate-600">{notif.message}</p>
                        <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                          {notif.createdAt.slice(0, 16).replace('T', ' ')}
                        </p>
                      </div>
                      {!notif.isRead && (
                        <button
                          type="button"
                          onClick={() => void handleMarkRead(notif.id)}
                          className="min-h-[36px] shrink-0 text-xs font-semibold text-[#0E148B] hover:text-[#132795] cursor-pointer"
                        >
                          {copy.states.markRead}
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
                    notify({
                      tone: 'success',
                      title:
                        lang === 'sw'
                          ? 'Mipangilio imehifadhiwa'
                          : 'Notification Preferences Saved',
                    });
                  } finally {
                    setSavingNotifPrefs(false);
                  }
                }}
                className="space-y-4"
              >
                <div className="space-y-2 rounded-xl border border-[#C9E0FF] p-3.5 text-xs">
                  <label className="flex min-h-[38px] items-center justify-between py-1 cursor-pointer">
                    <span>In-App Resident Alerts</span>
                    <input
                      type="checkbox"
                      checked={notifPrefs.inAppEnabled}
                      onChange={(e) =>
                        setNotifPrefs({ ...notifPrefs, inAppEnabled: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-[#B6D8FF]"
                    />
                  </label>
                  <label className="flex min-h-[38px] items-center justify-between py-1 cursor-pointer">
                    <span>Email Summaries</span>
                    <input
                      type="checkbox"
                      checked={notifPrefs.emailDigestEnabled}
                      onChange={(e) =>
                        setNotifPrefs({ ...notifPrefs, emailDigestEnabled: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-[#B6D8FF]"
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
                      className="flex min-h-[40px] items-center justify-between rounded-xl bg-[#EFF6FF] px-3 py-2 text-xs text-[#07102E] cursor-pointer"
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
                        className="h-4 w-4 rounded border-[#B6D8FF]"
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
                      className="mt-1 w-full rounded-xl border border-[#C9E0FF] px-3 py-2"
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
                      className="mt-1 w-full rounded-xl border border-[#C9E0FF] px-3 py-2"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingNotifPrefs}
                    className="min-h-[44px] rounded-xl bg-[#0E148B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#132795] cursor-pointer"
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
