-- ============================================================================
-- Mavada SmartLock - Stage 7: Commercial, Billing, Reporting & Notifications
-- Cleanly separates recorded (unverified) payments from verified callbacks.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  target_audience TEXT NOT NULL,
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
  base_monthly_fee_kes NUMERIC(12, 2) NOT NULL DEFAULT 0,
  per_lock_fee_kes NUMERIC(10, 2) NOT NULL DEFAULT 0,
  included_locks INTEGER NOT NULL DEFAULT 0,
  max_locks INTEGER NOT NULL DEFAULT 500,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.customer_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id),
  status TEXT NOT NULL CHECK (status IN ('trial', 'active', 'past_due', 'suspended', 'cancelled')),
  contracted_lock_quantity INTEGER NOT NULL CHECK (contracted_lock_quantity >= 0),
  active_lock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (active_lock_quantity >= 0),
  custom_rate_kes NUMERIC(12, 2),
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
  current_period_start DATE NOT NULL,
  current_period_end DATE NOT NULL,
  next_billing_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lock_quantity_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES public.customer_subscriptions(id) ON DELETE CASCADE,
  previous_quantity INTEGER NOT NULL,
  new_quantity INTEGER NOT NULL CHECK (new_quantity >= 0),
  active_installed_locks INTEGER NOT NULL DEFAULT 0,
  change_reason TEXT NOT NULL,
  recorded_by TEXT NOT NULL,
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.commercial_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  organisation_id UUID NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.customer_subscriptions(id) ON DELETE SET NULL,
  billing_period_start DATE NOT NULL,
  billing_period_end DATE NOT NULL,
  due_date DATE NOT NULL,
  lock_quantity_billed INTEGER NOT NULL DEFAULT 0,
  subtotal_kes NUMERIC(12, 2) NOT NULL CHECK (subtotal_kes >= 0),
  tax_kes NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_kes >= 0),
  total_amount_kes NUMERIC(12, 2) NOT NULL CHECK (total_amount_kes >= 0),
  amount_verified_paid_kes NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (amount_verified_paid_kes >= 0),
  status TEXT NOT NULL CHECK (status IN ('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void')),
  line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  issued_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.commercial_invoices(id) ON DELETE CASCADE,
  payment_reference TEXT NOT NULL,
  payment_channel TEXT NOT NULL CHECK (
    payment_channel IN (
      'bank_transfer_manual',
      'eft_manual',
      'cheque_manual',
      'future_mpesa_c2b',
      'future_mpesa_stk'
    )
  ),
  amount_kes NUMERIC(12, 2) NOT NULL CHECK (amount_kes > 0),
  -- Strictly distinguishes recorded/pending payments from verified successful payments
  payment_state TEXT NOT NULL CHECK (
    payment_state IN (
      'recorded_unverified',
      'pending_callback',
      'verified_successful',
      'failed_callback',
      'reversed'
    )
  ),
  recorded_by TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verification_source TEXT NOT NULL CHECK (
    verification_source IN (
      'none',
      'manual_finance_reconciliation',
      'future_mpesa_callback_pending',
      'verified_gateway_callback'
    )
  ) DEFAULT 'none',
  gateway_transaction_id TEXT,
  callback_verified_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.in_app_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID REFERENCES public.organisations(id) ON DELETE CASCADE,
  recipient_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_email TEXT,
  portal_scope TEXT NOT NULL CHECK (portal_scope IN ('admin', 'management', 'tenant', 'all')),
  category TEXT NOT NULL CHECK (
    category IN ('billing', 'device', 'security', 'access', 'visitor', 'maintenance', 'system')
  ),
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'alert')) DEFAULT 'info',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  action_tab TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  organisation_id UUID REFERENCES public.organisations(id) ON DELETE CASCADE,
  portal_scope TEXT NOT NULL CHECK (portal_scope IN ('admin', 'management', 'tenant')),
  in_app_enabled BOOLEAN NOT NULL DEFAULT true,
  email_digest_enabled BOOLEAN NOT NULL DEFAULT true,
  sms_alerts_future_enabled BOOLEAN NOT NULL DEFAULT false,
  categories JSONB NOT NULL DEFAULT '{"billing":true,"device":true,"security":true,"access":true,"visitor":true,"maintenance":true,"system":true}'::jsonb,
  quiet_hours_start TEXT,
  quiet_hours_end TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_email, portal_scope)
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_org ON public.customer_subscriptions(organisation_id);
CREATE INDEX IF NOT EXISTS idx_invoices_org_status ON public.commercial_invoices(organisation_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_invoice_state ON public.payment_records(invoice_id, payment_state);
CREATE INDEX IF NOT EXISTS idx_notifications_scope ON public.in_app_notifications(portal_scope, organisation_id, is_read);

-- ============================================================================
-- ROW LEVEL SECURITY (STRICT ORGANISATION ISOLATION)
-- ============================================================================

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lock_quantity_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.in_app_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plans_read_all_authenticated ON public.subscription_plans;
CREATE POLICY plans_read_all_authenticated ON public.subscription_plans
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS plans_manage_super_admin ON public.subscription_plans;
CREATE POLICY plans_manage_super_admin ON public.subscription_plans
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS subs_org_isolation ON public.customer_subscriptions;
CREATE POLICY subs_org_isolation ON public.customer_subscriptions
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(
      organisation_id,
      ARRAY['org_owner', 'estate_manager', 'accountant']
    )
  );

DROP POLICY IF EXISTS lock_qty_org_isolation ON public.lock_quantity_records;
CREATE POLICY lock_qty_org_isolation ON public.lock_quantity_records
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(
      organisation_id,
      ARRAY['org_owner', 'estate_manager', 'accountant']
    )
  );

DROP POLICY IF EXISTS invoices_org_isolation ON public.commercial_invoices;
CREATE POLICY invoices_org_isolation ON public.commercial_invoices
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(
      organisation_id,
      ARRAY['org_owner', 'estate_manager', 'accountant']
    )
  );

DROP POLICY IF EXISTS payments_org_isolation ON public.payment_records;
CREATE POLICY payments_org_isolation ON public.payment_records
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(
      organisation_id,
      ARRAY['org_owner', 'estate_manager', 'accountant']
    )
  );

DROP POLICY IF EXISTS in_app_notif_isolation ON public.in_app_notifications;
CREATE POLICY in_app_notif_isolation ON public.in_app_notifications
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR recipient_user_id = auth.uid()
    OR (
      organisation_id IS NOT NULL
      AND public.is_org_member(organisation_id)
      AND portal_scope = 'management'
    )
  );

DROP POLICY IF EXISTS notif_prefs_owner_only ON public.notification_preferences;
CREATE POLICY notif_prefs_owner_only ON public.notification_preferences
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR user_id = auth.uid())
  WITH CHECK (public.is_super_admin() OR user_id = auth.uid());
