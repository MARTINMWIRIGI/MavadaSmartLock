import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  FilePlus2,
  Layers,
  Plus,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import type { ServiceAuthContext } from '../../services/propertyService';
import {
  createSubscriptionPlan,
  fetchCommercialWorkspace,
  generateCommercialInvoice,
  reconcileManualPayment,
  recordCommercialPayment,
  saveCustomerSubscription,
} from '../../services/commercialService';
import type {
  AppRole,
  BillingCycle,
  CommercialInvoiceRecord,
  CommercialWorkspaceData,
  CustomerSubscriptionRecord,
  PaymentChannel,
  PaymentRecord,
  SubscriptionStatus,
} from '../../types/portal';
import { MetricCard, SectionCard } from '../ui/Card';
import { DataTable, TableColumn } from '../ui/DataTable';
import { FormField, SelectInput, TextInput } from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { InlineNotice } from '../ui/ToastContainer';

interface CommercialBillingWorkspaceProps {
  scopeMode: 'global' | 'organisation';
  organisationId?: string;
  authCtx: ServiceAuthContext;
  actor: { email: string; role: AppRole };
  canManageCommercial: boolean;
  canManagePlans: boolean;
  onNotify: (payload: {
    tone: 'success' | 'info' | 'warning' | 'alert';
    title: string;
    message?: string;
  }) => void;
}

type BillingSubTab = 'invoices' | 'payments' | 'subscriptions' | 'plans';

function formatKes(value: number): string {
  return `KES ${value.toLocaleString('en-KE')}`;
}

export const CommercialBillingWorkspace: React.FC<CommercialBillingWorkspaceProps> = ({
  scopeMode,
  organisationId,
  authCtx,
  actor,
  canManageCommercial,
  canManagePlans,
  onNotify,
}) => {
  const isSuperAdmin = scopeMode === 'global';
  const [subTab, setSubTab] = useState<BillingSubTab>('invoices');
  const [workspace, setWorkspace] = useState<CommercialWorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [orgFilter, setOrgFilter] = useState<string>(organisationId ?? 'all');

  // Create Invoice Modal
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [invOrgId, setInvOrgId] = useState(organisationId ?? 'org-01');
  const [invPeriodStart, setInvPeriodStart] = useState('2026-12-01');
  const [invPeriodEnd, setInvPeriodEnd] = useState('2026-12-31');
  const [invDueDate, setInvDueDate] = useState('2026-12-20');
  const [invNotes, setInvNotes] = useState('');

  // Record Payment Modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payInvoiceId, setPayInvoiceId] = useState('');
  const [payChannel, setPayChannel] = useState<PaymentChannel>('bank_transfer_manual');
  const [payReference, setPayReference] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Reconcile Manual Payment Modal
  const [reconcilingPayment, setReconcilingPayment] = useState<PaymentRecord | null>(null);
  const [stmtRef, setStmtRef] = useState('');
  const [stmtNotes, setStmtNotes] = useState('');

  // Edit Subscription / Lock Quantity Modal
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [subOrgId, setSubOrgId] = useState(organisationId ?? 'org-01');
  const [subPlanId, setSubPlanId] = useState('plan-enterprise');
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>('active');
  const [subLockQty, setSubLockQty] = useState('65');
  const [subCycle, setSubCycle] = useState<BillingCycle>('monthly');
  const [subReason, setSubReason] = useState('');

  // New Plan Modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planCode, setPlanCode] = useState('');
  const [planName, setPlanName] = useState('');
  const [planAudience, setPlanAudience] = useState('');
  const [planBaseFee, setPlanBaseFee] = useState('18000');
  const [planPerLockFee, setPlanPerLockFee] = useState('380');
  const [planIncluded, setPlanIncluded] = useState('15');
  const [planMax, setPlanMax] = useState('500');

  const activeOrgScope = useMemo(() => {
    if (!isSuperAdmin) return organisationId;
    return orgFilter === 'all' ? undefined : orgFilter;
  }, [isSuperAdmin, organisationId, orgFilter]);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCommercialWorkspace(authCtx, activeOrgScope, isSuperAdmin);
      setWorkspace(data);
      if (data.invoices.length > 0 && !payInvoiceId) {
        const unpaid = data.invoices.find((i) => i.status !== 'paid');
        setPayInvoiceId((unpaid ?? data.invoices[0]).id);
      }
      if (data.organisations.length > 0 && !organisationId) {
        setInvOrgId(data.organisations[0].id);
        setSubOrgId(data.organisations[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load billing workspace.');
    } finally {
      setLoading(false);
    }
  }, [authCtx, activeOrgScope, isSuperAdmin, organisationId, payInvoiceId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await generateCommercialInvoice(
        authCtx,
        {
          organisationId: organisationId ?? invOrgId,
          billingPeriodStart: invPeriodStart,
          billingPeriodEnd: invPeriodEnd,
          dueDate: invDueDate,
          notes: invNotes,
        },
        actor,
        isSuperAdmin
      );
      setInvModalOpen(false);
      setInvNotes('');
      onNotify({
        tone: 'success',
        title: `Invoice ${created.invoiceNumber} Issued`,
        message: `${formatKes(created.totalAmountKes)} (${created.lockQuantityBilled} locks billed).`,
      });
      await loadWorkspace();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Invoice Creation Failed',
        message: err instanceof Error ? err.message : 'Unable to issue invoice.',
      });
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetInv = workspace?.invoices.find((i) => i.id === payInvoiceId);
    if (!targetInv) return;
    try {
      const created = await recordCommercialPayment(
        authCtx,
        {
          organisationId: targetInv.organisationId,
          invoiceId: targetInv.id,
          paymentReference: payReference,
          paymentChannel: payChannel,
          amountKes: Number(payAmount),
          notes: payNotes,
        },
        actor,
        organisationId,
        isSuperAdmin
      );
      setPayModalOpen(false);
      setPayReference('');
      setPayAmount('');
      setPayNotes('');
      onNotify({
        tone: created.paymentState === 'pending_callback' ? 'info' : 'warning',
        title:
          created.paymentState === 'pending_callback'
            ? 'Pending Callback Logged'
            : 'Recorded Payment Logged (Unverified)',
        message:
          'Outstanding invoice balance does not change until payment verification or verified callback completes.',
      });
      await loadWorkspace();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Payment Recording Failed',
        message: err instanceof Error ? err.message : 'Unable to record payment.',
      });
    }
  };

  const handleVerifyManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reconcilingPayment) return;
    try {
      const res = await reconcileManualPayment(
        authCtx,
        {
          paymentId: reconcilingPayment.id,
          bankStatementRef: stmtRef,
          notes: stmtNotes,
        },
        actor,
        organisationId,
        isSuperAdmin
      );
      setReconcilingPayment(null);
      setStmtRef('');
      setStmtNotes('');
      onNotify({
        tone: 'success',
        title: 'Payment Reconciled & Verified',
        message: `${res.invoice.invoiceNumber} status updated to ${res.invoice.status.replace('_', ' ')}.`,
      });
      await loadWorkspace();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Verification Rejected',
        message: err instanceof Error ? err.message : 'Unable to reconcile payment.',
      });
    }
  };

  const handleUpdateSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await saveCustomerSubscription(
        authCtx,
        {
          organisationId: organisationId ?? subOrgId,
          planId: subPlanId,
          status: subStatus,
          contractedLockQuantity: Number(subLockQty),
          billingCycle: subCycle,
          changeReason: subReason,
        },
        actor,
        isSuperAdmin
      );
      setSubModalOpen(false);
      setSubReason('');
      onNotify({
        tone: 'success',
        title: 'Subscription & Lock Capacity Updated',
        message: `${updated.organisationName}: ${updated.contractedLockQuantity} locks (${updated.status}).`,
      });
      await loadWorkspace();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Subscription Update Failed',
        message: err instanceof Error ? err.message : 'Unable to save subscription.',
      });
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const plan = await createSubscriptionPlan(
        authCtx,
        {
          code: planCode,
          name: planName,
          targetAudience: planAudience,
          billingCycle: 'monthly',
          baseMonthlyFeeKes: Number(planBaseFee),
          perLockFeeKes: Number(planPerLockFee),
          includedLocks: Number(planIncluded),
          maxLocks: Number(planMax),
          features: [
            `Includes ${planIncluded} locks (up to ${planMax} capacity)`,
            'Verified payment callback & reconciliation tracking',
          ],
        },
        actor.role
      );
      setPlanModalOpen(false);
      setPlanCode('');
      setPlanName('');
      setPlanAudience('');
      onNotify({ tone: 'success', title: 'Plan Created', message: `${plan.name} (${plan.code})` });
      await loadWorkspace();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Plan Creation Failed',
        message: err instanceof Error ? err.message : 'Unable to create plan.',
      });
    }
  };

  const invoiceColumns: TableColumn<CommercialInvoiceRecord>[] = [
    {
      key: 'number',
      header: 'Invoice',
      render: (inv) => (
        <div>
          <p className="font-mono font-semibold text-slate-900">{inv.invoiceNumber}</p>
          <p className="text-xs text-slate-500">
            {inv.billingPeriodStart} → {inv.billingPeriodEnd}
          </p>
        </div>
      ),
    },
    {
      key: 'org',
      header: 'Organisation',
      render: (inv) => (
        <div>
          <p className="font-medium text-slate-900">{inv.organisationName}</p>
          <p className="text-xs text-slate-500 tabular-nums">
            {inv.lockQuantityBilled} locks billed · Due {inv.dueDate}
          </p>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Total Invoiced',
      align: 'right',
      render: (inv) => (
        <span className="font-mono tabular-nums text-slate-900">
          {formatKes(inv.totalAmountKes)}
        </span>
      ),
    },
    {
      key: 'verified',
      header: 'Verified Paid',
      align: 'right',
      render: (inv) => (
        <span className="font-mono tabular-nums text-emerald-700 font-medium">
          {formatKes(inv.amountVerifiedPaidKes)}
        </span>
      ),
    },
    {
      key: 'balance',
      header: 'Outstanding Balance',
      align: 'right',
      render: (inv) => {
        const outstanding = Math.max(0, inv.totalAmountKes - inv.amountVerifiedPaidKes);
        return (
          <span
            className={`font-mono tabular-nums font-semibold ${
              outstanding > 0 ? 'text-amber-700' : 'text-slate-600'
            }`}
          >
            {formatKes(outstanding)}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (inv) => (
        <span
          className={`text-xs font-medium capitalize ${
            inv.status === 'paid'
              ? 'text-emerald-700'
              : inv.status === 'overdue'
              ? 'text-red-700'
              : 'text-amber-700'
          }`}
        >
          {inv.status.replace('_', ' ')}
        </span>
      ),
    },
  ];

  const paymentColumns: TableColumn<PaymentRecord>[] = [
    {
      key: 'ref',
      header: 'Reference',
      render: (p) => (
        <div>
          <p className="font-mono font-semibold text-slate-900">{p.paymentReference}</p>
          <p className="text-xs text-slate-500">
            {p.invoiceNumber} · {p.paymentChannel.replace(/_/g, ' ')}
          </p>
        </div>
      ),
    },
    {
      key: 'org',
      header: 'Organisation',
      render: (p) => <span className="text-xs text-slate-800">{p.organisationName}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (p) => (
        <span className="font-mono tabular-nums font-semibold text-slate-900">
          {formatKes(p.amountKes)}
        </span>
      ),
    },
    {
      key: 'state',
      header: 'Verification State',
      render: (p) => {
        const labelMap: Record<PaymentRecord['paymentState'], string> = {
          verified_successful: 'Verified Successful',
          recorded_unverified: 'Recorded (Unverified)',
          pending_callback: 'Pending Gateway Callback',
          failed_callback: 'Callback Failed',
          reversed: 'Reversed',
        };
        const cls =
          p.paymentState === 'verified_successful'
            ? 'text-emerald-700'
            : p.paymentState === 'failed_callback' || p.paymentState === 'reversed'
            ? 'text-red-700'
            : 'text-amber-700';
        return (
          <div>
            <p className={`text-xs font-semibold ${cls}`}>{labelMap[p.paymentState]}</p>
            <p className="text-[11px] text-slate-500">
              {p.gatewayTransactionId
                ? `Settlement Ref: ${p.gatewayTransactionId}`
                : p.verificationSource.replace(/_/g, ' ')}
            </p>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (p) => {
        const isMpesa =
          p.paymentChannel === 'future_mpesa_c2b' || p.paymentChannel === 'future_mpesa_stk';
        if (p.paymentState === 'verified_successful') {
          return <span className="text-xs text-slate-400">Reconciled</span>;
        }
        if (isMpesa) {
          return (
            <span className="text-xs text-slate-500">Awaiting Verified M-Pesa Callback</span>
          );
        }
        return canManageCommercial ? (
          <button
            type="button"
            onClick={() => {
              setReconcilingPayment(p);
              setStmtRef('');
              setStmtNotes('');
            }}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            Reconcile Bank Entry
          </button>
        ) : (
          <span className="text-xs text-slate-400">Unverified</span>
        );
      },
    },
  ];

  const subscriptionColumns: TableColumn<CustomerSubscriptionRecord>[] = [
    {
      key: 'org',
      header: 'Customer Organisation',
      render: (s) => (
        <div>
          <p className="font-medium text-slate-900">{s.organisationName}</p>
          <p className="text-xs text-slate-500">{s.planName}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => (
        <span
          className={`text-xs font-semibold capitalize ${
            s.status === 'active'
              ? 'text-emerald-700'
              : s.status === 'past_due' || s.status === 'suspended'
              ? 'text-red-700'
              : 'text-blue-700'
          }`}
        >
          {s.status.replace('_', ' ')}
        </span>
      ),
    },
    {
      key: 'locks',
      header: 'Contracted vs Active Locks',
      render: (s) => (
        <span className="font-mono text-xs tabular-nums text-slate-800">
          {s.activeLockQuantity} installed / {s.contractedLockQuantity} contracted
        </span>
      ),
    },
    {
      key: 'period',
      header: 'Current Billing Period',
      render: (s) => (
        <span className="font-mono text-xs tabular-nums text-slate-600">
          {s.currentPeriodStart} → {s.currentPeriodEnd}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Update',
      align: 'right',
      render: (s) =>
        canManageCommercial ? (
          <button
            type="button"
            onClick={() => {
              setSubOrgId(s.organisationId);
              setSubPlanId(s.planId);
              setSubStatus(s.status);
              setSubLockQty(String(s.contractedLockQuantity));
              setSubCycle(s.billingCycle);
              setSubModalOpen(true);
            }}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            Adjust Plan / Locks
          </button>
        ) : (
          <span className="text-xs text-slate-400">Read-Only</span>
        ),
    },
  ];

  if (loading && !workspace) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-600">
        Loading commercial subscription and billing workspace...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && <InlineNotice tone="alert" title="Billing Workspace Error" message={error} />}

      <InlineNotice
        tone="info"
        title="Recorded vs Verified Payment Separation"
        message="Manual EFT/cheque deposits are logged as Recorded (Unverified) and future M-Pesa references stay Pending Callback. Verified Paid Revenue and Outstanding Balances update only after finance reconciliation or an authenticated gateway callback."
      />

      {workspace && (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Total Invoiced"
              value={formatKes(workspace.summary.totalInvoicedKes)}
              detail={`${workspace.summary.activeSubscriptions} active/trial subscriptions`}
            />
            <MetricCard
              label="Verified Collected"
              value={formatKes(workspace.summary.verifiedCollectedKes)}
              detail="Reconciled bank / verified callback"
              tone="accent"
            />
            <MetricCard
              label="Recorded Unverified / Pending"
              value={formatKes(
                workspace.summary.recordedUnverifiedKes + workspace.summary.pendingCallbackKes
              )}
              detail={`Unverified KES ${workspace.summary.recordedUnverifiedKes.toLocaleString()} · Callback KES ${workspace.summary.pendingCallbackKes.toLocaleString()}`}
            />
            <MetricCard
              label="Verified Outstanding Balance"
              value={formatKes(workspace.summary.outstandingBalanceKes)}
              detail={`${workspace.summary.installedLocksTotal} / ${workspace.summary.contractedLocksTotal} locks installed`}
              tone={workspace.summary.outstandingBalanceKes > 0 ? 'alert' : 'default'}
            />
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'invoices', label: 'Invoices & Balances', icon: Receipt },
                  { id: 'payments', label: 'Recorded vs Verified Payments', icon: CreditCard },
                  { id: 'subscriptions', label: 'Subscriptions & Lock Qty', icon: Layers },
                  { id: 'plans', label: 'Subscription Plans', icon: ShieldCheck },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = subTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSubTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isSuperAdmin && (
                <select
                  aria-label="Filter billing by organisation"
                  value={orgFilter}
                  onChange={(e) => setOrgFilter(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
                >
                  <option value="all">All Organisations</option>
                  {workspace.organisations.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              )}

              {canManageCommercial && (
                <>
                  <button
                    type="button"
                    onClick={() => setInvModalOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Create Invoice</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayModalOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0A192F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#112442] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Record Payment</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {subTab === 'invoices' && (
            <SectionCard
              title="Invoices & Outstanding Balances"
              description="Balances subtract Verified Paid amounts only; recorded unverified deposits remain flagged until cleared."
              noPadding
            >
              <DataTable
                columns={invoiceColumns}
                rows={workspace.invoices}
                rowKey={(inv) => inv.id}
                emptyMessage="No invoices issued for the selected scope."
              />
            </SectionCard>
          )}

          {subTab === 'payments' && (
            <div className="space-y-4">
              <SectionCard
                title="Payment Records & Future M-Pesa Callback Separation"
                description="Manual transfers can be reconciled against bank statements. M-Pesa gateway channels require an authenticated server callback on /api/commercial/payments/callback/verify."
                noPadding
              >
                <DataTable
                  columns={paymentColumns}
                  rows={workspace.payments}
                  rowKey={(p) => p.id}
                  emptyMessage="No payment records logged yet."
                />
              </SectionCard>
            </div>
          )}

          {subTab === 'subscriptions' && (
            <div className="space-y-6">
              <SectionCard
                title="Customer Subscriptions & Lock Quantity Allocations"
                description="Live comparison between contracted subscription lock quotas and commissioned device counts."
                noPadding
              >
                <DataTable
                  columns={subscriptionColumns}
                  rows={workspace.subscriptions}
                  rowKey={(s) => s.id}
                />
              </SectionCard>

              <SectionCard
                title="Lock Quantity Change History"
                description="Audit history of contracted lock capacity adjustments."
                noPadding
              >
                <div className="divide-y divide-slate-100">
                  {workspace.lockQuantityHistory.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {item.organisationName} ·{' '}
                          <span className="font-mono tabular-nums">
                            {item.previousQuantity} → {item.newQuantity} contracted locks
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">{item.changeReason}</p>
                      </div>
                      <div className="text-xs text-slate-500 sm:text-right">
                        <p className="font-mono tabular-nums">{item.effectiveDate}</p>
                        <p>{item.recordedBy}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </SectionCard>
            </div>
          )}

          {subTab === 'plans' && (
            <SectionCard
              title="Commercial Subscription Plans"
              description="Transparent per-platform and per-lock pricing tiers (KES)."
              action={
                canManagePlans ? (
                  <button
                    type="button"
                    onClick={() => setPlanModalOpen(true)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0A192F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#112442] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>New Plan</span>
                  </button>
                ) : undefined
              }
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {workspace.plans.map((plan) => (
                  <div
                    key={plan.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                  >
                    <div>
                      <p className="font-mono text-xs text-slate-500">{plan.code}</p>
                      <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
                        {plan.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">{plan.targetAudience}</p>
                      <p className="mt-4 font-mono text-xl font-semibold tabular-nums text-slate-900">
                        {formatKes(plan.baseMonthlyFeeKes)}
                        <span className="text-xs font-normal text-slate-500"> / month</span>
                      </p>
                      <p className="mt-1 font-mono text-xs tabular-nums text-slate-600">
                        {plan.includedLocks} locks included · +{formatKes(plan.perLockFeeKes)} / extra lock
                      </p>
                      <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <CheckCircle2
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
                              aria-hidden="true"
                            />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}
        </>
      )}

      {/* Create Invoice Modal */}
      <Modal
        open={invModalOpen}
        onClose={() => setInvModalOpen(false)}
        title="Generate Subscription Invoice"
        subtitle="Calculates base tier plus contracted lock capacity and 16% VAT"
      >
        <form onSubmit={handleCreateInvoice} className="space-y-4">
          {!organisationId && workspace && (
            <FormField id="inv-org" label="Customer Organisation">
              <SelectInput
                id="inv-org"
                value={invOrgId}
                onChange={(e) => setInvOrgId(e.target.value)}
              >
                {workspace.organisations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormField id="inv-start" label="Period Start">
              <TextInput
                id="inv-start"
                type="date"
                value={invPeriodStart}
                onChange={(e) => setInvPeriodStart(e.target.value)}
                required
              />
            </FormField>
            <FormField id="inv-end" label="Period End">
              <TextInput
                id="inv-end"
                type="date"
                value={invPeriodEnd}
                onChange={(e) => setInvPeriodEnd(e.target.value)}
                required
              />
            </FormField>
            <FormField id="inv-due" label="Due Date">
              <TextInput
                id="inv-due"
                type="date"
                value={invDueDate}
                onChange={(e) => setInvDueDate(e.target.value)}
                required
              />
            </FormField>
          </div>
          <FormField id="inv-notes" label="Notes (Optional)">
            <TextInput
              id="inv-notes"
              value={invNotes}
              onChange={(e) => setInvNotes(e.target.value)}
              placeholder="e.g. Monthly billing cycle"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInvModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Issue Invoice
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title="Record Payment / Callback Intent"
        subtitle="Recorded payments remain unverified until bank reconciliation or verified gateway callback."
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <FormField id="pay-inv" label="Target Invoice">
            <SelectInput
              id="pay-inv"
              value={payInvoiceId}
              onChange={(e) => setPayInvoiceId(e.target.value)}
            >
              {(workspace?.invoices ?? []).map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} — {inv.organisationName} (Due{' '}
                  {formatKes(Math.max(0, inv.totalAmountKes - inv.amountVerifiedPaidKes))})
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField id="pay-channel" label="Payment Channel">
            <SelectInput
              id="pay-channel"
              value={payChannel}
              onChange={(e) => setPayChannel(e.target.value as PaymentChannel)}
            >
              <option value="bank_transfer_manual">Manual Bank Transfer (Recorded Unverified)</option>
              <option value="eft_manual">Manual EFT Deposit (Recorded Unverified)</option>
              <option value="cheque_manual">Cheque Slip (Recorded Unverified)</option>
              <option value="future_mpesa_c2b">
                Future M-Pesa Paybill Reference (Pending Callback Only)
              </option>
              <option value="future_mpesa_stk">
                Future M-Pesa STK Reference (Pending Callback Only)
              </option>
            </SelectInput>
          </FormField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField id="pay-ref" label="Payment / Slip Reference">
              <TextInput
                id="pay-ref"
                value={payReference}
                onChange={(e) => setPayReference(e.target.value)}
                placeholder="e.g. KCB-TRF-88210"
                required
              />
            </FormField>
            <FormField id="pay-amt" label="Amount (KES)">
              <TextInput
                id="pay-amt"
                type="number"
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="37430"
                required
              />
            </FormField>
          </div>
          <FormField id="pay-notes" label="Notes">
            <TextInput
              id="pay-notes"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="Deposit teller or payer details"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Log Unverified Payment
            </button>
          </div>
        </form>
      </Modal>

      {/* Reconcile Manual Payment Modal */}
      <Modal
        open={!!reconcilingPayment}
        onClose={() => setReconcilingPayment(null)}
        title="Verify Manual Settlement"
        subtitle={
          reconcilingPayment
            ? `${reconcilingPayment.paymentReference} · ${formatKes(reconcilingPayment.amountKes)}`
            : ''
        }
      >
        <form onSubmit={handleVerifyManualPayment} className="space-y-4">
          <FormField id="stmt-ref" label="Bank Statement Transaction Reference">
            <TextInput
              id="stmt-ref"
              value={stmtRef}
              onChange={(e) => setStmtRef(e.target.value)}
              placeholder="e.g. BNK-STMT-20261207-41"
              required
            />
          </FormField>
          <FormField id="stmt-notes" label="Reconciliation Notes">
            <TextInput
              id="stmt-notes"
              value={stmtNotes}
              onChange={(e) => setStmtNotes(e.target.value)}
              placeholder="Verified cleared funds on bank portal"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReconcilingPayment(null)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
            >
              Mark Verified Paid
            </button>
          </div>
        </form>
      </Modal>

      {/* Subscription / Lock Quantity Modal */}
      <Modal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        title="Adjust Subscription & Lock Allocation"
      >
        <form onSubmit={handleUpdateSubscription} className="space-y-4">
          <FormField id="sub-plan" label="Subscription Plan">
            <SelectInput
              id="sub-plan"
              value={subPlanId}
              onChange={(e) => setSubPlanId(e.target.value)}
            >
              {(workspace?.plans ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Max {p.maxLocks} locks)
                </option>
              ))}
            </SelectInput>
          </FormField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormField id="sub-status" label="Status">
              <SelectInput
                id="sub-status"
                value={subStatus}
                onChange={(e) => setSubStatus(e.target.value as SubscriptionStatus)}
              >
                <option value="active">Active</option>
                <option value="trial">Trial</option>
                <option value="past_due">Past Due</option>
                <option value="suspended">Suspended</option>
                <option value="cancelled">Cancelled</option>
              </SelectInput>
            </FormField>
            <FormField id="sub-qty" label="Contracted Locks">
              <TextInput
                id="sub-qty"
                type="number"
                min={0}
                value={subLockQty}
                onChange={(e) => setSubLockQty(e.target.value)}
                required
              />
            </FormField>
            <FormField id="sub-cycle" label="Billing Cycle">
              <SelectInput
                id="sub-cycle"
                value={subCycle}
                onChange={(e) => setSubCycle(e.target.value as BillingCycle)}
              >
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
              </SelectInput>
            </FormField>
          </div>
          <FormField id="sub-reason" label="Change Audit Reason">
            <TextInput
              id="sub-reason"
              value={subReason}
              onChange={(e) => setSubReason(e.target.value)}
              placeholder="e.g. Expanded Block C smart lock allocation"
              required
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSubModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Save Subscription
            </button>
          </div>
        </form>
      </Modal>

      {/* New Plan Modal */}
      <Modal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title="Create Subscription Plan"
      >
        <form onSubmit={handleCreatePlan} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField id="plan-code" label="Plan Code">
              <TextInput
                id="plan-code"
                value={planCode}
                onChange={(e) => setPlanCode(e.target.value)}
                placeholder="MVD-PORTFOLIO"
                required
              />
            </FormField>
            <FormField id="plan-name" label="Plan Name">
              <TextInput
                id="plan-name"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                placeholder="Portfolio Plus"
                required
              />
            </FormField>
          </div>
          <FormField id="plan-aud" label="Target Audience">
            <TextInput
              id="plan-aud"
              value={planAudience}
              onChange={(e) => setPlanAudience(e.target.value)}
              placeholder="Multi-site institutional landlords"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <FormField id="plan-base" label="Base KES">
              <TextInput
                id="plan-base"
                type="number"
                value={planBaseFee}
                onChange={(e) => setPlanBaseFee(e.target.value)}
                required
              />
            </FormField>
            <FormField id="plan-lock" label="Per Lock KES">
              <TextInput
                id="plan-lock"
                type="number"
                value={planPerLockFee}
                onChange={(e) => setPlanPerLockFee(e.target.value)}
                required
              />
            </FormField>
            <FormField id="plan-inc" label="Included Locks">
              <TextInput
                id="plan-inc"
                type="number"
                value={planIncluded}
                onChange={(e) => setPlanIncluded(e.target.value)}
                required
              />
            </FormField>
            <FormField id="plan-max" label="Max Locks">
              <TextInput
                id="plan-max"
                type="number"
                value={planMax}
                onChange={(e) => setPlanMax(e.target.value)}
                required
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPlanModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Create Plan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
