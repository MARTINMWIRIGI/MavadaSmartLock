import React from 'react';
import {
  ArrowRight,
  Battery,
  CreditCard,
  DoorOpen,
  Fingerprint,
  KeyRound,
  PlugZap,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { DEVICE_TYPE_LABELS } from '../../data/demoData';
import type { TenantCopy } from '../../i18n/tenantCopy';
import type {
  AccessPoint,
  SmartLockDevice,
  TenantProfile,
} from '../../types/portal';

interface TenantAccessViewProps {
  copy: TenantCopy;
  profile: TenantProfile;
  assignedDevices: SmartLockDevice[];
  accessPoints: AccessPoint[];
  activeVisitorCount: number;
  onNavigateVisitors: () => void;
  onRequestEstateSetup: (preset: {
    requestType: 'support';
    category: string;
    subject: string;
  }) => void;
}

export const TenantAccessView: React.FC<TenantAccessViewProps> = ({
  copy,
  profile,
  assignedDevices,
  accessPoints,
  activeVisitorCount,
  onNavigateVisitors,
  onRequestEstateSetup,
}) => {
  const isAccessActive = profile.accessStatus === 'active';
  const hasFingerprintCapableLock = assignedDevices.some((d) => d.supportsBiometricLocalOnly);

  const statusLabel =
    profile.accessStatus === 'active'
      ? copy.access.statusActive
      : profile.accessStatus === 'suspended'
      ? copy.access.statusSuspended
      : copy.access.statusRevoked;

  return (
    <div className="space-y-5">
      {/* Header & Overall Residence Access Status */}
      <section className="rounded-2xl border border-[#C9E0FF] bg-white p-5 shadow-sm">
        <h1 className="font-display text-xl font-bold text-[#07102E]">{copy.access.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{copy.access.subtitle}</p>

        <div
          className={`mt-4 flex items-start gap-3.5 rounded-2xl border p-4 ${
            isAccessActive
              ? 'border-[#03B624]/30 bg-[#ECFDF1] text-[#055213]'
              : 'border-amber-200 bg-amber-50/80 text-amber-950'
          }`}
        >
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isAccessActive ? 'bg-[#03B624]/15 text-[#048A1A]' : 'bg-amber-100 text-amber-800'
            }`}
          >
            {isAccessActive ? (
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <div>
            <p className="text-xs font-medium opacity-80">{copy.access.statusCardTitle}</p>
            <p className="mt-0.5 font-display text-lg font-bold">{statusLabel}</p>
            <p className="mt-0.5 text-xs">
              {isAccessActive ? copy.access.statusActiveHint : copy.access.statusPausedHint}
            </p>
          </div>
        </div>
      </section>

      {/* Honest Access Methods */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-bold text-[#07102E]">
          {copy.access.methodsTitle}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Mobile App Access */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#C9E0FF] bg-gradient-to-br from-white to-[#F6FAFF] p-5 shadow-sm">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F4FF] text-[#0E148B]">
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[#07102E]">
                  {copy.access.mobileAccessTitle}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {copy.access.mobileAccessDesc}
                </p>
              </div>
            </div>
            <p
              className={`mt-4 text-xs font-semibold ${
                isAccessActive ? 'text-[#048A1A]' : 'text-amber-700'
              }`}
            >
              {isAccessActive ? copy.access.availableStatus : copy.access.statusSuspended}
            </p>
          </article>

          {/* Guest PIN Invitations */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#C9E0FF] bg-gradient-to-br from-white to-[#F6FAFF] p-5 shadow-sm">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F4FF] text-[#0E148B]">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[#07102E]">
                  {copy.access.visitorPinTitle}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {copy.access.visitorPinDesc(activeVisitorCount)}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={onNavigateVisitors}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132795] cursor-pointer"
              >
                <span>{copy.access.manageVisitorsBtn}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* On-Lock Fingerprint Access */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#C9E0FF] bg-gradient-to-br from-white to-[#F6FAFF] p-5 shadow-sm">
            <div className="flex items-start gap-3.5">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  hasFingerprintCapableLock
                    ? 'bg-[#E6F4FF] text-[#0E148B]'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                <Fingerprint className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[#07102E]">
                  {copy.access.fingerprintTitle}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {hasFingerprintCapableLock
                    ? copy.access.fingerprintSupportedDesc
                    : copy.access.fingerprintUnsupportedDesc}
                </p>
              </div>
            </div>
            <div className="mt-4">
              {hasFingerprintCapableLock ? (
                <button
                  type="button"
                  onClick={() =>
                    onRequestEstateSetup({
                      requestType: 'support',
                      category: 'Lease & Access',
                      subject: 'Request On-Lock Fingerprint Enrollment',
                    })
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#0E148B] hover:bg-[#DCEBFF] cursor-pointer"
                >
                  <span>{copy.access.requestFingerprintBtn}</span>
                </button>
              ) : (
                <span className="text-xs font-medium text-slate-500">
                  {copy.access.unavailableStatus}
                </span>
              )}
            </div>
          </article>

          {/* Estate-Managed RFID Keycard / Tag */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#C9E0FF] bg-gradient-to-br from-white to-[#F6FAFF] p-5 shadow-sm">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F4FF] text-[#0E148B]">
                <CreditCard className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[#07102E]">
                  {copy.access.rfidTitle}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {copy.access.rfidDesc}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={() =>
                  onRequestEstateSetup({
                    requestType: 'support',
                    category: 'Lease & Access',
                    subject: 'Request Estate RFID Keycard / Tag',
                  })
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#0E148B] hover:bg-[#DCEBFF] cursor-pointer"
              >
                <span>{copy.access.requestRfidBtn}</span>
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Permitted Doors & Gates */}
      <section className="rounded-2xl border border-[#C9E0FF] bg-white shadow-sm">
        <div className="rounded-t-2xl border-b border-[#E3EEFF] bg-[#F6FAFF]/80 px-5 py-4">
          <h2 className="font-display text-base font-bold text-[#07102E]">
            {copy.access.doorsTitle}
          </h2>
        </div>

        {assignedDevices.length === 0 && accessPoints.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            {copy.access.doorsEmpty}
          </div>
        ) : assignedDevices.length > 0 ? (
          <div className="divide-y divide-[#E3EEFF]">
            {assignedDevices.map((dev) => {
              const offline = dev.connectivity === 'offline_simulated';
              return (
                <div
                  key={dev.id}
                  className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0E148B]">
                      <DoorOpen className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#07102E]">{dev.accessPointName}</p>
                      <p className="text-xs text-slate-500">
                        {DEVICE_TYPE_LABELS[dev.deviceType]} · {dev.locationLabel}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 pl-13 text-xs sm:pl-0">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        offline ? 'text-red-700' : 'text-[#048A1A]'
                      }`}
                    >
                      {offline ? (
                        <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{offline ? copy.home.statusOffline : copy.home.statusOnline}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-600 tabular-nums">
                      {dev.batteryPercent !== null ? (
                        <>
                          <Battery className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{dev.batteryPercent}%</span>
                        </>
                      ) : (
                        <>
                          <PlugZap className="h-3.5 w-3.5 text-[#0E148B]" aria-hidden="true" />
                          <span>{copy.home.mainsPowered}</span>
                        </>
                      )}
                    </span>
                    <span className="font-semibold text-[#0E148B]">
                      {dev.physicalState === 'unlocked'
                        ? copy.home.statusUnlocked
                        : dev.physicalState === 'interlock_hold'
                        ? copy.home.statusInterlock
                        : copy.home.statusLocked}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-[#E3EEFF]">
            {accessPoints.map((ap) => (
              <div
                key={ap.id}
                className="flex items-center justify-between px-5 py-4 text-sm"
              >
                <div>
                  <p className="font-semibold text-[#07102E]">{ap.name}</p>
                  <p className="text-xs text-slate-500">{DEVICE_TYPE_LABELS[ap.deviceType]}</p>
                </div>
                <span className="text-xs font-medium text-slate-600">
                  {copy.access.managedByEstateStatus}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
