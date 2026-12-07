import React, { useMemo, useState } from 'react';
import {
  Battery,
  CheckCircle2,
  Clock,
  History,
  Home,
  KeyRound,
  Lock,
  LogOut,
  ShieldAlert,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { BrandMark } from '../../components/common/BrandMark';
import { DemoBanner } from '../../components/common/DemoBanner';
import { PWAInstallButton } from '../../components/pwa/PWAInstallButton';
import { SectionCard } from '../../components/ui/Card';
import { FormField, TextAreaInput, TextInput } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import {
  DEMO_ACCESS_HISTORY,
  DEMO_DEVICES,
  DEMO_UNITS,
  DEMO_VISITOR_PASSES,
  DEVICE_TYPE_LABELS,
} from '../../data/demoData';
import { LockCommandPhase, SmartLockDevice, VisitorPass } from '../../types/portal';

type TenantTab = 'locks' | 'visitors' | 'history' | 'unit';

export const TenantDashboardPage: React.FC = () => {
  const { user, signOut } = useAuth();
  const { notify } = useNotification();
  const [activeTab, setActiveTab] = useState<TenantTab>('locks');
  const [commandPhases, setCommandPhases] = useState<Record<string, LockCommandPhase>>({});
  const [visitors, setVisitors] = useState<VisitorPass[]>(DEMO_VISITOR_PASSES);
  const [newVisitorName, setNewVisitorName] = useState('');
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportDetails, setSupportDetails] = useState('');

  const unit = useMemo(
    () => DEMO_UNITS.find((u) => u.id === (user?.unitId ?? 'unit-b402')) ?? DEMO_UNITS[0],
    [user?.unitId]
  );

  const assignedLocks = useMemo(
    () =>
      DEMO_DEVICES.filter((d) =>
        ['MVD-SIM-1042', 'MVD-SIM-1048', 'MVD-SIM-1053'].includes(d.id)
      ),
    []
  );

  const handleSimulatedUnlock = (device: SmartLockDevice) => {
    const current = commandPhases[device.id] ?? 'idle';
    if (current === 'submitted' || current === 'accepted') return;

    setCommandPhases((prev) => ({ ...prev, [device.id]: 'submitted' }));

    setTimeout(() => {
      setCommandPhases((prev) => ({ ...prev, [device.id]: 'accepted' }));
    }, 500);

    setTimeout(() => {
      setCommandPhases((prev) => ({ ...prev, [device.id]: 'physically_verified' }));
      notify({
        tone: 'success',
        title: `${device.accessPointName} (Simulated)`,
        message: 'Simulated physical verification complete. No real hardware actuated.',
      });
    }, 1250);
  };

  const handleResetLock = (deviceId: string) => {
    setCommandPhases((prev) => ({ ...prev, [deviceId]: 'idle' }));
  };

  const handleCreateDemoVisitor = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newVisitorName.trim();
    if (!trimmed) return;
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    const nextPass: VisitorPass = {
      id: `VP-${Math.floor(310 + Math.random() * 600)}`,
      visitorName: trimmed,
      phoneMasked: '+254 7** *** 000',
      unitCode: unit.unitCode,
      accessScope: 'Pedestrian Gate + Block B Lobby',
      validFrom: 'Today 09:00',
      validUntil: 'Today 20:00',
      pinCodeDemo: pin,
      status: 'Scheduled (Demo)',
    };
    setVisitors((prev) => [nextPass, ...prev]);
    setNewVisitorName('');
    notify({
      tone: 'success',
      title: 'Visitor Pass Created (Demo)',
      message: `${trimmed} · Demo PIN ${pin}`,
    });
  };

  const handleSubmitDemoSupport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportSubject.trim()) return;
    setSupportModalOpen(false);
    notify({
      tone: 'info',
      title: 'Maintenance Request Logged (Demo)',
      message: `Stage 1 preview noted "${supportSubject.trim()}". Persistence connects in Stage 2.`,
    });
    setSupportSubject('');
    setSupportDetails('');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20 md:pb-6">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <BrandMark />

          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {(
              [
                ['locks', 'My Locks'],
                ['visitors', 'Visitors'],
                ['history', 'Access History'],
                ['unit', 'Unit & Support'],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`py-1 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tabId
                    ? 'text-blue-700 font-semibold border-b-2 border-blue-700'
                    : 'hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="subtle" />
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <DemoBanner compact />

      <main className="flex-1 px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-[#0A192F] p-5 text-white sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-medium text-blue-300">
                  {user?.organisationName ?? 'Kilimani Ridge Holdings (Demo)'}
                </p>
                <h1 className="mt-1 font-display text-xl font-semibold sm:text-2xl">
                  {unit.unitCode} · {user?.fullName}
                </h1>
                <p className="mt-1 text-xs text-slate-300 tabular-nums">
                  Lease: {unit.leaseStart} to {unit.leaseEnd} · {unit.householdMembers} household
                  members
                </p>
              </div>
              <div className="text-xs text-slate-300 sm:text-right">
                <p className="font-medium text-white">Simulated Access Mode</p>
                <p>Hardware verification required before unlock confirmation</p>
              </div>
            </div>
          </section>

          {activeTab === 'locks' && (
            <section
              aria-label="Assigned smart locks"
              className="grid grid-cols-1 gap-4 lg:grid-cols-3"
            >
              {assignedLocks.map((device) => {
                const phase = commandPhases[device.id] ?? 'idle';
                const isVerified = phase === 'physically_verified';
                const isPending = phase === 'submitted' || phase === 'accepted';

                return (
                  <article
                    key={device.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-900">{device.id}</span>
                        <span className="font-semibold text-blue-700">{device.simulationTag}</span>
                      </div>

                      <h2 className="mt-2 font-display text-lg font-semibold text-slate-900">
                        {device.accessPointName}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {DEVICE_TYPE_LABELS[device.deviceType]} · {device.locationLabel}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
                        <span>Connectivity: Online (Simulated)</span>
                        {device.batteryPercent !== null && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Battery className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                            {device.batteryPercent}%
                          </span>
                        )}
                      </div>

                      <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs">
                        <p className="font-medium text-slate-700">Lock Verification State</p>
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
                                1/3 Command Submitted — Awaiting gateway...
                              </span>
                            </>
                          )}
                          {phase === 'accepted' && (
                            <>
                              <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
                              <span className="font-medium text-blue-800">
                                2/3 Command Accepted — Awaiting physical sensor...
                              </span>
                            </>
                          )}
                          {phase === 'physically_verified' && (
                            <>
                              <CheckCircle2 className="h-4 w-4 text-green-700" aria-hidden="true" />
                              <span className="font-semibold text-green-800">
                                3/3 Physically Verified Unlock (Simulated)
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
                          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <Lock className="h-4 w-4" aria-hidden="true" />
                          <span>Return to Locked State</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleSimulatedUnlock(device)}
                          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-medium text-white hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-600 transition-colors cursor-pointer"
                        >
                          <KeyRound className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {isPending ? 'Verifying Physical Lock...' : 'Simulate Unlock Command'}
                          </span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          {activeTab === 'visitors' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <SectionCard
                  title="Create Temporary Visitor Pass (Demo)"
                  description="Generates a Stage 1 demonstration visitor PIN scoped to your unit."
                >
                  <form onSubmit={handleCreateDemoVisitor} className="space-y-4">
                    <FormField id="visitor-name" label="Visitor Full Name">
                      <TextInput
                        id="visitor-name"
                        value={newVisitorName}
                        onChange={(e) => setNewVisitorName(e.target.value)}
                        placeholder="e.g. Grace Njeri"
                      />
                    </FormField>
                    <button
                      type="submit"
                      className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#0A192F] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#112442] cursor-pointer"
                    >
                      Generate Demo Pass
                    </button>
                  </form>
                </SectionCard>
              </div>

              <div className="lg:col-span-7">
                <SectionCard title="Your Visitor Invitations (Demo)" noPadding>
                  <div className="divide-y divide-slate-100">
                    {visitors.map((vp) => (
                      <div
                        key={vp.id}
                        className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{vp.visitorName}</p>
                          <p className="text-xs text-slate-500">
                            {vp.accessScope} · {vp.validFrom} – {vp.validUntil}
                          </p>
                        </div>
                        <div className="text-xs sm:text-right">
                          <p className="font-mono font-semibold text-slate-900 tabular-nums">
                            PIN: {vp.pinCodeDemo}
                          </p>
                          <p className="text-slate-500">{vp.status}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <SectionCard title="Recent Unit & Gate Access History (Demo)" noPadding>
              <div className="divide-y divide-slate-100">
                {DEMO_ACCESS_HISTORY.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex flex-col justify-between gap-1 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{evt.accessPointName}</p>
                      <p className="text-xs text-slate-500">
                        {evt.actorName} · {evt.method}
                      </p>
                    </div>
                    <div className="text-xs sm:text-right">
                      <p className="font-medium text-slate-800">{evt.outcome}</p>
                      <p className="font-mono tabular-nums text-slate-500">{evt.timestamp}</p>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {activeTab === 'unit' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <SectionCard title="Household & Lease Info (Demo)">
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 text-sm text-slate-700">
                    <Users className="h-5 w-5 text-blue-700" aria-hidden="true" />
                    <span>
                      Unit {unit.unitCode} · {unit.unitType}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Lease Period: {unit.leaseStart} to {unit.leaseEnd}
                  </p>
                  <p className="text-xs text-slate-500">
                    Registered Household Members: {unit.householdMembers} (Primary: {user?.fullName})
                  </p>
                </div>
              </SectionCard>

              <SectionCard title="Maintenance & Support">
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 text-sm text-slate-700">
                    <Wrench className="h-5 w-5 text-blue-700" aria-hidden="true" />
                    <span>Estate Support Desk (Stage 1 Demo)</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Log a demonstration maintenance or lock hardware support request for your unit.
                  </p>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <ShieldAlert className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <span>Emergency Gatehouse Line: Configured per estate in Stage 2</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSupportModalOpen(true)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    Log Demo Support Request
                  </button>
                </div>
              </SectionCard>
            </div>
          )}
        </div>
      </main>

      <nav
        aria-label="Mobile tenant navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {(
            [
              { id: 'locks', label: 'Locks', icon: KeyRound },
              { id: 'visitors', label: 'Visitors', icon: UserCheck },
              { id: 'history', label: 'History', icon: History },
              { id: 'unit', label: 'My Unit', icon: Home },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 ${
                  active ? 'text-blue-700 font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-[11px] leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <Modal
        open={supportModalOpen}
        onClose={() => setSupportModalOpen(false)}
        title="Log Maintenance Request (Demo)"
        subtitle={`Unit ${unit.unitCode}`}
      >
        <form onSubmit={handleSubmitDemoSupport} className="space-y-4">
          <FormField id="support-subject" label="Issue Summary">
            <TextInput
              id="support-subject"
              value={supportSubject}
              onChange={(e) => setSupportSubject(e.target.value)}
              placeholder="e.g. Keypad backlight check"
            />
          </FormField>
          <FormField id="support-details" label="Details (Optional)">
            <TextAreaInput
              id="support-details"
              rows={3}
              value={supportDetails}
              onChange={(e) => setSupportDetails(e.target.value)}
              placeholder="Describe the issue for estate management..."
            />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSupportModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
            >
              Submit Demo Request
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
