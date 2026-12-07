import type { NextFunction, Request, Response } from 'express';
import type { AppRole, OrganisationMembership } from '../types/portal.ts';
import { getSupabaseAdmin } from './supabaseAdmin.ts';

export interface VerifiedCaller {
  userId: string;
  email: string;
  fullName: string;
  isSuperAdmin: boolean;
  isActive: boolean;
  memberships: OrganisationMembership[];
}

export interface AuthedRequest extends Request {
  caller?: VerifiedCaller;
}

export async function writeAuditLog(params: {
  actorUserId: string | null;
  actorEmail: string | null;
  actorRole: string;
  organisationId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}) {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  try {
    await admin.from('audit_logs').insert({
      actor_user_id: params.actorUserId,
      actor_email: params.actorEmail,
      actor_role: params.actorRole,
      organisation_id: params.organisationId,
      action: params.action,
      target_type: params.targetType,
      target_id: params.targetId,
      metadata: params.metadata ?? {},
      ip_address: params.ipAddress ?? null,
    });
  } catch (err) {
    console.error('Failed to persist audit log entry:', err);
  }
}

export async function requireSupabaseAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
) {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return res.status(503).json({
      error: 'Supabase server credentials are not configured on this environment.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const jwt = authHeader.slice('Bearer '.length).trim();
  if (!jwt) {
    return res.status(401).json({ error: 'Invalid authorization token.' });
  }

  try {
    const { data: userData, error: userError } = await admin.auth.getUser(jwt);
    if (userError || !userData?.user) {
      return res.status(401).json({ error: 'Session is invalid or expired.' });
    }

    const uid = userData.user.id;
    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('id, email, full_name, is_super_admin, is_active')
      .eq('id', uid)
      .maybeSingle();

    if (profileError || !profile) {
      return res.status(403).json({ error: 'User profile record not found.' });
    }

    if (!profile.is_active) {
      return res.status(403).json({ error: 'Account is suspended.' });
    }

    const { data: membershipRows } = await admin
      .from('organisation_memberships')
      .select('id, organisation_id, role_key, status, organisations(name)')
      .eq('user_id', uid)
      .eq('status', 'active');

    const memberships: OrganisationMembership[] = (membershipRows ?? []).map((row) => {
      const orgRel = row.organisations as unknown as { name?: string } | { name?: string }[] | null;
      const orgName = Array.isArray(orgRel) ? orgRel[0]?.name : orgRel?.name;
      return {
        id: String(row.id),
        organisationId: String(row.organisation_id),
        organisationName: orgName ?? 'Assigned Organisation',
        role: row.role_key as AppRole,
        status: row.status as 'active' | 'invited' | 'suspended',
      };
    });

    req.caller = {
      userId: profile.id,
      email: profile.email,
      fullName: profile.full_name || profile.email,
      isSuperAdmin: Boolean(profile.is_super_admin),
      isActive: Boolean(profile.is_active),
      memberships,
    };

    return next();
  } catch (err) {
    console.error('Auth verification error:', err);
    return res.status(500).json({ error: 'Unable to verify authentication session.' });
  }
}

export function getCallerOrgRole(caller: VerifiedCaller, organisationId: string): AppRole | null {
  if (caller.isSuperAdmin) return 'super_admin';
  const match = caller.memberships.find((m) => m.organisationId === organisationId);
  return match?.role ?? null;
}

export function assertOrgPermission(
  caller: VerifiedCaller,
  organisationId: string,
  allowedRoles: readonly AppRole[]
): { ok: true; actorRole: AppRole } | { ok: false; status: number; error: string } {
  if (caller.isSuperAdmin) {
    return { ok: true, actorRole: 'super_admin' };
  }
  const membership = caller.memberships.find((m) => m.organisationId === organisationId);
  if (!membership) {
    return {
      ok: false,
      status: 403,
      error: 'Organisation isolation violation: access denied for this organisation.',
    };
  }
  if (!allowedRoles.includes(membership.role)) {
    return {
      ok: false,
      status: 403,
      error: `Insufficient permissions for role ${membership.role}.`,
    };
  }
  return { ok: true, actorRole: membership.role };
}
