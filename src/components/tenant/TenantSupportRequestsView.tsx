import React, { useEffect, useState } from 'react';
import { LifeBuoy, Plus, Wrench } from 'lucide-react';
import type { TenantLanguage } from '../../i18n/tenantCopy';
import type { ServiceAuthContext } from '../../services/propertyService';
import { createTenantRequest } from '../../services/tenantService';
import type { PropertyUnit, TenantRequestRecord } from '../../types/portal';
import { SectionCard } from '../ui/Card';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

export interface TenantSupportPreset {
  requestType: 'maintenance' | 'support';
  category: string;
  subject: string;
}

interface TenantSupportRequestsViewProps {
  lang?: TenantLanguage;
  requests: TenantRequestRecord[];
  unit: PropertyUnit | null;
  userEmail?: string;
  authCtx: ServiceAuthContext;
  initialPreset?: TenantSupportPreset | null;
  onClearPreset?: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (payload: {
    tone: 'success' | 'info' | 'warning' | 'alert';
    title: string;
    message?: string;
  }) => void;
}

const REQUEST_STATUS_LABELS: Record<TenantRequestRecord['status'], string> = {
  open: 'Open',
  in_review: 'In Review',
  resolved: 'Resolved',
};

const REQUEST_STATUS_COLOR: Record<TenantRequestRecord['status'], string> = {
  open: 'text-amber-700',
  in_review: 'text-sky-700',
  resolved: 'text-emerald-700',
};

export const TenantSupportRequestsView: React.FC<TenantSupportRequestsViewProps> = ({
  lang = 'en',
  requests,
  unit,
  userEmail,
  authCtx,
  initialPreset,
  onClearPreset,
  onRefresh,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [requestType, setRequestType] = useState<'maintenance' | 'support'>('maintenance');
  const [category, setCategory] = useState('SmartLock Hardware');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [priority, setPriority] = useState<'normal' | 'urgent'>('normal');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialPreset) return;
    setRequestType(initialPreset.requestType);
    setCategory(initialPreset.category);
    setSubject(initialPreset.subject);
    setDetails('');
    setPriority('normal');
    setFormError(null);
    setModalOpen(true);
    onClearPreset?.();
  }, [initialPreset, onClearPreset]);

  const maintenanceRequests = requests.filter((r) => r.requestType === 'maintenance');
  const supportRequests = requests.filter((r) => r.requestType === 'support');

  const openModal = (type: 'maintenance' | 'support') => {
    setRequestType(type);
    setCategory(type === 'maintenance' ? 'SmartLock Hardware' : 'Lease & Access');
    setSubject('');
    setDetails('');
    setPriority('normal');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3) {
      setFormError(
        lang === 'sw'
          ? 'Weka maelezo mafupi ya tatizo au ombi.'
          : 'Enter a clear issue or inquiry summary.'
      );
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await createTenantRequest(
        authCtx,
        {
          requestType,
          category,
          subject: subject.trim(),
          details: details.trim(),
          priority,
        },
        userEmail
      );
      onNotify({
        tone: 'success',
        title:
          requestType === 'maintenance'
            ? lang === 'sw'
              ? 'Ombi la matengenezo limetumwa'
              : 'Maintenance Request Sent'
            : lang === 'sw'
            ? 'Ombi la msaada limetumwa'
            : 'Support Request Sent',
        message: subject.trim(),
      });
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <SectionCard
        title={lang === 'sw' ? 'Maombi ya Matengenezo' : 'Maintenance Requests'}
        description={
          lang === 'sw'
            ? 'Matatizo ya kufuli, vihisi vya mlango, na marekebisho ya nyumba'
            : 'SmartLock hardware, door sensors, and apartment repairs'
        }
        noPadding
        action={
          <button
            type="button"
            onClick={() => openModal('maintenance')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0E148B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132795] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'sw' ? 'Matengenezo Mapya' : 'New Maintenance'}</span>
          </button>
        }
      >
        {maintenanceRequests.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            No maintenance requests logged for {unit?.unitCode ?? 'your unit'}.
          </div>
        ) : (
          <div className="divide-y divide-[#E3EEFF]">
            {maintenanceRequests.map((req) => (
              <div key={req.id} className="px-5 py-4 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <Wrench className="h-3.5 w-3.5 text-[#0E148B]" aria-hidden="true" />
                    {req.category} · {req.priority === 'urgent' ? 'Urgent' : 'Normal'}
                  </span>
                  <span className={`font-semibold ${REQUEST_STATUS_COLOR[req.status]}`}>
                    {REQUEST_STATUS_LABELS[req.status]}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#07102E]">{req.subject}</p>
                {req.details && <p className="text-xs text-slate-600">{req.details}</p>}
                <p className="font-mono text-[11px] tabular-nums text-slate-400">
                  {req.createdAt.slice(0, 16).replace('T', ' ')}
                </p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title={lang === 'sw' ? 'Maombi ya Msaada' : 'Support Requests'}
        description={
          lang === 'sw'
            ? 'Maswali ya mkataba, usajili wa kidole/kadi, na msaada wa ofisi'
            : 'Estate desk inquiries, keycards, fingerprints, and resident assistance'
        }
        noPadding
        action={
          <button
            type="button"
            onClick={() => openModal('support')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#0E148B] hover:bg-[#DCEBFF] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'sw' ? 'Ombi Jipya' : 'New Support Ticket'}</span>
          </button>
        }
      >
        {supportRequests.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            No support requests submitted yet.
          </div>
        ) : (
          <div className="divide-y divide-[#E3EEFF]">
            {supportRequests.map((req) => (
              <div key={req.id} className="px-5 py-4 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <LifeBuoy className="h-3.5 w-3.5 text-[#0E148B]" aria-hidden="true" />
                    {req.category}
                  </span>
                  <span className={`font-semibold ${REQUEST_STATUS_COLOR[req.status]}`}>
                    {REQUEST_STATUS_LABELS[req.status]}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#07102E]">{req.subject}</p>
                {req.details && <p className="text-xs text-slate-600">{req.details}</p>}
                <p className="font-mono text-[11px] tabular-nums text-slate-400">
                  {req.createdAt.slice(0, 16).replace('T', ' ')}
                </p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          requestType === 'maintenance' ? 'Log Maintenance Request' : 'Submit Support Request'
        }
        subtitle={`${unit?.unitCode ?? 'Assigned Unit'} · Routed to Estate Management`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              {formError}
            </p>
          )}
          <FormField id="req-cat" label="Category">
            <SelectInput
              id="req-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {requestType === 'maintenance' ? (
                <>
                  <option value="SmartLock Hardware">SmartLock Hardware / Keypad</option>
                  <option value="Door Sensor & Latch">Door Sensor &amp; Latch</option>
                  <option value="Battery Replacement">Battery Replacement</option>
                  <option value="General Unit Maintenance">General Unit Maintenance</option>
                </>
              ) : (
                <>
                  <option value="Lease & Access">Lease &amp; Access Status</option>
                  <option value="Visitor Policy">Visitor &amp; Gate Policy</option>
                  <option value="Household Members">Household Member Onboarding</option>
                  <option value="Account & App Support">Account &amp; Mobile App Support</option>
                </>
              )}
            </SelectInput>
          </FormField>
          <FormField id="req-priority" label="Priority">
            <SelectInput
              id="req-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'normal' | 'urgent')}
            >
              <option value="normal">Normal</option>
              <option value="urgent">Urgent (Access / Security Impact)</option>
            </SelectInput>
          </FormField>
          <FormField id="req-subject" label="Summary">
            <TextInput
              id="req-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={
                requestType === 'maintenance'
                  ? 'e.g. Unit B Main House Door keypad backlight check'
                  : 'e.g. Question about holiday guest parking'
              }
            />
          </FormField>
          <FormField id="req-details" label="Details">
            <TextAreaInput
              id="req-details"
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide helpful details for estate staff..."
            />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-[#B6D8FF] bg-white px-4 py-2 text-xs font-medium text-[#0E148B] hover:bg-[#EFF6FF] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132795] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
