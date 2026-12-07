import {
  DEMO_COMMERCIAL_INVOICES,
  DEMO_CUSTOMER_SUBSCRIPTIONS,
  DEMO_IN_APP_NOTIFICATIONS,
  DEMO_LOCK_QUANTITY_RECORDS,
  DEMO_NOTIFICATION_PREFERENCES,
  DEMO_ORGANISATIONS,
  DEMO_PAYMENT_RECORDS,
  DEMO_SUBSCRIPTION_PLANS,
} from '../data/demoData';
import type {
  AppRole,
  BillingCycle,
  CommercialInvoiceRecord,
  CommercialSummaryMetrics,
  CommercialWorkspaceData,
  CustomerSubscriptionRecord,
  InAppNotificationItem,
  LockQuantityRecord,
  MaintenanceReportRow,
  NotificationCategory,
  NotificationPreferenceRecord,
  OccupancyReportRow,
  OperationalReportFilter,
  OperationalReportsBundle,
  PaymentChannel,
  PaymentRecord,
  PortalSlug,
  RevenueReportRow,
  SubscriptionPlanRecord,
  SubscriptionStatus,
} from '../types/portal';
import { demoAccessSecurityStore } from './accessSecurityService';
import { demoDeviceStore } from './deviceService';
import type { ServiceAuthContext } from './propertyService';
import { demoPropertyStore } from './propertyService';
import { demoTenantStore } from './tenantService';

function nowReadable(): string {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface CreateSubscriptionPlanInput {
  code: string;
  name: string;
  targetAudience: string;
  billingCycle: BillingCycle;
  baseMonthlyFeeKes: number;
  perLockFeeKes: number;
  includedLocks: number;
  maxLocks: number;
  features: string[];
}

export interface UpsertCustomerSubscriptionInput {
  organisationId: string;
  planId: string;
  status: SubscriptionStatus;
  contractedLockQuantity: number;
  billingCycle: BillingCycle;
  changeReason: string;
  notes?: string;
}

export interface CreateInvoiceInput {
  organisationId: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  dueDate: string;
  notes?: string;
}

export interface RecordPaymentInput {
  organisationId: string;
  invoiceId: string;
  paymentReference: string;
  paymentChannel: PaymentChannel;
  amountKes: number;
  notes?: string;
}

export interface VerifyManualPaymentInput {
  paymentId: string;
  bankStatementRef: string;
  notes?: string;
}

export interface CreateNotificationInput {
  organisationId: string | null;
  recipientEmail?: string | null;
  portalScope: PortalSlug | 'all';
  category: NotificationCategory;
  severity: 'info' | 'warning' | 'alert';
  title: string;
  message: string;
  actionTab?: string;
}

class DemoCommercialStore {
  private plans: SubscriptionPlanRecord[] = DEMO_SUBSCRIPTION_PLANS.map((p) => ({
    ...p,
    features: [...p.features],
  }));

  private subscriptions: CustomerSubscriptionRecord[] = DEMO_CUSTOMER_SUBSCRIPTIONS.map((s) => ({
    ...s,
  }));

  private lockHistory: LockQuantityRecord[] = DEMO_LOCK_QUANTITY_RECORDS.map((l) => ({ ...l }));

  private invoices: CommercialInvoiceRecord[] = DEMO_COMMERCIAL_INVOICES.map((i) => ({
    ...i,
    lineItems: i.lineItems.map((li) => ({ ...li })),
  }));

  private payments: PaymentRecord[] = DEMO_PAYMENT_RECORDS.map((p) => ({ ...p }));

  private notifications: InAppNotificationItem[] = DEMO_IN_APP_NOTIFICATIONS.map((n) => ({ ...n }));

  private preferences: NotificationPreferenceRecord[] = DEMO_NOTIFICATION_PREFERENCES.map((p) => ({
    ...p,
    categories: { ...p.categories },
  }));

  private syncActiveLocksOnSubscriptions(): void {
    const allDevices = demoDeviceStore.getWorkspace(undefined, true).devices;
    this.subscriptions = this.subscriptions.map((sub) => {
      const installed = allDevices.filter(
        (d) => d.organisationId === sub.organisationId && d.maintenanceStatus !== 'retired'
      ).length;
      return { ...sub, activeLockQuantity: installed };
    });
  }

  private computeSummary(
    subs: CustomerSubscriptionRecord[],
    invs: CommercialInvoiceRecord[],
    pays: PaymentRecord[]
  ): CommercialSummaryMetrics {
    const activeInvs = invs.filter((i) => i.status !== 'void');
    const totalInvoicedKes = activeInvs.reduce((acc, i) => acc + i.totalAmountKes, 0);
    // Verified paid comes ONLY from verified payments / invoice.amountVerifiedPaidKes
    const verifiedCollectedKes = activeInvs.reduce((acc, i) => acc + i.amountVerifiedPaidKes, 0);
    const recordedUnverifiedKes = pays
      .filter((p) => p.paymentState === 'recorded_unverified')
      .reduce((acc, p) => acc + p.amountKes, 0);
    const pendingCallbackKes = pays
      .filter((p) => p.paymentState === 'pending_callback')
      .reduce((acc, p) => acc + p.amountKes, 0);
    const outstandingBalanceKes = Math.max(0, totalInvoicedKes - verifiedCollectedKes);

    return {
      totalInvoicedKes,
      verifiedCollectedKes,
      recordedUnverifiedKes,
      pendingCallbackKes,
      outstandingBalanceKes,
      activeSubscriptions: subs.filter((s) => s.status === 'active' || s.status === 'trial').length,
      contractedLocksTotal: subs.reduce((acc, s) => acc + s.contractedLockQuantity, 0),
      installedLocksTotal: subs.reduce((acc, s) => acc + s.activeLockQuantity, 0),
    };
  }

  getCommercialWorkspace(organisationId?: string, isSuperAdmin = false): CommercialWorkspaceData {
    this.syncActiveLocksOnSubscriptions();
    const orgs = demoPropertyStore.getAllOrganisations();
    const scopeMatch = (orgId: string) =>
      (isSuperAdmin && !organisationId) || orgId === organisationId;

    const subscriptions = this.subscriptions
      .filter((s) => scopeMatch(s.organisationId))
      .map((s) => ({ ...s }));
    const lockQuantityHistory = this.lockHistory
      .filter((l) => scopeMatch(l.organisationId))
      .map((l) => ({ ...l }));
    const invoices = this.invoices
      .filter((i) => scopeMatch(i.organisationId))
      .map((i) => ({ ...i, lineItems: [...i.lineItems] }));
    const payments = this.payments
      .filter((p) => scopeMatch(p.organisationId))
      .map((p) => ({ ...p }));

    return {
      plans: this.plans.map((p) => ({ ...p, features: [...p.features] })),
      subscriptions,
      lockQuantityHistory,
      invoices,
      payments,
      summary: this.computeSummary(subscriptions, invoices, payments),
      organisations:
        isSuperAdmin && !organisationId
          ? orgs
          : orgs.filter((o) => !organisationId || o.id === organisationId),
    };
  }

  createPlan(input: CreateSubscriptionPlanInput, actorRole: AppRole): SubscriptionPlanRecord {
    if (actorRole !== 'super_admin') {
      throw new Error('Only Mavada Super Admin can create commercial subscription plans.');
    }
    const code = input.code.trim().toUpperCase();
    if (!code || input.name.trim().length < 3) {
      throw new Error('Plan code and descriptive name are required.');
    }
    if (this.plans.some((p) => p.code.toUpperCase() === code)) {
      throw new Error(`Subscription plan code "${code}" already exists.`);
    }
    const plan: SubscriptionPlanRecord = {
      id: makeId('plan'),
      code,
      name: input.name.trim(),
      targetAudience: input.targetAudience.trim() || 'Property portfolio operators',
      billingCycle: input.billingCycle,
      baseMonthlyFeeKes: Math.max(0, Number(input.baseMonthlyFeeKes)),
      perLockFeeKes: Math.max(0, Number(input.perLockFeeKes)),
      includedLocks: Math.max(0, Number(input.includedLocks)),
      maxLocks: Math.max(1, Number(input.maxLocks)),
      features: input.features.filter((f) => f.trim().length > 0),
      isActive: true,
    };
    this.plans.unshift(plan);
    return plan;
  }

  upsertSubscription(
    input: UpsertCustomerSubscriptionInput,
    actor: { email: string; role: AppRole },
    isSuperAdmin = false
  ): CustomerSubscriptionRecord {
    if (!isSuperAdmin && actor.role !== 'org_owner') {
      throw new Error('Insufficient permissions to modify subscription allocation.');
    }
    const plan = this.plans.find((p) => p.id === input.planId);
    if (!plan) throw new Error('Selected subscription plan not found.');
    const org = demoPropertyStore
      .getAllOrganisations()
      .find((o) => o.id === input.organisationId);
    if (!org) throw new Error('Organisation not found.');
    if (input.contractedLockQuantity < 0 || input.contractedLockQuantity > plan.maxLocks) {
      throw new Error(`Lock quantity must be between 0 and plan limit (${plan.maxLocks}).`);
    }

    const existingIdx = this.subscriptions.findIndex((s) => s.organisationId === org.id);
    const activeLocks = demoDeviceStore
      .getDevicesForOrg(org.id)
      .filter((d) => d.maintenanceStatus !== 'retired').length;
    const prevQty = existingIdx >= 0 ? this.subscriptions[existingIdx].contractedLockQuantity : 0;

    const updated: CustomerSubscriptionRecord = {
      id: existingIdx >= 0 ? this.subscriptions[existingIdx].id : makeId('sub'),
      organisationId: org.id,
      organisationName: org.name,
      planId: plan.id,
      planName: plan.name,
      status: input.status,
      contractedLockQuantity: input.contractedLockQuantity,
      activeLockQuantity: activeLocks,
      customRateKes: existingIdx >= 0 ? this.subscriptions[existingIdx].customRateKes : null,
      billingCycle: input.billingCycle,
      currentPeriodStart: '2026-12-01',
      currentPeriodEnd: '2026-12-31',
      nextBillingDate: '2027-01-01',
      notes: input.notes?.trim() || undefined,
    };

    if (existingIdx >= 0) {
      this.subscriptions[existingIdx] = updated;
    } else {
      this.subscriptions.unshift(updated);
    }

    if (prevQty !== input.contractedLockQuantity || existingIdx === -1) {
      this.lockHistory.unshift({
        id: makeId('lqr'),
        organisationId: org.id,
        organisationName: org.name,
        subscriptionId: updated.id,
        previousQuantity: prevQty,
        newQuantity: input.contractedLockQuantity,
        activeInstalledLocks: activeLocks,
        changeReason: input.changeReason.trim() || 'Contracted lock capacity updated',
        recordedBy: actor.email,
        effectiveDate: new Date().toISOString().slice(0, 10),
        createdAt: nowReadable(),
      });
    }

    demoAccessSecurityStore.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: org.id,
      action: 'subscription.updated',
      targetType: 'customer_subscription',
      targetId: updated.id,
      metadata: {
        planName: plan.name,
        status: updated.status,
        contractedLocks: updated.contractedLockQuantity,
      },
    });

    return updated;
  }

  createInvoice(
    input: CreateInvoiceInput,
    actor: { email: string; role: AppRole },
    isSuperAdmin = false
  ): CommercialInvoiceRecord {
    if (!isSuperAdmin && !['org_owner', 'accountant'].includes(actor.role)) {
      throw new Error('Only Super Admin, Organisation Owner, or Accountant can generate invoices.');
    }
    const sub = this.subscriptions.find((s) => s.organisationId === input.organisationId);
    if (!sub) throw new Error('Customer subscription not found for this organisation.');
    const plan = this.plans.find((p) => p.id === sub.planId);
    if (!plan) throw new Error('Subscription plan configuration missing.');

    const extraLocks = Math.max(0, sub.contractedLockQuantity - plan.includedLocks);
    const baseFee = sub.status === 'trial' ? 0 : plan.baseMonthlyFeeKes;
    const overageFee = sub.status === 'trial' ? 0 : extraLocks * plan.perLockFeeKes;
    const subtotalKes = baseFee + overageFee;
    const taxKes = Math.round(subtotalKes * 0.16);
    const totalAmountKes = subtotalKes + taxKes;

    const lineItems = [
      {
        description: `${plan.name} — Base Platform (${plan.includedLocks} Locks Included)`,
        quantity: 1,
        unitPriceKes: baseFee,
        totalKes: baseFee,
      },
      ...(extraLocks > 0
        ? [
            {
              description: `Additional Lock Capacity (${extraLocks} Locks @ KES ${plan.perLockFeeKes})`,
              quantity: extraLocks,
              unitPriceKes: plan.perLockFeeKes,
              totalKes: overageFee,
            },
          ]
        : []),
    ];

    const invoice: CommercialInvoiceRecord = {
      id: makeId('inv'),
      invoiceNumber: `INV-2026-${String(Math.floor(100 + Math.random() * 899))}`,
      organisationId: sub.organisationId,
      organisationName: sub.organisationName,
      subscriptionId: sub.id,
      billingPeriodStart: input.billingPeriodStart,
      billingPeriodEnd: input.billingPeriodEnd,
      dueDate: input.dueDate,
      lockQuantityBilled: sub.contractedLockQuantity,
      subtotalKes,
      taxKes,
      totalAmountKes,
      amountVerifiedPaidKes: 0,
      status: totalAmountKes === 0 ? 'paid' : 'issued',
      lineItems,
      notes: input.notes?.trim() || undefined,
      issuedBy: actor.email,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    this.invoices.unshift(invoice);

    this.createNotification({
      organisationId: invoice.organisationId,
      portalScope: 'management',
      category: 'billing',
      severity: 'info',
      title: `Invoice ${invoice.invoiceNumber} Issued`,
      message: `Amount KES ${invoice.totalAmountKes.toLocaleString()} due ${invoice.dueDate}.`,
      actionTab: 'billing',
    });

    return invoice;
  }

  recordPayment(
    input: RecordPaymentInput,
    actor: { email: string; role: AppRole },
    scopedOrgId?: string,
    isSuperAdmin = false
  ): PaymentRecord {
    if (!isSuperAdmin && !['org_owner', 'accountant'].includes(actor.role)) {
      throw new Error('Insufficient permissions to record payments.');
    }
    const inv = this.invoices.find((i) => i.id === input.invoiceId);
    if (!inv) throw new Error('Target invoice not found.');
    if (!isSuperAdmin && scopedOrgId && inv.organisationId !== scopedOrgId) {
      throw new Error('Organisation isolation violation: invoice belongs to another organisation.');
    }
    if (input.amountKes <= 0) {
      throw new Error('Payment amount must be greater than KES 0.');
    }

    const isMpesaChannel =
      input.paymentChannel === 'future_mpesa_c2b' || input.paymentChannel === 'future_mpesa_stk';

    // CRITICAL: Recording a payment or initiating an M-Pesa intent NEVER sets it to verified_successful!
    const payment: PaymentRecord = {
      id: makeId('pay'),
      organisationId: inv.organisationId,
      organisationName: inv.organisationName,
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      paymentReference: input.paymentReference.trim(),
      paymentChannel: input.paymentChannel,
      amountKes: Number(input.amountKes),
      paymentState: isMpesaChannel ? 'pending_callback' : 'recorded_unverified',
      recordedBy: actor.email,
      recordedAt: nowReadable(),
      verificationSource: isMpesaChannel ? 'future_mpesa_callback_pending' : 'none',
      gatewayTransactionId: null,
      callbackVerifiedAt: null,
      notes:
        input.notes?.trim() ||
        (isMpesaChannel
          ? 'Future M-Pesa intent logged; requires verified Daraja callback before settlement.'
          : 'Manually recorded payment; awaiting finance bank statement reconciliation.'),
    };

    this.payments.unshift(payment);

    demoAccessSecurityStore.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: inv.organisationId,
      action: isMpesaChannel ? 'payment.pending_callback_logged' : 'payment.recorded_unverified',
      targetType: 'payment_record',
      targetId: payment.id,
      metadata: {
        invoiceNumber: inv.invoiceNumber,
        amountKes: payment.amountKes,
        verified: false,
      },
    });

    return payment;
  }

  verifyManualPayment(
    input: VerifyManualPaymentInput,
    actor: { email: string; role: AppRole },
    scopedOrgId?: string,
    isSuperAdmin = false
  ): { payment: PaymentRecord; invoice: CommercialInvoiceRecord } {
    if (!isSuperAdmin && actor.role !== 'accountant' && actor.role !== 'org_owner') {
      throw new Error('Only Super Admin, Accountant, or Organisation Owner can reconcile payments.');
    }
    const payIdx = this.payments.findIndex((p) => p.id === input.paymentId);
    if (payIdx === -1) throw new Error('Payment record not found.');
    const existing = this.payments[payIdx];

    if (!isSuperAdmin && scopedOrgId && existing.organisationId !== scopedOrgId) {
      throw new Error('Organisation isolation violation: access denied.');
    }

    if (
      existing.paymentChannel === 'future_mpesa_c2b' ||
      existing.paymentChannel === 'future_mpesa_stk'
    ) {
      throw new Error(
        'Future M-Pesa records cannot be manually forced to verified in UI. They require a verified payment gateway callback.'
      );
    }

    if (existing.paymentState === 'verified_successful') {
      throw new Error('This payment is already verified.');
    }
    if (input.bankStatementRef.trim().length < 4) {
      throw new Error('Bank statement or settlement reference (4+ chars) is required.');
    }

    const updatedPayment: PaymentRecord = {
      ...existing,
      paymentState: 'verified_successful',
      verificationSource: 'manual_finance_reconciliation',
      gatewayTransactionId: input.bankStatementRef.trim(),
      callbackVerifiedAt: nowReadable(),
      notes: input.notes?.trim() || existing.notes,
    };
    this.payments[payIdx] = updatedPayment;

    const updatedInvoice = this.recalculateInvoicePaid(existing.invoiceId);

    demoAccessSecurityStore.appendAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      organisationId: existing.organisationId,
      action: 'payment.verified_manual_reconciliation',
      targetType: 'payment_record',
      targetId: existing.id,
      metadata: {
        invoiceNumber: existing.invoiceNumber,
        statementRef: updatedPayment.gatewayTransactionId,
        amountKes: existing.amountKes,
      },
    });

    return { payment: updatedPayment, invoice: updatedInvoice };
  }

  private recalculateInvoicePaid(invoiceId: string): CommercialInvoiceRecord {
    const idx = this.invoices.findIndex((i) => i.id === invoiceId);
    if (idx === -1) throw new Error('Linked invoice not found.');
    const inv = this.invoices[idx];

    const verifiedSum = this.payments
      .filter((p) => p.invoiceId === invoiceId && p.paymentState === 'verified_successful')
      .reduce((acc, p) => acc + p.amountKes, 0);

    const cappedVerified = Math.min(inv.totalAmountKes, verifiedSum);
    let nextStatus = inv.status;
    if (inv.status !== 'void') {
      if (cappedVerified >= inv.totalAmountKes) {
        nextStatus = 'paid';
      } else if (cappedVerified > 0) {
        nextStatus = 'partially_paid';
      }
    }

    const updatedInv: CommercialInvoiceRecord = {
      ...inv,
      amountVerifiedPaidKes: cappedVerified,
      status: nextStatus,
    };
    this.invoices[idx] = updatedInv;
    return updatedInv;
  }

  // ============================================================================
  // OPERATIONAL & COMMERCIAL REPORTING (WITH DATE RANGE & SEARCH FILTERS)
  // ============================================================================

  generateReports(
    filter: OperationalReportFilter,
    isSuperAdmin = false
  ): OperationalReportsBundle {
    const orgId = isSuperAdmin ? filter.organisationId : filter.organisationId;
    const allOrgs = demoPropertyStore.getAllOrganisations();
    const scopedOrgs =
      isSuperAdmin && !orgId ? allOrgs : allOrgs.filter((o) => !orgId || o.id === orgId);

    const inDateRange = (dateText: string): boolean => {
      const isoPart = dateText.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(isoPart)) return true;
      if (filter.startDate && isoPart < filter.startDate) return false;
      if (filter.endDate && isoPart > filter.endDate) return false;
      return true;
    };

    const q = (filter.search ?? '').trim().toLowerCase();

    // 1. Revenue Report
    this.syncActiveLocksOnSubscriptions();
    const revenueRows: RevenueReportRow[] = scopedOrgs.map((org) => {
      const sub = this.subscriptions.find((s) => s.organisationId === org.id);
      const orgInvoices = this.invoices.filter(
        (i) => i.organisationId === org.id && i.status !== 'void' && inDateRange(i.createdAt)
      );
      const orgPays = this.payments.filter(
        (p) => p.organisationId === org.id && inDateRange(p.recordedAt)
      );
      const totalInvoicedKes = orgInvoices.reduce((a, i) => a + i.totalAmountKes, 0);
      const verifiedRevenueKes = orgInvoices.reduce((a, i) => a + i.amountVerifiedPaidKes, 0);
      const recordedUnverifiedKes = orgPays
        .filter((p) => p.paymentState === 'recorded_unverified' || p.paymentState === 'pending_callback')
        .reduce((a, p) => a + p.amountKes, 0);

      return {
        organisationId: org.id,
        organisationName: org.name,
        planName: sub?.planName ?? org.planTier,
        subscriptionStatus: sub?.status ?? 'active',
        invoiceCount: orgInvoices.length,
        totalInvoicedKes,
        verifiedRevenueKes,
        recordedUnverifiedKes,
        outstandingBalanceKes: Math.max(0, totalInvoicedKes - verifiedRevenueKes),
      };
    });

    // 2. Device Report
    const deviceWs = demoDeviceStore.getWorkspace(orgId, isSuperAdmin);
    const deviceRows = deviceWs.devices.filter(
      (d) =>
        !q ||
        d.id.toLowerCase().includes(q) ||
        d.serialNumber.toLowerCase().includes(q) ||
        d.accessPointName.toLowerCase().includes(q) ||
        d.estateName.toLowerCase().includes(q)
    );

    // 3. Property Occupancy Report
    const occupancyRows: OccupancyReportRow[] = [];
    for (const org of scopedOrgs) {
      const pws = demoPropertyStore.getWorkspace(org.id);
      for (const est of pws.estates) {
        const estUnits = pws.units.filter((u) => u.estateId === est.id);
        const occupied = estUnits.filter((u) => u.occupancyStatus === 'occupied').length;
        const vacant = estUnits.filter((u) => u.occupancyStatus === 'vacant').length;
        const reserved = estUnits.filter((u) => u.occupancyStatus === 'reserved').length;
        const maintenance = estUnits.filter((u) => u.occupancyStatus === 'maintenance').length;
        const total = estUnits.length;
        occupancyRows.push({
          organisationId: org.id,
          organisationName: org.name,
          estateId: est.id,
          estateName: est.name,
          buildingCount: pws.buildings.filter((b) => b.estateId === est.id).length,
          totalUnits: total,
          occupiedUnits: occupied,
          vacantUnits: vacant,
          reservedUnits: reserved,
          maintenanceUnits: maintenance,
          occupancyRatePct: total > 0 ? Math.round((occupied / total) * 100) : 0,
        });
      }
    }

    // 4. Access History & Security Incidents
    const secWs = demoAccessSecurityStore.getWorkspace(orgId, isSuperAdmin);
    const accessRows = secWs.accessEvents.filter(
      (e) =>
        inDateRange(e.occurredAt) &&
        (!q ||
          e.actorName.toLowerCase().includes(q) ||
          e.deviceId.toLowerCase().includes(q) ||
          e.accessPointName.toLowerCase().includes(q))
    );

    const incidentRows = secWs.incidents.filter(
      (inc) =>
        inDateRange(inc.createdAt) &&
        (!q ||
          inc.title.toLowerCase().includes(q) ||
          inc.deviceId.toLowerCase().includes(q) ||
          inc.summary.toLowerCase().includes(q))
    );

    // 5. Visitor Report
    const visitorInvitations = secWs.visitorInvitations.filter(
      (v) =>
        inDateRange(v.validFrom) &&
        (!q || v.visitorName.toLowerCase().includes(q) || v.accessPointLabel.toLowerCase().includes(q))
    );

    const visitorEvents = scopedOrgs.flatMap(
      (o) => demoTenantStore.getOrganisationVisitorsAndEvents(o.id).events
    ).filter((ve) => inDateRange(ve.occurredAt));

    // 6. Maintenance Report (Resident maintenance requests + Faulty/Maintenance-Required devices)
    const maintenanceRows: MaintenanceReportRow[] = [];
    for (const org of scopedOrgs) {
      const tReqs = demoTenantStore
        .getOrganisationRequests(org.id)
        .filter((r) => r.requestType === 'maintenance');
      for (const req of tReqs) {
        if (!inDateRange(req.createdAt)) continue;
        maintenanceRows.push({
          id: req.id,
          sourceType: 'resident_request',
          organisationId: org.id,
          organisationName: org.name,
          locationLabel: req.unitId,
          subject: req.subject,
          priority: req.priority,
          status: req.status,
          reportedAt: req.createdAt,
        });
      }
    }
    for (const dev of deviceRows) {
      if (dev.maintenanceStatus && dev.maintenanceStatus !== 'operational') {
        const org = allOrgs.find((o) => o.id === dev.organisationId);
        maintenanceRows.push({
          id: `MAINT-${dev.id}`,
          sourceType: 'device_health',
          organisationId: dev.organisationId,
          organisationName: org?.name ?? dev.organisationId,
          locationLabel: dev.accessPointName,
          subject: `${dev.id} · ${dev.maintenanceStatus.replace(/_/g, ' ')} (${dev.connectivity})`,
          priority: dev.maintenanceStatus === 'faulty' ? 'urgent' : 'normal',
          status: dev.maintenanceStatus,
          reportedAt: dev.lastCommunication.slice(0, 19),
        });
      }
    }

    return {
      revenueRows: revenueRows.filter(
        (r) => !q || r.organisationName.toLowerCase().includes(q) || r.planName.toLowerCase().includes(q)
      ),
      deviceRows,
      occupancyRows: occupancyRows.filter(
        (o) => !q || o.estateName.toLowerCase().includes(q) || o.organisationName.toLowerCase().includes(q)
      ),
      accessRows,
      visitorInvitations,
      visitorEvents,
      incidentRows,
      maintenanceRows: maintenanceRows.filter(
        (m) =>
          !q ||
          m.subject.toLowerCase().includes(q) ||
          m.locationLabel.toLowerCase().includes(q)
      ),
      auditLogs: secWs.auditLogs,
      organisations: scopedOrgs,
    };
  }

  // ============================================================================
  // IN-APP NOTIFICATIONS & NOTIFICATION PREFERENCES
  // ============================================================================

  getNotifications(
    portalScope: PortalSlug,
    organisationId?: string,
    userEmail?: string
  ): InAppNotificationItem[] {
    return this.notifications
      .filter((n) => {
        if (n.portalScope !== 'all' && n.portalScope !== portalScope) return false;
        if (portalScope !== 'admin' && organisationId && n.organisationId && n.organisationId !== organisationId) {
          return false;
        }
        if (n.recipientEmail && userEmail && n.recipientEmail.toLowerCase() !== userEmail.toLowerCase()) {
          return false;
        }
        return true;
      })
      .map((n) => ({ ...n }));
  }

  createNotification(input: CreateNotificationInput): InAppNotificationItem {
    const item: InAppNotificationItem = {
      id: makeId('ntf'),
      organisationId: input.organisationId,
      recipientEmail: input.recipientEmail ?? null,
      portalScope: input.portalScope,
      category: input.category,
      severity: input.severity,
      title: input.title.trim(),
      message: input.message.trim(),
      actionTab: input.actionTab,
      isRead: false,
      readAt: null,
      createdAt: nowReadable(),
    };
    this.notifications.unshift(item);
    return item;
  }

  markNotificationRead(notificationId: string): InAppNotificationItem {
    const idx = this.notifications.findIndex((n) => n.id === notificationId);
    if (idx === -1) throw new Error('Notification not found.');
    const updated: InAppNotificationItem = {
      ...this.notifications[idx],
      isRead: true,
      readAt: nowReadable(),
    };
    this.notifications[idx] = updated;
    return updated;
  }

  markAllNotificationsRead(portalScope: PortalSlug, organisationId?: string): void {
    const ts = nowReadable();
    this.notifications = this.notifications.map((n) => {
      const scopeMatch = n.portalScope === 'all' || n.portalScope === portalScope;
      const orgMatch = portalScope === 'admin' || !organisationId || n.organisationId === organisationId;
      if (scopeMatch && orgMatch && !n.isRead) {
        return { ...n, isRead: true, readAt: ts };
      }
      return n;
    });
  }

  getNotificationPreference(
    portalScope: PortalSlug,
    userEmail: string,
    organisationId?: string
  ): NotificationPreferenceRecord {
    const existing = this.preferences.find(
      (p) => p.portalScope === portalScope && p.userEmail.toLowerCase() === userEmail.toLowerCase()
    );
    if (existing) {
      return { ...existing, categories: { ...existing.categories } };
    }
    const created: NotificationPreferenceRecord = {
      userEmail,
      organisationId: organisationId ?? null,
      portalScope,
      inAppEnabled: true,
      emailDigestEnabled: true,
      smsAlertsFutureEnabled: false,
      categories: {
        billing: portalScope !== 'tenant',
        device: true,
        security: true,
        access: true,
        visitor: true,
        maintenance: true,
        system: true,
      },
      quietHoursStart: '22:00',
      quietHoursEnd: '06:00',
      updatedAt: nowReadable(),
    };
    this.preferences.push(created);
    return { ...created, categories: { ...created.categories } };
  }

  updateNotificationPreference(
    next: NotificationPreferenceRecord
  ): NotificationPreferenceRecord {
    const idx = this.preferences.findIndex(
      (p) =>
        p.portalScope === next.portalScope &&
        p.userEmail.toLowerCase() === next.userEmail.toLowerCase()
    );
    const updated: NotificationPreferenceRecord = {
      ...next,
      categories: { ...next.categories },
      updatedAt: nowReadable(),
    };
    if (idx >= 0) {
      this.preferences[idx] = updated;
    } else {
      this.preferences.push(updated);
    }
    return { ...updated, categories: { ...updated.categories } };
  }
}

export const demoCommercialStore = new DemoCommercialStore();

async function commercialApiRequest<T>(
  path: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const resp = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers ?? {}),
    },
  });
  const payload = (await resp.json().catch(() => ({}))) as { error?: string } & T;
  if (!resp.ok) {
    throw new Error(payload.error || `Request failed with status ${resp.status}.`);
  }
  return payload;
}

export async function fetchCommercialWorkspace(
  auth: ServiceAuthContext,
  organisationId?: string,
  isSuperAdmin = false
): Promise<CommercialWorkspaceData> {
  if (auth.supabaseEnabled && auth.accessToken) {
    const q = organisationId ? `?organisationId=${encodeURIComponent(organisationId)}` : '';
    return commercialApiRequest<CommercialWorkspaceData>(
      `/api/commercial/workspace${q}`,
      auth.accessToken
    );
  }
  return demoCommercialStore.getCommercialWorkspace(organisationId, isSuperAdmin);
}

export async function createSubscriptionPlan(
  auth: ServiceAuthContext,
  input: CreateSubscriptionPlanInput,
  actorRole: AppRole
): Promise<SubscriptionPlanRecord> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return commercialApiRequest<SubscriptionPlanRecord>('/api/commercial/plans', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }
  return demoCommercialStore.createPlan(input, actorRole);
}

export async function saveCustomerSubscription(
  auth: ServiceAuthContext,
  input: UpsertCustomerSubscriptionInput,
  actor: { email: string; role: AppRole },
  isSuperAdmin = false
): Promise<CustomerSubscriptionRecord> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return commercialApiRequest<CustomerSubscriptionRecord>(
      '/api/commercial/subscriptions',
      auth.accessToken,
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
  }
  return demoCommercialStore.upsertSubscription(input, actor, isSuperAdmin);
}

export async function generateCommercialInvoice(
  auth: ServiceAuthContext,
  input: CreateInvoiceInput,
  actor: { email: string; role: AppRole },
  isSuperAdmin = false
): Promise<CommercialInvoiceRecord> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return commercialApiRequest<CommercialInvoiceRecord>(
      '/api/commercial/invoices',
      auth.accessToken,
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
  }
  return demoCommercialStore.createInvoice(input, actor, isSuperAdmin);
}

export async function recordCommercialPayment(
  auth: ServiceAuthContext,
  input: RecordPaymentInput,
  actor: { email: string; role: AppRole },
  scopedOrgId?: string,
  isSuperAdmin = false
): Promise<PaymentRecord> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return commercialApiRequest<PaymentRecord>('/api/commercial/payments', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }
  return demoCommercialStore.recordPayment(input, actor, scopedOrgId, isSuperAdmin);
}

export async function reconcileManualPayment(
  auth: ServiceAuthContext,
  input: VerifyManualPaymentInput,
  actor: { email: string; role: AppRole },
  scopedOrgId?: string,
  isSuperAdmin = false
): Promise<{ payment: PaymentRecord; invoice: CommercialInvoiceRecord }> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return commercialApiRequest<{ payment: PaymentRecord; invoice: CommercialInvoiceRecord }>(
      `/api/commercial/payments/${encodeURIComponent(input.paymentId)}/verify-manual`,
      auth.accessToken,
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
  }
  return demoCommercialStore.verifyManualPayment(input, actor, scopedOrgId, isSuperAdmin);
}

export async function fetchOperationalReports(
  auth: ServiceAuthContext,
  filter: OperationalReportFilter,
  isSuperAdmin = false
): Promise<OperationalReportsBundle> {
  if (auth.supabaseEnabled && auth.accessToken) {
    const params = new URLSearchParams({
      startDate: filter.startDate,
      endDate: filter.endDate,
    });
    if (filter.organisationId) params.set('organisationId', filter.organisationId);
    if (filter.search) params.set('search', filter.search);
    return commercialApiRequest<OperationalReportsBundle>(
      `/api/commercial/reports?${params.toString()}`,
      auth.accessToken
    );
  }
  return demoCommercialStore.generateReports(filter, isSuperAdmin);
}

export async function fetchInAppNotifications(
  auth: ServiceAuthContext,
  portalScope: PortalSlug,
  organisationId?: string,
  userEmail?: string
): Promise<InAppNotificationItem[]> {
  if (auth.supabaseEnabled && auth.accessToken) {
    const q = new URLSearchParams({ portalScope });
    if (organisationId) q.set('organisationId', organisationId);
    return commercialApiRequest<InAppNotificationItem[]>(
      `/api/commercial/notifications?${q.toString()}`,
      auth.accessToken
    );
  }
  return demoCommercialStore.getNotifications(portalScope, organisationId, userEmail);
}

export async function markInAppNotificationRead(
  auth: ServiceAuthContext,
  notificationId: string
): Promise<InAppNotificationItem> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return commercialApiRequest<InAppNotificationItem>(
      `/api/commercial/notifications/${encodeURIComponent(notificationId)}/read`,
      auth.accessToken,
      { method: 'PATCH' }
    );
  }
  return demoCommercialStore.markNotificationRead(notificationId);
}

export async function markAllInAppNotificationsRead(
  auth: ServiceAuthContext,
  portalScope: PortalSlug,
  organisationId?: string
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await commercialApiRequest<{ ok: boolean }>(
      '/api/commercial/notifications/mark-all-read',
      auth.accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ portalScope, organisationId }),
      }
    );
    return;
  }
  demoCommercialStore.markAllNotificationsRead(portalScope, organisationId);
}

export async function fetchNotificationPreferences(
  auth: ServiceAuthContext,
  portalScope: PortalSlug,
  userEmail: string,
  organisationId?: string
): Promise<NotificationPreferenceRecord> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return commercialApiRequest<NotificationPreferenceRecord>(
      `/api/commercial/notifications/preferences?portalScope=${encodeURIComponent(portalScope)}`,
      auth.accessToken
    );
  }
  return demoCommercialStore.getNotificationPreference(portalScope, userEmail, organisationId);
}

export async function saveNotificationPreferences(
  auth: ServiceAuthContext,
  pref: NotificationPreferenceRecord
): Promise<NotificationPreferenceRecord> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return commercialApiRequest<NotificationPreferenceRecord>(
      '/api/commercial/notifications/preferences',
      auth.accessToken,
      {
        method: 'PUT',
        body: JSON.stringify(pref),
      }
    );
  }
  return demoCommercialStore.updateNotificationPreference(pref);
}
