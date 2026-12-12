import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Battery,
  CheckCircle2,
  ChevronRight,
  Clock,
  DoorOpen,
  History,
  KeyRound,
  LifeBuoy,
  Lock,
  PlugZap,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  formatFriendlyActivityDescription,
  type TenantCopy,
  type TenantLanguage,
} from '../../i18n/tenantCopy';
import type {
  AccessPoint,
  Estate,
  PropertyUnit,
  SmartLockDevice,
  TenantProfile,
  VisitorAccessEvent,
} from '../../types/portal';
import { Modal } from '../ui/Modal';
import { SmartLockVisual, type SmartLockVisualState } from './SmartLockVisual';

export type TenantNavTab = 'home' | 'activity' | 'visitors' | 'access' | 'profile';

interface TenantHomeViewProps {
  lang: TenantLanguage;
  copy: TenantCopy;
  profile: TenantProfile;
  estate: Estate | null;
  unit: PropertyUnit | null;
  buildingName?: string;
  assignedDevices: SmartLockDevice[];
  accessPoints: AccessPoint[];
  accessHistory: VisitorAccessEvent[];
  unreadAlertsCount: number;
  activeVisitorCount: number;
  isInternetOnline: boolean;
  refreshing: boolean;
  inFlightDeviceId: string | null;
  pendingLockAction: 'unlock' | 'lock' | null;
  onRefreshStatus: () => Promise<void>;
  onRequestLockAction: (device: SmartLockDevice, action: 'unlock' | 'lock') => Promise<void>;
  onNavigateTab: (tab: TenantNavTab) => void;
  onOpenSupport: () => void;
  onOpenNotifications: () => void;
}

export const TenantHomeView: React.FC<TenantHomeViewProps> = ({
  lang,
  copy,
  profile,
  estate,
  unit,
  buildingName,
  assignedDevices,
  accessPoints,
  accessHistory,
  unreadAlertsCount,
  activeVisitorCount,
  isInternetOnline,
  refreshing,
  inFlightDeviceId,
  pendingLockAction,
  onRefreshStatus,
  onRequestLockAction,
  onNavigateTab,
  onOpenSupport,
  onOpenNotifications,
}) => {
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(
    () => assignedDevices[0]?.id ?? ''
  );
  const [confirmAction, setConfirmAction] = useState<'unlock' | 'lock' | null>(null);

  useEffect(() => {
    if (assignedDevices.length === 0) {
      setSelectedDeviceId('');
      return;
    }
    if (!assignedDevices.some((d) => d.id === selectedDeviceId)) {
      setSelectedDeviceId(assignedDevices[0].id);
    }
  }, [assignedDevices, selectedDeviceId]);

  const selectedDevice = useMemo(
    () => assignedDevices.find((d) => d.id === selectedDeviceId) ?? assignedDevices[0] ?? null,
    [assignedDevices, selectedDeviceId]
  );

  const tenantAccessActive = profile.accessStatus === 'active';
  const isDeviceInFlight = Boolean(selectedDevice && inFlightDeviceId === selectedDevice.id);
  const isLockOffline = selectedDevice?.connectivity === 'offline_simulated';
  const isInterlockHold = selectedDevice?.physicalState === 'interlock_hold';
  const isMaintenanceFault =
    selectedDevice?.maintenanceStatus === 'faulty' ||
    selectedDevice?.maintenanceStatus === 'retired' ||
    selectedDevice?.maintenanceStatus === 'under_maintenance';

  const nextAction: 'unlock' | 'lock' =
    selectedDevice?.physicalState === 'unlocked' ? 'lock' : 'unlock';

  const canSendCommand =
    Boolean(selectedDevice) &&
    tenantAccessActive &&
    isInternetOnline &&
    !isLockOffline &&
    !isInterlockHold &&
    !isMaintenanceFault &&
    !isDeviceInFlight;

  const visualState: SmartLockVisualState = useMemo(() => {
    if (!selectedDevice) return 'locked';
    if (isDeviceInFlight) {
      return pendingLockAction === 'lock' ? 'locking' : 'unlocking';
    }
    if (isLockOffline || !isInternetOnline) return 'offline';
    if (isInterlockHold) return 'interlock';
    return selectedDevice.physicalState === 'unlocked' ? 'unlocked' : 'locked';
  }, [
    selectedDevice,
    isDeviceInFlight,
    pendingLockAction,
    isLockOffline,
    isInternetOnline,
    isInterlockHold,
  ]);

  const primaryStatusLabel = useMemo(() => {
    if (!selectedDevice) return copy.home.noLocksTitle;
    if (isDeviceInFlight) {
      return pendingLockAction === 'lock'
        ? copy.home.lockingProgress
        : copy.home.unlockingProgress;
    }
    if (isLockOffline) return copy.home.statusOffline;
    if (isInterlockHold) return copy.home.statusInterlock;
    return selectedDevice.physicalState === 'unlocked'
      ? copy.home.statusUnlocked
      : copy.home.statusLocked;
  }, [
    selectedDevice,
    isDeviceInFlight,
    pendingLockAction,
    isLockOffline,
    isInterlockHold,
    copy.home,
  ]);

  const statusToneClass = useMemo(() => {
    if (!selectedDevice || isLockOffline) return 'text-red-700';
    if (isInterlockHold) return 'text-amber-700';
    if (isDeviceInFlight) return 'text-[#0E148B]';
    return selectedDevice.physicalState === 'unlocked' ? 'text-[#048A1A]' : 'text-[#07102E]';
  }, [selectedDevice, isLockOffline, isInterlockHold, isDeviceInFlight]);

  const recentEvents = useMemo(() => accessHistory.slice(0, 3), [accessHistory]);

  const handleConfirmCommand = async () => {
    if (!selectedDevice || !confirmAction) return;
    const actionToSend = confirmAction;
    setConfirmAction(null);
    await onRequestLockAction(selectedDevice, actionToSend);
  };

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Featured Mavada Logo Dark Blue Residence & Door Switcher Card */}
      <section className="rounded-2xl border border-[#19AEFD]/40 bg-[#0E148B] p-4 text-white shadow-[0_16px_36px_-14px_rgba(14,20,139,0.55)] mavada-navy-grid sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="hidden h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 ring-1 ring-[#19AEFD]/60 shadow-sm sm:flex">
              <img
                src="/assets/aistudio/images__1__e2670960.jpeg"
                alt="Mavada Technologies logo"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#5CD1FF]">{copy.home.propertyLabel}</p>
              <h1 className="mt-0.5 truncate font-display text-lg font-bold text-white sm:text-xl">
                {estate?.name ?? 'Assigned Residence'}
              </h1>
              <p className="mt-0.5 text-sm text-sky-100">
                <span className="font-semibold text-white">
                  {unit?.unitCode ?? 'Unit'}
                </span>
                {(unit?.unitLayout || unit?.unitType)
                  ? ` · ${unit?.unitLayout ?? unit?.unitType}`
                  : ''}
                {buildingName ? ` · ${buildingName}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            {selectedDevice && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-xs font-semibold text-white backdrop-blur-xs">
                {isLockOffline ? (
                  <WifiOff className="h-3.5 w-3.5 text-red-300 shrink-0" aria-hidden="true" />
                ) : (
                  <Wifi className="h-3.5 w-3.5 text-[#31E352] shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isLockOffline ? copy.home.statusOffline : copy.home.statusOnline}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Door Switcher when resident has > 1 door */}
        {assignedDevices.length > 1 && (
          <div className="mt-4 border-t border-white/20 pt-3.5">
            <p className="mb-2 text-xs font-semibold text-sky-100">{copy.home.switchDoor}</p>
            <div className="flex flex-wrap gap-2">
              {assignedDevices.map((dev) => {
                const active = dev.id === selectedDevice?.id;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => setSelectedDeviceId(dev.id)}
                    className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#0E148B] shadow-sm'
                        : 'border border-white/25 bg-white/12 text-white hover:bg-white/22'
                    }`}
                  >
                    {dev.accessPointName}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Main Hero Grid: Primary Smart Lock Card + Quick Actions / Security */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Main Smart Lock Card */}
        <section
          aria-label={selectedDevice?.accessPointName ?? copy.home.connectedDoor}
          className="lg:col-span-7 rounded-3xl border border-[#C9E0FF] bg-white p-5 shadow-[0_14px_34px_-18px_rgba(14,20,139,0.22)] sm:p-7"
        >
          {!selectedDevice ? (
            <div className="py-8 text-center space-y-3">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#0E148B]">
                <DoorOpen className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="font-display text-lg font-semibold text-[#07102E]">
                {copy.home.noLocksTitle}
              </h2>
              <p className="mx-auto max-w-sm text-sm text-slate-600">{copy.home.noLocksBody}</p>
              {accessPoints.length > 0 && (
                <div className="mx-auto mt-4 max-w-sm space-y-2 text-left">
                  {accessPoints.map((ap) => (
                    <div
                      key={ap.id}
                      className="flex items-center justify-between rounded-xl border border-[#C9E0FF] bg-[#F4F9FF] px-3.5 py-2.5 text-xs text-slate-700"
                    >
                      <span className="font-medium text-[#07102E]">{ap.name}</span>
                      <span className="text-slate-500">{copy.access.managedByEstateStatus}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0E148B]/75">{copy.home.connectedDoor}</p>
                  <h2 className="mt-0.5 font-display text-xl font-bold text-[#07102E] sm:text-2xl">
                    {selectedDevice.accessPointName}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshStatus()}
                  disabled={refreshing}
                  aria-label={copy.header.refresh}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] px-3 py-2 text-xs font-semibold text-[#0E148B] hover:bg-[#DCEBFF] disabled:opacity-60 cursor-pointer shrink-0"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{refreshing ? copy.header.refreshing : copy.header.refresh}</span>
                </button>
              </div>

              {/* Custom Animated Door / Lock Visual */}
              <div className="py-1">
                <SmartLockVisual state={visualState} />
                <div className="mt-4 text-center">
                  <p className={`font-display text-2xl font-bold tracking-tight ${statusToneClass}`}>
                    {primaryStatusLabel}
                  </p>
                  {isDeviceInFlight && (
                    <p className="mt-1 text-xs font-medium text-sky-700">
                      {copy.home.waitingConfirmation}
                    </p>
                  )}
                </div>
              </div>

              {/* Clean Telemetry Row */}
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#C9E0FF] bg-[#F4F9FF] p-3 text-center sm:p-3.5">
                <div className="px-1">
                  <p className="text-[11px] font-medium text-[#0E148B]/75">
                    {copy.home.connectionRow}
                  </p>
                  <p className="mt-1 flex items-center justify-center gap-1 text-xs font-semibold text-[#07102E]">
                    {isLockOffline ? (
                      <>
                        <WifiOff className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                        <span>{copy.home.statusOffline}</span>
                      </>
                    ) : (
                      <>
                        <Wifi className="h-3.5 w-3.5 text-[#048A1A]" aria-hidden="true" />
                        <span>{copy.home.statusOnline}</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="border-x border-[#C9E0FF] px-1">
                  <p className="text-[11px] font-medium text-[#0E148B]/75">{copy.home.battery}</p>
                  <p className="mt-1 flex items-center justify-center gap-1 text-xs font-semibold text-[#07102E] tabular-nums">
                    {selectedDevice.batteryPercent !== null ? (
                      <>
                        <Battery
                          className={`h-3.5 w-3.5 ${
                            selectedDevice.batteryPercent <= 20
                              ? 'text-amber-600'
                              : 'text-[#048A1A]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{selectedDevice.batteryPercent}%</span>
                      </>
                    ) : (
                      <>
                        <PlugZap className="h-3.5 w-3.5 text-[#0E148B]" aria-hidden="true" />
                        <span>{copy.home.mainsPowered}</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="px-1">
                  <p className="text-[11px] font-medium text-[#0E148B]/75">{copy.home.lastUpdated}</p>
                  <p className="mt-1 truncate font-mono text-[11px] font-semibold text-[#07102E] tabular-nums">
                    {selectedDevice.lastCommunication.replace(' (Simulated)', '').slice(0, 16)}
                  </p>
                </div>
              </div>

              {/* Guardrail Explanations for Unavailable States */}
              {!tenantAccessActive && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950"
                >
                  <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">{copy.home.pausedAccessTitle}</p>
                    <p className="mt-0.5 text-amber-900">{copy.home.pausedAccessBody}</p>
                  </div>
                </div>
              )}

              {tenantAccessActive && isLockOffline && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-950"
                >
                  <WifiOff className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">{copy.home.offlineTitle}</p>
                    <p className="mt-0.5 text-red-900">{copy.home.offlineBody}</p>
                  </div>
                </div>
              )}

              {tenantAccessActive && !isLockOffline && isInterlockHold && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950"
                >
                  <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">{copy.home.interlockTitle}</p>
                    <p className="mt-0.5 text-amber-900">{copy.home.interlockBody}</p>
                  </div>
                </div>
              )}

              {/* Primary CTA: Unlock / Lock Door */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={!canSendCommand}
                  onClick={() => setConfirmAction(nextAction)}
                  className={`flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-sm font-bold tracking-wide transition-all cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 ${
                    nextAction === 'lock'
                      ? 'border-2 border-[#0E148B] bg-white text-[#0E148B] hover:bg-[#EFF6FF]'
                      : 'bg-[#0E148B] text-white shadow-md hover:bg-[#132795] active:scale-[0.99]'
                  }`}
                >
                  {isDeviceInFlight ? (
                    <>
                      <Clock className="h-5 w-5 animate-spin" aria-hidden="true" />
                      <span>
                        {pendingLockAction === 'lock'
                          ? copy.home.lockingProgress
                          : copy.home.unlockingProgress}
                      </span>
                    </>
                  ) : nextAction === 'lock' ? (
                    <>
                      <Lock className="h-5 w-5" aria-hidden="true" />
                      <span>{copy.home.lockDoor}</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="h-5 w-5" aria-hidden="true" />
                      <span>{copy.home.unlockDoor}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right Column on Desktop: Quick Actions + Security Status */}
        <div className="lg:col-span-5 space-y-5">
          {/* Quick Actions (4 large tappable blue cards) */}
          <section aria-label={copy.home.quickActionsTitle}>
            <h2 className="mb-3 font-display text-sm font-bold text-[#07102E]">
              {copy.home.quickActionsTitle}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('activity')}
                className="flex min-h-[96px] flex-col items-start justify-between rounded-2xl border border-[#C9E0FF] bg-gradient-to-br from-white to-[#F4F9FF] p-4 text-left shadow-sm transition-all hover:border-[#19AEFD] hover:bg-[#EFF6FF] cursor-pointer"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F4FF] text-[#0E148B]">
                  <History className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#07102E]">{copy.home.quickHistory}</p>
                  <p className="text-xs text-slate-600">{copy.home.quickHistorySub}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('visitors')}
                className="flex min-h-[96px] flex-col items-start justify-between rounded-2xl border border-[#C9E0FF] bg-gradient-to-br from-white to-[#F4F9FF] p-4 text-left shadow-sm transition-all hover:border-[#19AEFD] hover:bg-[#EFF6FF] cursor-pointer"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F4FF] text-[#0E148B]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#07102E]">
                    {copy.home.quickVisitors}
                    {activeVisitorCount > 0 ? ` (${activeVisitorCount})` : ''}
                  </p>
                  <p className="text-xs text-slate-600">{copy.home.quickVisitorsSub}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('access')}
                className="flex min-h-[96px] flex-col items-start justify-between rounded-2xl border border-[#C9E0FF] bg-gradient-to-br from-white to-[#F4F9FF] p-4 text-left shadow-sm transition-all hover:border-[#19AEFD] hover:bg-[#EFF6FF] cursor-pointer"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F4FF] text-[#0E148B]">
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#07102E]">{copy.home.quickAccess}</p>
                  <p className="text-xs text-slate-600">{copy.home.quickAccessSub}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenSupport}
                className="flex min-h-[96px] flex-col items-start justify-between rounded-2xl border border-[#C9E0FF] bg-gradient-to-br from-white to-[#F4F9FF] p-4 text-left shadow-sm transition-all hover:border-[#19AEFD] hover:bg-[#EFF6FF] cursor-pointer"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F4FF] text-[#0E148B]">
                  <LifeBuoy className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#07102E]">{copy.home.quickSupport}</p>
                  <p className="text-xs text-slate-600">{copy.home.quickSupportSub}</p>
                </div>
              </button>
            </div>
          </section>

          {/* Security Status Card */}
          <section className="rounded-2xl border border-[#C9E0FF] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    unreadAlertsCount > 0 || isLockOffline || !tenantAccessActive
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-[#E9F9EC] text-[#048A1A]'
                  }`}
                >
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="font-display text-base font-bold text-[#07102E]">
                  {copy.home.securityStatusTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void onRefreshStatus()}
                disabled={refreshing}
                aria-label={copy.header.refresh}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#0E148B] hover:bg-[#EFF6FF] cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{copy.header.refresh}</span>
              </button>
            </div>

            <dl className="mt-4 divide-y divide-[#E3EEFF] text-sm">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">{copy.home.doorStatusRow}</dt>
                <dd className={`font-semibold ${statusToneClass}`}>{primaryStatusLabel}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">{copy.home.connectionRow}</dt>
                <dd
                  className={`font-semibold ${
                    isLockOffline || !isInternetOnline ? 'text-red-700' : 'text-[#048A1A]'
                  }`}
                >
                  {isLockOffline || !isInternetOnline
                    ? copy.home.statusOffline
                    : copy.home.statusOnline}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">{copy.home.alertsRow}</dt>
                <dd>
                  {unreadAlertsCount > 0 ? (
                    <button
                      type="button"
                      onClick={onOpenNotifications}
                      className="inline-flex items-center gap-1 font-semibold text-[#0E148B] hover:text-[#132795] cursor-pointer"
                    >
                      <span>{copy.home.unreadAlertsCount(unreadAlertsCount)}</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#048A1A]">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>{copy.home.allClear}</span>
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      {/* Recent Activity (Last 3 Events) */}
      <section className="rounded-2xl border border-[#C9E0FF] bg-white shadow-sm">
        <div className="flex items-center justify-between rounded-t-2xl border-b border-[#E3EEFF] bg-[#F6FAFF]/80 px-5 py-4">
          <h2 className="font-display text-base font-bold text-[#07102E]">
            {copy.home.recentActivityTitle}
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('activity')}
            className="inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-[#0E148B] hover:text-[#132795] cursor-pointer"
          >
            <span>{copy.home.seeAll}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {recentEvents.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            {copy.home.noRecentActivity}
          </div>
        ) : (
          <div className="divide-y divide-[#E3EEFF]">
            {recentEvents.map((evt) => {
              const info = formatFriendlyActivityDescription(evt.outcome, evt.actorName, lang);
              return (
                <div
                  key={evt.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        info.isDenied
                          ? 'bg-red-50 text-red-700'
                          : info.isLockAction
                          ? 'bg-[#EFF6FF] text-[#0E148B]'
                          : 'bg-[#E9F9EC] text-[#048A1A]'
                      }`}
                    >
                      {info.isDenied ? (
                        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                      ) : info.isLockAction ? (
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#07102E]">
                        {info.headline}
                      </p>
                      <p className="truncate text-xs text-slate-500">{evt.accessPointName}</p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums">
                    {evt.occurredAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Lock / Unlock Confirmation Modal */}
      <Modal
        open={Boolean(confirmAction && selectedDevice)}
        onClose={() => setConfirmAction(null)}
        title={
          confirmAction === 'lock'
            ? copy.home.confirmLockTitle(selectedDevice?.accessPointName ?? '')
            : copy.home.confirmUnlockTitle(selectedDevice?.accessPointName ?? '')
        }
        subtitle={`${estate?.name ?? ''} · ${unit?.unitCode ?? ''}`}
        footer={
          <div className="flex w-full gap-3">
            <button
              type="button"
              onClick={() => setConfirmAction(null)}
              className="min-h-[48px] flex-1 rounded-xl border border-[#B6D8FF] bg-white px-4 py-2.5 text-sm font-semibold text-[#0E148B] hover:bg-[#EFF6FF] cursor-pointer"
            >
              {copy.home.cancel}
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmCommand()}
              className="min-h-[48px] flex-1 rounded-xl bg-[#0E148B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#132795] cursor-pointer"
            >
              {confirmAction === 'lock' ? copy.home.confirmLockBtn : copy.home.confirmUnlockBtn}
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-sm text-slate-600">
          <p>
            {confirmAction === 'lock'
              ? copy.home.confirmLockBody
              : copy.home.confirmUnlockBody}
          </p>
        </div>
      </Modal>
    </div>
  );
};
