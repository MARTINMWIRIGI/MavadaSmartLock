import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { ROLE_DEFINITIONS } from './src/types/portal.ts';
import type { AppRole } from './src/types/portal.ts';
import { requireSupabaseAuth, writeAuditLog } from './src/server/authMiddleware.ts';
import type { AuthedRequest } from './src/server/authMiddleware.ts';
import { createPropertyRouter } from './src/server/propertyRoutes.ts';
import { createTenantRouter } from './src/server/tenantRoutes.ts';
import { createDeviceRouter } from './src/server/deviceRoutes.ts';
import { createAccessSecurityRouter } from './src/server/accessSecurityRoutes.ts';
import { createCommercialRouter } from './src/server/commercialRoutes.ts';
import {
  ALL_ROLES,
  ORG_STAFF_AND_TENANT_ROLES,
  canProvisionRole,
  canPublicSignupAssignRole,
} from './src/server/rbac.ts';
import { getSupabaseAdmin, isServerSupabaseConfigured } from './src/server/supabaseAdmin.ts';
import {
  generateRobotsTxt,
  generateSitemapXml,
  injectSeoIntoHtml,
  resolveRequestOrigin,
} from './src/server/seoHtml.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip ?? 'unknown'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);

    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (bucket.count >= maxRequests) {
      return res.status(429).json({
        error: 'Too many requests. Please wait before trying again.',
      });
    }

    bucket.count += 1;
    return next();
  };
}

const registerTenantSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(120),
  role: z.string().optional(),
  organisationId: z.string().uuid().optional(),
});

const createOrgSchema = z.object({
  name: z.string().min(2).max(120),
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  planTier: z.string().min(2).max(60).default('Standard'),
  primaryContactName: z.string().max(120).optional(),
  primaryContactEmail: z.string().email().optional().or(z.literal('')),
});

const provisionAdminAccountSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(120),
  role: z.enum(ALL_ROLES as [AppRole, ...AppRole[]]),
  organisationId: z.string().uuid().optional(),
});

const provisionOrgMemberSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(120),
  role: z.enum(ORG_STAFF_AND_TENANT_ROLES as [AppRole, ...AppRole[]]),
  organisationId: z.string().uuid(),
});

export function createApiRouter() {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'mavada-smartlock-api',
      supabaseConfigured: isServerSupabaseConfigured(),
    });
  });

  // Mount Stage 3 Property & Estate Management Routes
  router.use('/property', createPropertyRouter());

  // Mount Stage 4 Tenant Portal & Visitor Management Routes
  router.use('/tenant', createTenantRouter());

  // Mount Stage 5 SmartLock Device Management & Simulator Routes
  router.use('/devices', createDeviceRouter());

  // Mount Stage 6 Access Management, Security Incidents & Signed Remote Command Routes
  router.use('/access', createAccessSecurityRouter());

  // Mount Stage 7 Commercial Billing, Operational Reports & Notification Routes
  router.use('/commercial', createCommercialRouter());

  // Public Tenant Self-Registration (NEVER permits Super Admin or staff elevation)
  router.post('/auth/register-tenant', rateLimit(10, 60_000), async (req, res) => {
    const admin = getSupabaseAdmin();
    if (!admin) {
      return res.status(503).json({
        error: 'Supabase is not configured yet on this server.',
        code: 'SUPABASE_NOT_CONFIGURED',
      });
    }

    const parsed = registerTenantSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid registration details provided.' });
    }

    if (!canPublicSignupAssignRole(parsed.data.role)) {
      await writeAuditLog({
        actorUserId: null,
        actorEmail: parsed.data.email,
        actorRole: 'anonymous',
        organisationId: null,
        action: 'auth.blocked_privilege_escalation',
        targetType: 'registration',
        targetId: null,
        metadata: { attemptedRole: parsed.data.role },
        ipAddress: req.ip,
      });
      return res.status(403).json({
        error: 'Public registration cannot assign administrative or staff roles.',
      });
    }

    try {
      const { data, error } = await admin.auth.admin.createUser({
        email: parsed.data.email,
        password: parsed.data.password,
        email_confirm: true,
        user_metadata: { full_name: parsed.data.fullName },
      });

      if (error || !data.user) {
        return res.status(400).json({ error: error?.message ?? 'Registration failed.' });
      }

      if (parsed.data.organisationId) {
        await admin.from('organisation_memberships').insert({
          organisation_id: parsed.data.organisationId,
          user_id: data.user.id,
          role_key: 'tenant',
          status: 'active',
        });
      }

      await writeAuditLog({
        actorUserId: data.user.id,
        actorEmail: data.user.email ?? parsed.data.email,
        actorRole: 'tenant',
        organisationId: parsed.data.organisationId ?? null,
        action: 'auth.tenant_registered',
        targetType: 'profile',
        targetId: data.user.id,
        ipAddress: req.ip,
      });

      return res.status(201).json({
        id: data.user.id,
        email: data.user.email,
        role: 'tenant',
      });
    } catch (err) {
      console.error('Tenant registration error:', err);
      return res.status(500).json({ error: 'Unable to complete registration.' });
    }
  });

  // Fetch verified session profile, role, memberships, and permissions
  router.get('/auth/me', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const primaryRole: AppRole = caller.isSuperAdmin
      ? 'super_admin'
      : caller.memberships[0]?.role ?? 'tenant';

    const admin = getSupabaseAdmin()!;
    const { data: permRows } = await admin
      .from('role_permissions')
      .select('permission_key')
      .eq('role_key', primaryRole);

    const permissions =
      permRows && permRows.length > 0
        ? permRows.map((p) => String(p.permission_key))
        : ROLE_DEFINITIONS[primaryRole].defaultPermissions;

    return res.json({
      id: caller.userId,
      email: caller.email,
      fullName: caller.fullName,
      isSuperAdmin: caller.isSuperAdmin,
      role: primaryRole,
      portal: ROLE_DEFINITIONS[primaryRole].portal,
      memberships: caller.memberships,
      permissions,
    });
  });

  // Super Admin: Create Organisation
  router.post(
    '/admin/organisations',
    rateLimit(20, 60_000),
    requireSupabaseAuth,
    async (req: AuthedRequest, res) => {
      const caller = req.caller!;
      if (!caller.isSuperAdmin) {
        return res.status(403).json({ error: 'Super Admin privileges required.' });
      }

      const parsed = createOrgSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid organisation payload.' });
      }

      const admin = getSupabaseAdmin()!;
      const { data, error } = await admin
        .from('organisations')
        .insert({
          name: parsed.data.name,
          slug: parsed.data.slug,
          plan_tier: parsed.data.planTier,
          primary_contact_name: parsed.data.primaryContactName ?? null,
          primary_contact_email: parsed.data.primaryContactEmail || null,
          created_by: caller.userId,
        })
        .select('*')
        .single();

      if (error) {
        return res.status(400).json({ error: 'Could not create organisation.' });
      }

      await writeAuditLog({
        actorUserId: caller.userId,
        actorEmail: caller.email,
        actorRole: 'super_admin',
        organisationId: data.id,
        action: 'organisation.created',
        targetType: 'organisation',
        targetId: data.id,
        metadata: { name: data.name, slug: data.slug },
        ipAddress: req.ip,
      });

      return res.status(201).json(data);
    }
  );

  // Super Admin: Provision Any Account Role (Server-Side Only)
  router.post(
    '/admin/provision-account',
    rateLimit(20, 60_000),
    requireSupabaseAuth,
    async (req: AuthedRequest, res) => {
      const caller = req.caller!;
      if (!caller.isSuperAdmin) {
        return res.status(403).json({ error: 'Super Admin privileges required.' });
      }

      const parsed = provisionAdminAccountSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid account provisioning input.' });
      }

      if (parsed.data.role !== 'super_admin' && !parsed.data.organisationId) {
        return res.status(400).json({
          error: 'An organisationId is required when provisioning organisation roles.',
        });
      }

      const admin = getSupabaseAdmin()!;
      const { data: createdUser, error: createError } = await admin.auth.admin.createUser({
        email: parsed.data.email,
        password: parsed.data.password,
        email_confirm: true,
        user_metadata: { full_name: parsed.data.fullName },
      });

      if (createError || !createdUser.user) {
        return res.status(400).json({ error: createError?.message ?? 'Account creation failed.' });
      }

      const newUserId = createdUser.user.id;

      if (parsed.data.role === 'super_admin') {
        await admin
          .from('profiles')
          .update({ is_super_admin: true, full_name: parsed.data.fullName })
          .eq('id', newUserId);
      } else if (parsed.data.organisationId) {
        await admin.from('organisation_memberships').insert({
          organisation_id: parsed.data.organisationId,
          user_id: newUserId,
          role_key: parsed.data.role,
          status: 'active',
          invited_by: caller.userId,
        });
      }

      await writeAuditLog({
        actorUserId: caller.userId,
        actorEmail: caller.email,
        actorRole: 'super_admin',
        organisationId: parsed.data.organisationId ?? null,
        action: 'account.provisioned_by_admin',
        targetType: 'profile',
        targetId: newUserId,
        metadata: { assignedRole: parsed.data.role, email: parsed.data.email },
        ipAddress: req.ip,
      });

      return res.status(201).json({
        userId: newUserId,
        email: createdUser.user.email,
        role: parsed.data.role,
        organisationId: parsed.data.organisationId ?? null,
      });
    }
  );

  // Organisation Management: Provision Staff or Tenant inside Caller's Organisation
  router.post(
    '/management/provision-member',
    rateLimit(20, 60_000),
    requireSupabaseAuth,
    async (req: AuthedRequest, res) => {
      const caller = req.caller!;
      const parsed = provisionOrgMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid member provisioning payload.' });
      }

      const membership = caller.memberships.find(
        (m) => m.organisationId === parsed.data.organisationId
      );

      if (!caller.isSuperAdmin && !membership) {
        return res.status(403).json({
          error: 'Organisation isolation violation: you do not belong to this organisation.',
        });
      }

      if (!canProvisionRole(caller.isSuperAdmin, membership?.role ?? null, parsed.data.role)) {
        return res.status(403).json({
          error: 'Insufficient role permissions to provision the requested role.',
        });
      }

      const admin = getSupabaseAdmin()!;
      const { data: createdUser, error: createError } = await admin.auth.admin.createUser({
        email: parsed.data.email,
        password: parsed.data.password,
        email_confirm: true,
        user_metadata: { full_name: parsed.data.fullName },
      });

      if (createError || !createdUser.user) {
        return res.status(400).json({ error: createError?.message ?? 'Member creation failed.' });
      }

      const { error: memError } = await admin.from('organisation_memberships').insert({
        organisation_id: parsed.data.organisationId,
        user_id: createdUser.user.id,
        role_key: parsed.data.role,
        status: 'active',
        invited_by: caller.userId,
      });

      if (memError) {
        return res.status(400).json({ error: 'Failed to assign organisation membership.' });
      }

      await writeAuditLog({
        actorUserId: caller.userId,
        actorEmail: caller.email,
        actorRole: caller.isSuperAdmin ? 'super_admin' : membership!.role,
        organisationId: parsed.data.organisationId,
        action: 'membership.provisioned',
        targetType: 'organisation_membership',
        targetId: createdUser.user.id,
        metadata: { assignedRole: parsed.data.role, email: parsed.data.email },
        ipAddress: req.ip,
      });

      return res.status(201).json({
        userId: createdUser.user.id,
        email: createdUser.user.email,
        role: parsed.data.role,
        organisationId: parsed.data.organisationId,
      });
    }
  );

  // Scoped Audit Logs Endpoint
  router.get('/audit-logs', requireSupabaseAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const admin = getSupabaseAdmin()!;
    const requestedOrgId =
      typeof req.query.organisationId === 'string' ? req.query.organisationId : undefined;

    if (caller.isSuperAdmin) {
      let query = admin
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (requestedOrgId) {
        query = query.eq('organisation_id', requestedOrgId);
      }

      const { data, error } = await query;
      if (error) return res.status(500).json({ error: 'Failed to load audit logs.' });
      return res.json(data ?? []);
    }

    const allowedOrgIds = caller.memberships
      .filter((m) => ['org_owner', 'estate_manager', 'security_officer'].includes(m.role))
      .map((m) => m.organisationId);

    if (requestedOrgId) {
      if (!allowedOrgIds.includes(requestedOrgId)) {
        return res.status(403).json({
          error: 'Access denied to requested organisation audit logs.',
        });
      }
      const { data, error } = await admin
        .from('audit_logs')
        .select('*')
        .eq('organisation_id', requestedOrgId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) return res.status(500).json({ error: 'Failed to load audit logs.' });
      return res.json(data ?? []);
    }

    const { data, error } = await admin
      .from('audit_logs')
      .select('*')
      .eq('actor_user_id', caller.userId)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) return res.status(500).json({ error: 'Failed to load audit logs.' });
    return res.json(data ?? []);
  });

  return router;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.use('/api', createApiRouter());

  app.get('/robots.txt', (req, res) => {
    const origin = resolveRequestOrigin(req);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(generateRobotsTxt(origin));
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = resolveRequestOrigin(req);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(generateSitemapXml(origin));
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');
  const rootHtmlPath = path.resolve(__dirname, 'index.html');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, allowedHosts: true },
      appType: 'custom',
      plugins: [
        {
          name: 'mavada-disable-hmr-ws-client',
          enforce: 'pre',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code.replace(
                /let wsTransport = createWebSocketModuleRunnerTransport\([\s\S]*?\);\s*return \{[\s\S]*?send\(data\) \{\s*wsTransport\.send\(data\);\s*\}\s*\};/,
                'return { async connect() {}, async disconnect() {}, send() {} };'
              );
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/@') ||
        req.path.startsWith('/src/') ||
        req.path.startsWith('/node_modules/') ||
        /\.[a-zA-Z0-9]+$/.test(req.path)
      ) {
        return next();
      }
      try {
        const template = fs.readFileSync(rootHtmlPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const html = injectSeoIntoHtml(transformed, req.path, resolveRequestOrigin(req));
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      const distHtmlPath = path.join(distDir, 'index.html');
      const template = fs.readFileSync(distHtmlPath, 'utf-8');
      const html = injectSeoIntoHtml(template, req.path, resolveRequestOrigin(req));
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(html);
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Mavada SmartLock server running on http://0.0.0.0:${port}`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().catch((err) => {
    console.error('Failed to start Mavada SmartLock server:', err);
    process.exit(1);
  });
}
