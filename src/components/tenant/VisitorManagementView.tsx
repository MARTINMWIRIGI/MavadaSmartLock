import React, { useMemo, useState } from 'react';
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  DoorOpen,
  History,
  KeyRound,
  Phone,
  Plus,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { DEVICE_TYPE_LABELS } from '../../data/demoData';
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
import { SectionCard } from '../ui/Card';
import { FormField, TextAreaInput, TextInput } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface VisitorManagementViewProps {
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

const STATUS_LABEL: Record<VisitorInvitationStatus, string> = {
  active: 'Active',
  expired: 'Expired',
  revoked: 'Revoked',
};

const STATUS_STYLE: Record<VisitorInvitationStatus, string> = {
  active: 'text-emerald-700',
  expired: 'text-slate-500',
  revoked: 'text-red-700',
};

function defaultDateTimeLocal(offsetHours: number): string {
  const d = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const VisitorManagementView: React.FC<VisitorManagementViewProps> = ({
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
  const [statusFilter, setStatusFilter] = useState<'all' | VisitorInvitationStatus>('all');
  const [createOpen, setCreateOpen] = useState(false);

  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [visitorEmail, setVisitorEmail] = useState('');
  const [selectedApIds, setSelectedApIds] = useState<string[]>(() =>
    accessPoints.map((a) => a.id)
  );
  const [validFrom, setValidFrom] = useState(() => defaultDateTimeLocal(0));
  const [validUntil, setValidUntil] = useState(() => defaultDateTimeLocal(6));
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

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

  const openCreateModal = () => {
    setVisitorName('');
    setVisitorPhone('');
    setVisitorEmail('');
    setSelectedApIds(accessPoints.map((a) => a.id));
    setValidFrom(defaultDateTimeLocal(0));
    setValidUntil(defaultDateTimeLocal(6));
    setNotes('');
    setFormError(null);
    setCreateOpen(true);
  };

  const toggleAccessPoint = (apId: string) => {
    setSelectedApIds((prev) =>
      prev.includes(apId) ? prev.filter((id) => id !== apId) : [...prev, apId]
    );
  };

  const handleCreateInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (visitorName.trim().length < 2) {
      setFormError('Enter the visitor full name.');
      return;
    }
    if (visitorPhone.trim().length < 4) {
      setFormError('Enter a valid visitor phone number.');
      return;
    }
    if (selectedApIds.length === 0) {
      setFormError('Select at least one permitted access point.');
      return;
    }
    if (new Date(validUntil) <= new Date(validFrom)) {
      setFormError('Access expiry time must be after the start time.');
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
        title: 'Visitor Invitation Issued',
        message: `${created.visitorName} · Simulated PIN ${created.pinCode}`,
      });
      await onRefresh();
      setCreateOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create visitor invitation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (inv: VisitorInvitationRecord) => {
    try {
      await revokeVisitorInvitation(authCtx, inv.id, userEmail);
      onNotify({
        tone: 'info',
        title: 'Invitation Revoked',
        message: `${inv.visitorName} (PIN ${inv.pinCode}) can no longer check in.`,
      });
      await onRefresh();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Revocation Failed',
        message: err instanceof Error ? err.message : 'Unable to revoke invitation.',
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
        title: result.allowed
          ? `Simulated Check-In: ${inv.visitorName}`
          : `Access Blocked: ${inv.visitorName}`,
        message: result.outcome,
      });
      await onRefresh();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Simulation Failed',
        message: err instanceof Error ? err.message : 'Could not record visitor access event.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Invitations List */}
        <div className="lg:col-span-7 space-y-4">
          <SectionCard
            title="Visitor Invitations"
            description={`${estate?.name ?? 'Property'} · ${unit?.unitCode ?? 'Assigned Unit'} · Simulated PIN passes`}
            noPadding
            action={
              <button
                type="button"
                disabled={!tenantAccessActive || accessPoints.length === 0}
                onClick={openCreateModal}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0A192F] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Invite Visitor</span>
              </button>
            }
          >
            {/* Status Filter Bar */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
              {(
                [
                  ['all', `All (${counts.all})`],
                  ['active', `Active (${counts.active})`],
                  ['expired', `Expired (${counts.expired})`],
                  ['revoked', `Revoked (${counts.revoked})`],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    statusFilter === tab
                      ? 'bg-[#0A192F] text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredInvitations.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="font-display text-sm font-semibold text-slate-900">
                  No {statusFilter === 'all' ? '' : statusFilter} visitor invitations
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Create a time-limited visitor invitation to issue a temporary simulated access PIN.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredInvitations.map((inv) => (
                  <article key={inv.id} className="px-5 py-4 space-y-3">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className={`font-semibold ${STATUS_STYLE[inv.status]}`}>
                            {STATUS_LABEL[inv.status]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            PIN: {inv.pinCode} (Simulated)
                          </span>
                        </div>
                        <h3 className="mt-1 font-display text-sm font-semibold text-slate-900">
                          {inv.visitorName}
                        </h3>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" aria-hidden="true" />
                            {inv.visitorPhone}
                          </span>
                          {inv.visitorEmail && <span>· {inv.visitorEmail}</span>}
                        </p>
                      </div>

                      <div className="text-xs text-slate-500 tabular-nums sm:text-right shrink-0">
                        <p className="inline-flex items-center gap-1 font-medium text-slate-700">
                          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {inv.validFrom.replace('T', ' ')} → {inv.validUntil.replace('T', ' ')}
                          </span>
                        </p>
                        {inv.revokedAt && (
                          <p className="text-red-700">Revoked {inv.revokedAt.slice(0, 16).replace('T', ' ')}</p>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600">
                      <span className="font-medium text-slate-700">Permitted Access Points:</span>{' '}
                      {inv.accessPointLabel}
                    </p>
                    {inv.notes && (
                      <p className="text-xs text-slate-500">Note: {inv.notes}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleSimulateVisitorCheckIn(inv)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        <DoorOpen className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                        <span>Simulate Visitor Access</span>
                      </button>

                      {inv.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => void handleRevoke(inv)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Revoke Invitation</span>
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        {/* Visitor Access History */}
        <div className="lg:col-span-5">
          <SectionCard
            title="Visitor Access History"
            description="Recorded simulated visitor check-ins and blocked attempts"
            noPadding
          >
            {visitorOnlyEvents.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                No visitor access events recorded yet. Use Simulate Visitor Access on an invitation
                to log a gate or door check-in.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {visitorOnlyEvents.map((evt) => {
                  const isDenied = evt.outcome.toLowerCase().includes('denied');
                  return (
                    <div key={evt.id} className="px-5 py-4 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                          <UserCheck className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                          {evt.actorName}
                        </span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {evt.occurredAt.slice(0, 19).replace('T', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">{evt.accessPointName}</p>
                      <div className="flex items-center justify-between text-xs pt-0.5">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            isDenied ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {isDenied ? (
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{evt.outcome}</span>
                        </span>
                        <span className="text-slate-400">{evt.method}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      {/* Create Visitor Invitation Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Visitor Invitation"
        subtitle={`${estate?.name ?? 'Estate'} · ${unit?.unitCode ?? 'Assigned Unit'} · Simulated PIN`}
      >
        <form onSubmit={handleCreateInvitation} className="space-y-4">
          {formError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {formError}
            </p>
          )}

          <FormField id="vis-name" label="Visitor Full Name">
            <TextInput
              id="vis-name"
              value={visitorName}
              onChange={(e) => setVisitorName(e.target.value)}
              placeholder="e.g. Grace Njeri"
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="vis-phone" label="Visitor Phone Contact">
              <TextInput
                id="vis-phone"
                value={visitorPhone}
                onChange={(e) => setVisitorPhone(e.target.value)}
                placeholder="+254 712 345 678"
              />
            </FormField>
            <FormField id="vis-email" label="Visitor Email (Optional)">
              <TextInput
                id="vis-email"
                type="email"
                value={visitorEmail}
                onChange={(e) => setVisitorEmail(e.target.value)}
                placeholder="visitor@example.com"
              />
            </FormField>
          </div>

          <div>
            <p className="block text-xs font-medium text-slate-700">
              Permitted Property &amp; Access Points ({estate?.name ?? 'Assigned Estate'})
            </p>
            <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              {accessPoints.map((ap) => (
                <label key={ap.id} className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedApIds.includes(ap.id)}
                    onChange={() => toggleAccessPoint(ap.id)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>
                    <span className="font-medium text-slate-900">{ap.name}</span>{' '}
                    <span className="text-slate-500">({DEVICE_TYPE_LABELS[ap.deviceType]})</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="vis-from" label="Access Start Date & Time">
              <TextInput
                id="vis-from"
                type="datetime-local"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
              />
            </FormField>
            <FormField id="vis-until" label="Access Expiry Date & Time">
              <TextInput
                id="vis-until"
                type="datetime-local"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </FormField>
          </div>

          <FormField id="vis-notes" label="Visit Purpose / Gate Notes (Optional)">
            <TextAreaInput
              id="vis-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Delivery, plumbing visit, family guest..."
            />
          </FormField>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Generating Pass...' : 'Issue Visitor Invitation'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
