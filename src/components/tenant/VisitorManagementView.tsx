import React, { useMemo, useState } from 'react';
import {
  Ban,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  DoorOpen,
  KeyRound,
  Phone,
  Plus,
  Share2,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import { DEVICE_TYPE_LABELS } from '../../data/demoData';
import type { TenantCopy, TenantLanguage } from '../../i18n/tenantCopy';
import type { ServiceAuthContext } from '../../services/propertyService';
import {
  createVisitorInvitation,
  revokeVisitorInvitation,
  simulateVisitorAccess,
} from '../../services/tenantService';
import type {
  AccessPoint,
  Estate,
  PropertyUnit,
  VisitorAccessEvent,
  VisitorInvitationRecord,
  VisitorInvitationStatus,
} from '../../types/portal';
import { FormField, TextAreaInput, TextInput } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface VisitorManagementViewProps {
  lang: TenantLanguage;
  copy: TenantCopy;
  invitations: VisitorInvitationRecord[];
  accessEvents: VisitorAccessEvent[];
  accessPoints: AccessPoint[];
  estate: Estate | null;
  unit: PropertyUnit | null;
  userEmail?: string;
  tenantAccessActive: boolean;
  authCtx: ServiceAuthContext;
  onRefresh: () => Promise<void>;
  onNotify: (payload: {
    tone: 'success' | 'info' | 'warning' | 'alert';
    title: string;
    message?: string;
  }) => void;
}

type DurationPreset = '2h' | '8h' | '24h' | 'custom';

function defaultDateTimeLocal(offsetHours: number): string {
  const d = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const VisitorManagementView: React.FC<VisitorManagementViewProps> = ({
  lang,
  copy,
  invitations,
  accessEvents,
  accessPoints,
  estate,
  unit,
  userEmail,
  tenantAccessActive,
  authCtx,
  onRefresh,
  onNotify,
}) => {
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | 'expired' | 'revoked'>(
    () => (invitations.some((i) => i.status === 'active') ? 'active' : 'all')
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);

  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [visitorEmail, setVisitorEmail] = useState('');
  const [selectedApIds, setSelectedApIds] = useState<string[]>(() =>
    accessPoints.map((a) => a.id)
  );
  const [durationPreset, setDurationPreset] = useState<DurationPreset>('8h');
  const [validFrom, setValidFrom] = useState(() => defaultDateTimeLocal(0));
  const [validUntil, setValidUntil] = useState(() => defaultDateTimeLocal(8));
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<VisitorInvitationRecord | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      all: invitations.length,
      active: invitations.filter((i) => i.status === 'active').length,
      expired: invitations.filter((i) => i.status === 'expired').length,
      revoked: invitations.filter((i) => i.status === 'revoked').length,
    }),
    [invitations]
  );

  const filteredInvitations = useMemo(() => {
    if (statusFilter === 'all') return invitations;
    return invitations.filter((i) => i.status === statusFilter);
  }, [invitations, statusFilter]);

  const visitorOnlyEvents = useMemo(
    () => accessEvents.filter((evt) => evt.actorType === 'Visitor'),
    [accessEvents]
  );

  const statusLabel: Record<VisitorInvitationStatus, string> = {
    active: copy.visitors.statusActive,
    expired: copy.visitors.statusExpired,
    revoked: copy.visitors.statusRevoked,
  };

  const statusStyle: Record<VisitorInvitationStatus, string> = {
    active: 'text-emerald-700',
    expired: 'text-slate-500',
    revoked: 'text-red-700',
  };

  const applyDurationPreset = (preset: DurationPreset) => {
    setDurationPreset(preset);
    if (preset === '2h') {
      setValidFrom(defaultDateTimeLocal(0));
      setValidUntil(defaultDateTimeLocal(2));
    } else if (preset === '8h') {
      setValidFrom(defaultDateTimeLocal(0));
      setValidUntil(defaultDateTimeLocal(8));
    } else if (preset === '24h') {
      setValidFrom(defaultDateTimeLocal(0));
      setValidUntil(defaultDateTimeLocal(24));
    }
  };

  const openCreateModal = () => {
    setWizardStep(1);
    setVisitorName('');
    setVisitorPhone('');
    setVisitorEmail('');
    setSelectedApIds(accessPoints.map((a) => a.id));
    setDurationPreset('8h');
    setValidFrom(defaultDateTimeLocal(0));
    setValidUntil(defaultDateTimeLocal(8));
    setNotes('');
    setFormError(null);
    setCreateOpen(true);
  };

  const toggleAccessPoint = (apId: string) => {
    setSelectedApIds((prev) =>
      prev.includes(apId) ? prev.filter((id) => id !== apId) : [...prev, apId]
    );
  };

  const handleNextStep = () => {
    setFormError(null);
    if (wizardStep === 1) {
      if (visitorName.trim().length < 2) {
        setFormError(
          lang === 'sw' ? 'Weka jina kamili la mgeni.' : 'Please enter the visitor full name.'
        );
        return;
      }
      if (visitorPhone.trim().length < 4) {
        setFormError(
          lang === 'sw' ? 'Weka namba ya simu ya mgeni.' : 'Please enter a visitor phone number.'
        );
        return;
      }
      setWizardStep(2);
      return;
    }

    if (wizardStep === 2) {
      if (selectedApIds.length === 0) {
        setFormError(
          lang === 'sw'
            ? 'Chagua angalau mlango au lango moja.'
            : 'Please select at least one permitted door or gate.'
        );
        return;
      }
      if (new Date(validUntil) <= new Date(validFrom)) {
        setFormError(
          lang === 'sw'
            ? 'Muda wa kuisha lazima uwe baada ya muda wa kuanza.'
            : 'End time must be after start time.'
        );
        return;
      }
      setWizardStep(3);
    }
  };

  const handleCreateInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (wizardStep !== 3) {
      handleNextStep();
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const created = await createVisitorInvitation(
        authCtx,
        {
          visitorName: visitorName.trim(),
          visitorPhone: visitorPhone.trim(),
          visitorEmail: visitorEmail.trim() || undefined,
          permittedAccessPointIds: selectedApIds,
          validFrom,
          validUntil,
          notes: notes.trim() || undefined,
        },
        userEmail
      );
      onNotify({
        tone: 'success',
        title: lang === 'sw' ? 'PIN ya mgeni imeundwa' : 'Visitor PIN Created',
        message: `${created.visitorName} · PIN ${created.pinCode}`,
      });
      await onRefresh();
      setStatusFilter('active');
      setCreateOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to create visitor invitation.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!pendingRevoke) return;
    const inv = pendingRevoke;
    setRevokingId(inv.id);
    try {
      await revokeVisitorInvitation(authCtx, inv.id, userEmail);
      setPendingRevoke(null);
      onNotify({
        tone: 'info',
        title: lang === 'sw' ? 'Ruhusa imefutwa' : 'Visitor Pass Cancelled',
        message: `${inv.visitorName} (PIN ${inv.pinCode})`,
      });
      await onRefresh();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: lang === 'sw' ? 'Imeshindwa kufuta' : 'Cancellation Failed',
        message: err instanceof Error ? err.message : 'Unable to cancel invitation.',
      });
    } finally {
      setRevokingId(null);
    }
  };

  const handleCopyPin = async (inv: VisitorInvitationRecord) => {
    try {
      await navigator.clipboard.writeText(inv.pinCode);
      setCopiedId(inv.id);
      setTimeout(() => {
        setCopiedId((curr) => (curr === inv.id ? null : curr));
      }, 2000);
    } catch {
      onNotify({
        tone: 'info',
        title: `${copy.visitors.pinLabel}: ${inv.pinCode}`,
      });
    }
  };

  const handleSharePass = async (inv: VisitorInvitationRecord) => {
    const shareText = `Mavada SmartLock Guest Pass\nVisitor: ${inv.visitorName}\nEstate: ${
      estate?.name ?? 'Residence'
    } (${unit?.unitCode ?? 'Unit'})\nDoors: ${inv.accessPointLabel}\nPIN: ${inv.pinCode}\nValid: ${inv.validFrom.replace(
      'T',
      ' '
    )} to ${inv.validUntil.replace('T', ' ')}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Guest Pass for ${inv.visitorName}`,
          text: shareText,
        });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      onNotify({
        tone: 'success',
        title: lang === 'sw' ? 'Maelezo yamenakiliwa' : 'Visitor Pass Details Copied',
        message: lang === 'sw' ? 'Bandika kwenye WhatsApp au SMS.' : 'Ready to paste into WhatsApp or SMS.',
      });
    } catch {
      onNotify({
        tone: 'info',
        title: `PIN: ${inv.pinCode}`,
        message: inv.accessPointLabel,
      });
    }
  };

  const handleSimulateVisitorCheckIn = async (inv: VisitorInvitationRecord) => {
    try {
      const result = await simulateVisitorAccess(
        authCtx,
        inv.id,
        inv.permittedAccessPointIds[0],
        userEmail
      );
      onNotify({
        tone: result.allowed ? 'success' : 'warning',
        title: inv.visitorName,
        message: result.outcome,
      });
      await onRefresh();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Check-In Failed',
        message: err instanceof Error ? err.message : 'Could not record visitor access event.',
      });
    }
  };

  const selectedDoorNames = useMemo(
    () =>
      accessPoints
        .filter((ap) => selectedApIds.includes(ap.id))
        .map((ap) => ap.name)
        .join(' · '),
    [accessPoints, selectedApIds]
  );

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <section className="rounded-2xl border border-[#C9E0FF] bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-xl font-bold text-[#07102E]">
              {copy.visitors.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{copy.visitors.subtitle}</p>
          </div>
          <button
            type="button"
            disabled={!tenantAccessActive || accessPoints.length === 0}
            onClick={openCreateModal}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#0E148B] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#132795] disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{copy.visitors.inviteButton}</span>
          </button>
        </div>

        {/* Status Filter Buttons */}
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ['active', copy.visitors.tabActive(counts.active)],
              ['all', copy.visitors.tabAll(counts.all)],
              ['expired', copy.visitors.tabExpired(counts.expired)],
              ['revoked', copy.visitors.tabRevoked(counts.revoked)],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === tab
                  ? 'bg-[#0E148B] text-white'
                  : 'border border-[#C9E0FF] bg-[#EFF6FF] text-[#0E148B] hover:bg-[#DCEBFF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Passes List */}
        <div className="lg:col-span-7 space-y-4">
          {filteredInvitations.length === 0 ? (
            <div className="rounded-2xl border border-[#C9E0FF] bg-white px-6 py-12 text-center shadow-sm space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F4FF] text-[#0E148B]">
                <Users className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-base font-semibold text-[#07102E]">
                {statusFilter === 'active'
                  ? copy.visitors.emptyActiveTitle
                  : copy.visitors.emptyAllTitle}
              </h2>
              <p className="mx-auto max-w-sm text-sm text-slate-500">
                {statusFilter === 'active'
                  ? copy.visitors.emptyActiveBody
                  : copy.visitors.emptyAllBody}
              </p>
              {tenantAccessActive && accessPoints.length > 0 && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0E148B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#132795] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{copy.visitors.inviteButton}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredInvitations.map((inv) => {
                const isCopied = copiedId === inv.id;
                return (
                  <article
                    key={inv.id}
                    className="rounded-2xl border border-[#C9E0FF] bg-white p-5 shadow-sm space-y-4"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div>
                        <p className={`text-xs font-bold ${statusStyle[inv.status]}`}>
                          {statusLabel[inv.status]}
                        </p>
                        <h3 className="mt-1 font-display text-lg font-bold text-[#07102E]">
                          {inv.visitorName}
                        </h3>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                          <Phone className="h-3.5 w-3.5 text-[#0E148B]/70" aria-hidden="true" />
                          <span>{inv.visitorPhone}</span>
                        </p>
                      </div>

                      {/* Clear PIN Box */}
                      <div className="rounded-xl border border-[#9FCEFF] bg-[#EFF6FF] px-4 py-2.5 text-left sm:text-right">
                        <p className="text-[11px] font-semibold text-[#0E148B]">
                          {copy.visitors.pinLabel}
                        </p>
                        <p className="mt-0.5 font-mono text-xl font-bold tracking-widest text-[#07102E] tabular-nums">
                          {inv.pinCode}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 rounded-xl border border-[#E3EEFF] bg-[#F4F9FF] p-3.5 text-xs text-slate-700">
                      <p className="flex items-center gap-1.5 font-medium">
                        <CalendarClock className="h-3.5 w-3.5 text-[#0E148B] shrink-0" aria-hidden="true" />
                        <span className="tabular-nums">
                          {inv.validFrom.slice(0, 16).replace('T', ' ')} →{' '}
                          {inv.validUntil.slice(0, 16).replace('T', ' ')}
                        </span>
                      </p>
                      <p>
                        <span className="font-semibold text-[#07102E]">
                          {copy.visitors.permittedDoors}:
                        </span>{' '}
                        {inv.accessPointLabel}
                      </p>
                      {inv.notes && (
                        <p className="text-slate-500">{inv.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyPin(inv)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B6D8FF] bg-white px-3.5 py-2 text-xs font-semibold text-[#0E148B] hover:bg-[#EFF6FF] cursor-pointer"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-[#048A1A]" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-[#0E148B]" aria-hidden="true" />
                        )}
                        <span>{isCopied ? copy.visitors.pinCopied : copy.visitors.copyPin}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleSharePass(inv)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B6D8FF] bg-white px-3.5 py-2 text-xs font-semibold text-[#0E148B] hover:bg-[#EFF6FF] cursor-pointer"
                      >
                        <Share2 className="h-3.5 w-3.5 text-[#0E148B]" aria-hidden="true" />
                        <span>{copy.visitors.sharePass}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleSimulateVisitorCheckIn(inv)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#0E148B] hover:bg-[#DCEBFF] cursor-pointer"
                      >
                        <DoorOpen className="h-3.5 w-3.5 text-[#0E148B]" aria-hidden="true" />
                        <span>{copy.visitors.testCheckIn}</span>
                      </button>

                      {inv.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => setPendingRevoke(inv)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{copy.visitors.revokeAccess}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Visitor Arrival History */}
        <div className="lg:col-span-5">
          <section className="rounded-2xl border border-[#C9E0FF] bg-white shadow-sm">
            <div className="rounded-t-2xl border-b border-[#E3EEFF] bg-[#F6FAFF]/80 px-5 py-4">
              <h2 className="font-display text-base font-bold text-[#07102E]">
                {copy.visitors.historyTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">{copy.visitors.historySubtitle}</p>
            </div>

            {visitorOnlyEvents.length === 0 ? (
              <div className="px-5 py-10 text-center space-y-1.5">
                <p className="text-sm font-semibold text-[#07102E]">
                  {copy.visitors.emptyHistoryTitle}
                </p>
                <p className="text-xs text-slate-500">{copy.visitors.emptyHistoryBody}</p>
              </div>
            ) : (
              <div className="divide-y divide-[#E3EEFF]">
                {visitorOnlyEvents.map((evt) => {
                  const isDenied = evt.outcome.toLowerCase().includes('denied');
                  return (
                    <div key={evt.id} className="px-5 py-4 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#07102E]">
                          <UserCheck className="h-3.5 w-3.5 text-[#0E148B]" aria-hidden="true" />
                          {evt.actorName}
                        </span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {evt.occurredAt.slice(0, 16).replace('T', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{evt.accessPointName}</p>
                      <p
                        className={`inline-flex items-center gap-1 pt-0.5 text-xs font-semibold ${
                          isDenied ? 'text-red-700' : 'text-[#048A1A]'
                        }`}
                      >
                        {isDenied ? (
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{evt.outcome}</span>
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Step-by-Step 3-Step Invitation Wizard Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={
          wizardStep === 1
            ? copy.visitors.step1Title
            : wizardStep === 2
            ? copy.visitors.step2Title
            : copy.visitors.step3Title
        }
        subtitle={`${copy.visitors.stepOf(wizardStep, 3)} · ${estate?.name ?? 'Estate'} (${
          unit?.unitCode ?? 'Unit'
        })`}
      >
        <form onSubmit={handleCreateInvitation} className="space-y-4">
          {/* Progress Indicator */}
          <div className="grid grid-cols-3 gap-2" aria-hidden="true">
            {[1, 2, 3].map((step) => (
              <div
                key={step}
                className={`h-1.5 rounded-full transition-colors ${
                  step <= wizardStep ? 'bg-[#0E148B]' : 'bg-[#DCEBFF]'
                }`}
              />
            ))}
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {formError}
            </p>
          )}

          {wizardStep === 1 && (
            <div className="space-y-4">
              <FormField id="vis-name" label={copy.visitors.nameLabel}>
                <TextInput
                  id="vis-name"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder={copy.visitors.namePlaceholder}
                  autoFocus
                />
              </FormField>
              <FormField id="vis-phone" label={copy.visitors.phoneLabel}>
                <TextInput
                  id="vis-phone"
                  value={visitorPhone}
                  onChange={(e) => setVisitorPhone(e.target.value)}
                  placeholder={copy.visitors.phonePlaceholder}
                />
              </FormField>
              <FormField id="vis-notes" label={copy.visitors.notesLabel}>
                <TextAreaInput
                  id="vis-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={copy.visitors.notesPlaceholder}
                />
              </FormField>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold text-[#07102E]">
                  {copy.visitors.durationLabel}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['2h', copy.visitors.duration2h],
                      ['8h', copy.visitors.duration8h],
                      ['24h', copy.visitors.duration24h],
                      ['custom', copy.visitors.durationCustom],
                    ] as const
                  ).map(([presetKey, label]) => (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() => applyDurationPreset(presetKey)}
                      className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        durationPreset === presetKey
                          ? 'bg-[#0E148B] text-white'
                          : 'border border-[#C9E0FF] bg-[#EFF6FF] text-[#0E148B] hover:bg-[#DCEBFF]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {durationPreset === 'custom' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField id="vis-from" label={copy.visitors.startLabel}>
                    <TextInput
                      id="vis-from"
                      type="datetime-local"
                      value={validFrom}
                      onChange={(e) => setValidFrom(e.target.value)}
                    />
                  </FormField>
                  <FormField id="vis-until" label={copy.visitors.endLabel}>
                    <TextInput
                      id="vis-until"
                      type="datetime-local"
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                    />
                  </FormField>
                </div>
              )}

              <div>
                <p className="mb-2 text-xs font-semibold text-[#07102E]">
                  {copy.visitors.doorsLabel}
                </p>
                <div className="space-y-2 rounded-xl border border-[#C9E0FF] bg-[#F4F9FF] p-3">
                  {accessPoints.map((ap) => (
                    <label
                      key={ap.id}
                      className="flex min-h-[40px] items-center gap-3 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedApIds.includes(ap.id)}
                        onChange={() => toggleAccessPoint(ap.id)}
                        className="h-4 w-4 rounded border-[#B6D8FF] text-[#0E148B]"
                      />
                      <span>
                        <span className="font-semibold text-[#07102E]">{ap.name}</span>{' '}
                        <span className="text-slate-500">
                          ({DEVICE_TYPE_LABELS[ap.deviceType]})
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {wizardStep === 3 && (
            <div className="space-y-3 rounded-2xl border border-[#C9E0FF] bg-[#F4F9FF] p-4 text-sm">
              <div>
                <p className="text-xs text-[#0E148B]/75">{copy.visitors.nameLabel}</p>
                <p className="font-semibold text-[#07102E]">{visitorName}</p>
                <p className="text-xs text-slate-600">{visitorPhone}</p>
              </div>
              <div className="border-t border-[#C9E0FF] pt-3">
                <p className="text-xs text-[#0E148B]/75">{copy.visitors.validPeriod}</p>
                <p className="font-mono text-xs font-semibold text-[#07102E] tabular-nums">
                  {validFrom.replace('T', ' ')} → {validUntil.replace('T', ' ')}
                </p>
              </div>
              <div className="border-t border-[#C9E0FF] pt-3">
                <p className="text-xs text-[#0E148B]/75">{copy.visitors.permittedDoors}</p>
                <p className="text-xs font-semibold text-[#07102E]">{selectedDoorNames}</p>
              </div>
              {notes.trim() && (
                <div className="border-t border-[#C9E0FF] pt-3">
                  <p className="text-xs text-[#0E148B]/75">{copy.visitors.notesLabel}</p>
                  <p className="text-xs text-slate-700">{notes}</p>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-between gap-3 pt-2">
            {wizardStep > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setWizardStep((prev) => (prev === 3 ? 2 : 1));
                }}
                className="min-h-[48px] rounded-xl border border-[#B6D8FF] bg-white px-4 py-2.5 text-xs font-semibold text-[#0E148B] hover:bg-[#EFF6FF] cursor-pointer"
              >
                {copy.visitors.backStep}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="min-h-[48px] rounded-xl border border-[#B6D8FF] bg-white px-4 py-2.5 text-xs font-semibold text-[#0E148B] hover:bg-[#EFF6FF] cursor-pointer"
              >
                {copy.home.cancel}
              </button>
            )}

            {wizardStep < 3 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="min-h-[48px] flex-1 rounded-xl bg-[#0E148B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#132795] cursor-pointer"
              >
                {copy.visitors.nextStep}
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0E148B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#132795] disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>
                  {submitting ? copy.visitors.issuing : copy.visitors.confirmIssueBtn}
                </span>
              </button>
            )}
          </div>
        </form>
      </Modal>

      {/* Confirmation Dialog Before Revoking Visitor Access */}
      <Modal
        open={Boolean(pendingRevoke)}
        onClose={() => setPendingRevoke(null)}
        title={copy.visitors.confirmRevokeTitle(pendingRevoke?.visitorName ?? '')}
        footer={
          <div className="flex w-full gap-3">
            <button
              type="button"
              onClick={() => setPendingRevoke(null)}
              className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {copy.home.cancel}
            </button>
            <button
              type="button"
              disabled={Boolean(revokingId)}
              onClick={() => void handleConfirmRevoke()}
              className="min-h-[48px] flex-1 rounded-xl bg-red-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60 cursor-pointer"
            >
              {copy.visitors.confirmRevokeBtn}
            </button>
          </div>
        }
      >
        <p className="text-sm text-slate-600">{copy.visitors.confirmRevokeBody}</p>
      </Modal>
    </div>
  );
};
