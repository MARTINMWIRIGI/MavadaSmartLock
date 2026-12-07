import crypto from 'crypto';
import express from 'express';
import { z } from 'zod';
import { requireSupabaseAuth, writeAuditLog } from './authMiddleware.ts';
import type { AuthedRequest } from './authMiddleware.ts';
import { getSupabaseAdmin } from './supabaseAdmin.ts';

const createPlanSchema = z.object({
  code: z.string().min(2).max(40),
  name: z.string().min(3).max(120),
  targetAudience: z.string().max(240).optional().default(''),
  billingCycle: z.enum(['monthly', 'annual']),
  baseMonthlyFeeKes: z.number().min(0),
  perLockFeeKes: z.number().min(0),
  includedLocks: z.number().int().min(0),
  maxLocks: z.number().int().min(1),
  features: z.array(z.string()).default([]),
});

const upsertSubscriptionSchema = z.object({
  organisationId: z.string().uuid(),
  planId: z.string().uuid(),
  status: z.enum(['trial', 'active', 'past_due', 'suspended', 'cancelled']),
  contractedLockQuantity: z.number().int().min(0),
  billingCycle: z.enum(['monthly', 'annual']),
  changeReason: z.string().min(3).max(240),
  notes: z.string().max(400).optional(),
});

const createInvoiceSchema = z.object({
  organisationId: z.string().uuid(),
  billingPeriodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  billingPeriodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().max(400).optional(),
});

const recordPaymentSchema = z.object({
  organisationId: z.string().uuid(),
  invoiceId: z.string().uuid(),
  paymentReference: z.string().min(3).max(120),
  paymentChannel: z.enum([
    'bank_transfer_manual',
    'eft_manual',
    'cheque_manual',
    'future_mpesa_c2b',
    'future_mpesa_stk',
  ]),
  amountKes: z.number().positive(),
  notes: z.string().max(400).optional(),
});

const verifyManualSchema = z.object({
  bankStatementRef: z.string().min(4).max(120),
  notes: z.string().max(400).optional(),
});

const mpesaCallbackSchema = z.object({
  paymentId: z.string().uuid(),
  gatewayTransactionId: z.string().min(4).max(120),
  resultCode: z.number().int(),
  amountKes: z.number().positive(),
});

const prefUpdateSchema = z.object({
  portalScope: z.enum(['admin', 'management', 'tenant']),
  inAppEnabled: z.boolean(),
  emailDigestEnabled: z.boolean(),
  smsAlertsFutureEnabled: z.boolean(),
  categories: z.record(z.string(), z.boolean()),
  quietHoursStart: z.string().max(10).optional().default('22:00'),
  quietHoursEnd: z.string().max(10).optional().default('06:00'),
});

function hasOrgBillingRole(caller: NonNullable<AuthedRequest['caller']>, orgId: string): boolean {
  if (caller.isSuperAdmin) return true;
  return caller.memberships.some(
    (m) =>
      m.organisationId === orgId &&
      ['org_owner', 'accountant', 'estate_manager'].includes(m.role)
  );
}

function resolveTargetOrg(caller: NonNullable<AuthedRequest['caller']>, requestedOrgId?: string) {
  if (caller.isSuperAdmin) return requestedOrgId;
  const orgId = requestedOrgId ?? caller.memberships[0]?.organisationId;
  if (!orgId) return undefined;
  const belongs = caller.memberships.some((m) => m.organisationId === orgId);
  return belongs ? orgId : null;
}

export function createCommercialRouter() {
  const router = express.Router();

  // Commercial Billing Workspace (Super Admin global or org billing roles scoped)
  router.get('/workspace', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const admin = getSupabaseAdmin()!;
    const reqOrgId = typeof req.query.organisationId === 'string' ? req.query.organisationId : undefined;
    const orgId = resolveTargetOrg(caller, reqOrgId);

    if (orgId === null || (!caller.isSuperAdmin && (!orgId || !hasOrgBillingRole(caller, orgId)))) {
      return res.status(403).json({
        error: 'Access denied: billing records require Super Admin, Owner, Manager, or Accountant privileges.',
      });
    }

    let subsQuery = admin.from('customer_subscriptions').select('*').order('created_at', { ascending: false });
    let lockQuery = admin.from('lock_quantity_records').select('*').order('created_at', { ascending: false });
    let invQuery = admin.from('commercial_invoices').select('*').order('created_at', { ascending: false });
    let payQuery = admin.from('payment_records').select('*').order('recorded_at', { ascending: false });

    if (orgId) {
      subsQuery = subsQuery.eq('organisation_id', orgId);
      lockQuery = lockQuery.eq('organisation_id', orgId);
      invQuery = invQuery.eq('organisation_id', orgId);
      payQuery = payQuery.eq('organisation_id', orgId);
    }

    const [plansRes, subsRes, lockRes, invRes, payRes, orgsRes] = await Promise.all([
      admin.from('subscription_plans').select('*').order('base_monthly_fee_kes', { ascending: true }),
      subsQuery,
      lockQuery.limit(100),
      invQuery.limit(100),
      payQuery.limit(100),
      caller.isSuperAdmin
        ? admin.from('organisations').select('id, name, slug, plan_tier, status, primary_contact_name')
        : admin
            .from('organisations')
            .select('id, name, slug, plan_tier, status, primary_contact_name')
            .eq('id', orgId!),
    ]);

    return res.json({
      plans: plansRes.data ?? [],
      subscriptions: subsRes.data ?? [],
      lockQuantityHistory: lockRes.data ?? [],
      invoices: invRes.data ?? [],
      payments: payRes.data ?? [],
      organisations: orgsRes.data ?? [],
    });
  });

  // Super Admin only: Create subscription plan
  router.post('/plans', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    if (!caller.isSuperAdmin) {
      return res.status(403).json({ error: 'Only Super Admin can create subscription plans.' });
    }
    const parsed = createPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid subscription plan payload.' });
    }
    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('subscription_plans')
      .insert({
        code: parsed.data.code.toUpperCase(),
        name: parsed.data.name,
        target_audience: parsed.data.targetAudience,
        billing_cycle: parsed.data.billingCycle,
        base_monthly_fee_kes: parsed.data.baseMonthlyFeeKes,
        per_lock_fee_kes: parsed.data.perLockFeeKes,
        included_locks: parsed.data.includedLocks,
        max_locks: parsed.data.maxLocks,
        features: parsed.data.features,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Could not create subscription plan.' });
    return res.status(201).json(data);
  });

  // Assign or update customer subscription + lock quantity audit
  router.post('/subscriptions', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const parsed = upsertSubscriptionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid subscription configuration.' });
    }
    if (!caller.isSuperAdmin && !hasOrgBillingRole(caller, parsed.data.organisationId)) {
      return res.status(403).json({ error: 'Organisation isolation violation or insufficient role.' });
    }

    const admin = getSupabaseAdmin()!;
    const { data: existing } = await admin
      .from('customer_subscriptions')
      .select('*')
      .eq('organisation_id', parsed.data.organisationId)
      .maybeSingle();

    const prevQty = Number(existing?.contracted_lock_quantity ?? 0);
    const { count: installedCount } = await admin
      .from('smart_lock_devices')
      .select('id', { count: 'exact', head: true })
      .eq('organisation_id', parsed.data.organisationId)
      .neq('maintenance_status', 'retired');

    const { data: sub, error } = await admin
      .from('customer_subscriptions')
      .upsert(
        {
          id: existing?.id,
          organisation_id: parsed.data.organisationId,
          plan_id: parsed.data.planId,
          status: parsed.data.status,
          contracted_lock_quantity: parsed.data.contractedLockQuantity,
          active_lock_quantity: installedCount ?? 0,
          billing_cycle: parsed.data.billingCycle,
          current_period_start: new Date().toISOString().slice(0, 8) + '01',
          current_period_end: new Date().toISOString().slice(0, 8) + '28',
          next_billing_date: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
          notes: parsed.data.notes ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    if (error || !sub) {
      return res.status(400).json({ error: 'Unable to update subscription record.' });
    }

    await admin.from('lock_quantity_records').insert({
      organisation_id: parsed.data.organisationId,
      subscription_id: sub.id,
      previous_quantity: prevQty,
      new_quantity: parsed.data.contractedLockQuantity,
      active_installed_locks: installedCount ?? 0,
      change_reason: parsed.data.changeReason,
      recorded_by: caller.email,
    });

    await writeAuditLog({
      actorUserId: caller.userId,
      actorEmail: caller.email,
      actorRole: caller.isSuperAdmin ? 'super_admin' : 'org_owner',
      organisationId: parsed.data.organisationId,
      action: 'subscription.updated',
      targetType: 'customer_subscription',
      targetId: sub.id,
      metadata: { lockQuantity: parsed.data.contractedLockQuantity, status: parsed.data.status },
      ipAddress: req.ip,
    });

    return res.status(201).json(sub);
  });

  // Create Commercial Invoice
  router.post('/invoices', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const parsed = createInvoiceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid invoice details.' });

    if (
      !caller.isSuperAdmin &&
      !caller.memberships.some(
        (m) =>
          m.organisationId === parsed.data.organisationId &&
          ['org_owner', 'accountant'].includes(m.role)
      )
    ) {
      return res.status(403).json({ error: 'Insufficient permissions to issue invoices.' });
    }

    const admin = getSupabaseAdmin()!;
    const { data: sub } = await admin
      .from('customer_subscriptions')
      .select('*, subscription_plans(*)')
      .eq('organisation_id', parsed.data.organisationId)
      .maybeSingle();

    if (!sub) return res.status(404).json({ error: 'Active customer subscription not found.' });
    const plan = sub.subscription_plans as {
      name: string;
      base_monthly_fee_kes: number;
      per_lock_fee_kes: number;
      included_locks: number;
    };
    const extra = Math.max(0, Number(sub.contracted_lock_quantity) - Number(plan.included_locks));
    const base = sub.status === 'trial' ? 0 : Number(plan.base_monthly_fee_kes);
    const overage = sub.status === 'trial' ? 0 : extra * Number(plan.per_lock_fee_kes);
    const subtotal = base + overage;
    const tax = Math.round(subtotal * 0.16);
    const total = subtotal + tax;

    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(
      Math.floor(1000 + Math.random() * 8999)
    )}`;
    const { data, error } = await admin
      .from('commercial_invoices')
      .insert({
        invoice_number: invoiceNumber,
        organisation_id: parsed.data.organisationId,
        subscription_id: sub.id,
        billing_period_start: parsed.data.billingPeriodStart,
        billing_period_end: parsed.data.billingPeriodEnd,
        due_date: parsed.data.dueDate,
        lock_quantity_billed: sub.contracted_lock_quantity,
        subtotal_kes: subtotal,
        tax_kes: tax,
        total_amount_kes: total,
        amount_verified_paid_kes: 0,
        status: total === 0 ? 'paid' : 'issued',
        line_items: [{ description: plan.name, quantity: 1, unitPriceKes: base, totalKes: base }],
        notes: parsed.data.notes ?? null,
        issued_by: caller.email,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Failed to issue invoice.' });
    return res.status(201).json(data);
  });

  // Record a payment (NEVER marks verified_successful directly)
  router.post('/payments', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const parsed = recordPaymentSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid payment payload.' });

    if (
      !caller.isSuperAdmin &&
      !caller.memberships.some(
        (m) =>
          m.organisationId === parsed.data.organisationId &&
          ['org_owner', 'accountant'].includes(m.role)
      )
    ) {
      return res.status(403).json({ error: 'Insufficient permissions to record payments.' });
    }

    const isMpesa =
      parsed.data.paymentChannel === 'future_mpesa_c2b' ||
      parsed.data.paymentChannel === 'future_mpesa_stk';

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('payment_records')
      .insert({
        organisation_id: parsed.data.organisationId,
        invoice_id: parsed.data.invoiceId,
        payment_reference: parsed.data.paymentReference,
        payment_channel: parsed.data.paymentChannel,
        amount_kes: parsed.data.amountKes,
        payment_state: isMpesa ? 'pending_callback' : 'recorded_unverified',
        recorded_by: caller.email,
        verification_source: isMpesa ? 'future_mpesa_callback_pending' : 'none',
        notes: parsed.data.notes ?? null,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Failed to record payment entry.' });
    return res.status(201).json(data);
  });

  // Reconcile manual bank/EFT payment (Rejects M-Pesa channels — those MUST come via verified callback)
  router.post('/payments/:id/verify-manual', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const parsed = verifyManualSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Bank reconciliation reference required.' });
    }
    const admin = getSupabaseAdmin()!;
    const { data: pay } = await admin
      .from('payment_records')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!pay) return res.status(404).json({ error: 'Payment record not found.' });
    if (
      !caller.isSuperAdmin &&
      !caller.memberships.some(
        (m) =>
          m.organisationId === pay.organisation_id && ['org_owner', 'accountant'].includes(m.role)
      )
    ) {
      return res.status(403).json({ error: 'Access denied to reconcile payment.' });
    }
    if (pay.payment_channel === 'future_mpesa_c2b' || pay.payment_channel === 'future_mpesa_stk') {
      return res.status(400).json({
        error: 'M-Pesa transactions require a verified gateway callback and cannot be manually overridden.',
      });
    }

    const { data: updated, error } = await admin
      .from('payment_records')
      .update({
        payment_state: 'verified_successful',
        verification_source: 'manual_finance_reconciliation',
        gateway_transaction_id: parsed.data.bankStatementRef,
        callback_verified_at: new Date().toISOString(),
      })
      .eq('id', pay.id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Unable to verify payment record.' });
    return res.json(updated);
  });

  // Separate Future M-Pesa Verified Callback Receiver (Server-Secret Protected, Fail-Closed)
  router.post('/payments/callback/verify', async (req, res) => {
    const expectedSecret = process.env.MPESA_CALLBACK_SECRET;
    if (!expectedSecret) {
      return res.status(503).json({
        error: 'M-Pesa callback verification is not configured on this server yet.',
      });
    }

    const provided = req.header('x-mavada-callback-signature') ?? '';
    const expectedBuf = Buffer.from(expectedSecret, 'utf8');
    const providedBuf = Buffer.from(provided, 'utf8');
    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      return res.status(401).json({ error: 'Invalid payment callback signature.' });
    }

    const parsed = mpesaCallbackSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid gateway callback payload.' });

    const admin = getSupabaseAdmin();
    if (!admin) return res.status(503).json({ error: 'Supabase not configured.' });

    const nextState = parsed.data.resultCode === 0 ? 'verified_successful' : 'failed_callback';
    const { data, error } = await admin
      .from('payment_records')
      .update({
        payment_state: nextState,
        verification_source: 'verified_gateway_callback',
        gateway_transaction_id: parsed.data.gatewayTransactionId,
        callback_verified_at: new Date().toISOString(),
      })
      .eq('id', parsed.data.paymentId)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Callback settlement update failed.' });
    return res.json({ verified: nextState === 'verified_successful', payment: data });
  });

  // Operational Reports endpoint (RBAC + org isolation)
  router.get('/reports', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const reqOrgId = typeof req.query.organisationId === 'string' ? req.query.organisationId : undefined;
    const orgId = resolveTargetOrg(caller, reqOrgId);
    if (orgId === null || (!caller.isSuperAdmin && !orgId)) {
      return res.status(403).json({ error: 'Organisation isolation violation.' });
    }
    const admin = getSupabaseAdmin()!;
    const [devices, incidents, events, invitations] = await Promise.all([
      orgId
        ? admin.from('smart_lock_devices').select('*').eq('organisation_id', orgId)
        : admin.from('smart_lock_devices').select('*'),
      orgId
        ? admin.from('security_incidents').select('*').eq('organisation_id', orgId)
        : admin.from('security_incidents').select('*'),
      orgId
        ? admin.from('access_events').select('*').eq('organisation_id', orgId)
        : admin.from('access_events').select('*'),
      orgId
        ? admin.from('visitor_invitations').select('*').eq('organisation_id', orgId)
        : admin.from('visitor_invitations').select('*'),
    ]);

    return res.json({
      deviceRows: devices.data ?? [],
      incidentRows: incidents.data ?? [],
      accessRows: events.data ?? [],
      visitorInvitations: invitations.data ?? [],
    });
  });

  // In-app Notifications & Notification Preferences
  router.get('/notifications', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const admin = getSupabaseAdmin()!;
    const portalScope = typeof req.query.portalScope === 'string' ? req.query.portalScope : 'management';
    let query = admin
      .from('in_app_notifications')
      .select('*')
      .in('portal_scope', [portalScope, 'all'])
      .order('created_at', { ascending: false })
      .limit(50);

    if (!caller.isSuperAdmin && caller.memberships[0]?.organisationId) {
      query = query.eq('organisation_id', caller.memberships[0].organisationId);
    }

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: 'Failed to load notifications.' });
    return res.json(data ?? []);
  });

  router.patch('/notifications/:id/read', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('in_app_notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) return res.status(400).json({ error: 'Unable to update notification state.' });
    return res.json(data);
  });

  router.get('/notifications/preferences', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const admin = getSupabaseAdmin()!;
    const portalScope = typeof req.query.portalScope === 'string' ? req.query.portalScope : 'management';
    const { data } = await admin
      .from('notification_preferences')
      .select('*')
      .eq('user_email', caller.email)
      .eq('portal_scope', portalScope)
      .maybeSingle();

    return res.json(
      data ?? {
        userEmail: caller.email,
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
      }
    );
  });

  router.put('/notifications/preferences', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const parsed = prefUpdateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid preferences payload.' });
    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('notification_preferences')
      .upsert(
        {
          user_id: caller.userId,
          user_email: caller.email,
          organisation_id: caller.memberships[0]?.organisationId ?? null,
          portal_scope: parsed.data.portalScope,
          in_app_enabled: parsed.data.inAppEnabled,
          email_digest_enabled: parsed.data.emailDigestEnabled,
          sms_alerts_future_enabled: parsed.data.smsAlertsFutureEnabled,
          categories: parsed.data.categories,
          quiet_hours_start: parsed.data.quietHoursStart,
          quiet_hours_end: parsed.data.quietHoursEnd,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_email,portal_scope' }
      )
      .select('*')
      .single();
    if (error) return res.status(400).json({ error: 'Could not save notification preferences.' });
    return res.json(data);
  });

  return router;
}
