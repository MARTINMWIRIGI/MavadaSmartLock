import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEMO_USERS } from '../data/demoData';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import {
  AppRole,
  AuthenticatedUser,
  OrganisationMembership,
  PortalSlug,
  ROLE_DEFINITIONS,
} from '../types/portal';

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AuthContextValue {
  user: AuthenticatedUser | null;
  accessToken: string | null;
  authLoading: boolean;
  supabaseEnabled: boolean;
  signInDemo: (role: AppRole) => void;
  signInWithSupabase: (
    expectedPortal: PortalSlug,
    email: string,
    password: string
  ) => Promise<AuthResult>;
  signInWithCredentials: (
    role: AppRole,
    email: string,
    password: string
  ) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  canAccessPortal: (portal: PortalSlug) => boolean;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_STORAGE_KEY = 'mavada_smartlock_demo_session_v2';

function readDemoFallbackSession(): AuthenticatedUser | null {
  if (isSupabaseConfigured) return null;
  try {
    const raw = window.sessionStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthenticatedUser;
    if (parsed && parsed.role && ROLE_DEFINITIONS[parsed.role]) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function resolveSupabaseUser(token: string): Promise<AuthenticatedUser | null> {
  // Prefer server-side verified profile/RBAC resolution
  try {
    const resp = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      const payload = (await resp.json()) as {
        id: string;
        email: string;
        fullName: string;
        isSuperAdmin: boolean;
        role: AppRole;
        portal: PortalSlug;
        memberships: OrganisationMembership[];
        permissions: string[];
      };
      const def = ROLE_DEFINITIONS[payload.role] ?? ROLE_DEFINITIONS.tenant;
      return {
        id: payload.id,
        fullName: payload.fullName || payload.email,
        email: payload.email,
        role: payload.role,
        portal: payload.portal,
        isSuperAdmin: payload.isSuperAdmin,
        title: def.label,
        organisationId: payload.memberships[0]?.organisationId,
        organisationName: payload.memberships[0]?.organisationName,
        memberships: payload.memberships,
        permissions: payload.permissions,
        authMode: 'supabase',
      };
    }
  } catch {
    // Fall through to RLS-protected direct Supabase query if Express endpoint is unavailable
  }

  if (!supabase) return null;
  const { data: userData } = await supabase.auth.getUser(token);
  const authUser = userData?.user;
  if (!authUser) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, email, full_name, is_super_admin, is_active')
    .eq('id', authUser.id)
    .maybeSingle();

  if (!profile || profile.is_active === false) return null;

  const { data: membershipsData } = await supabase
    .from('organisation_memberships')
    .select('id, organisation_id, role_key, status, organisations(name)')
    .eq('user_id', authUser.id)
    .eq('status', 'active');

  const memberships: OrganisationMembership[] = (membershipsData ?? []).map((row) => {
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

  const role: AppRole = profile.is_super_admin
    ? 'super_admin'
    : memberships[0]?.role ?? 'tenant';
  const def = ROLE_DEFINITIONS[role];

  return {
    id: profile.id,
    fullName: profile.full_name || profile.email,
    email: profile.email,
    role,
    portal: def.portal,
    isSuperAdmin: Boolean(profile.is_super_admin),
    title: def.label,
    organisationId: memberships[0]?.organisationId,
    organisationName: memberships[0]?.organisationName,
    memberships,
    permissions: def.defaultPermissions,
    authMode: 'supabase',
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthenticatedUser | null>(() => readDemoFallbackSession());
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let active = true;

    const syncSession = async (token: string | null) => {
      if (!token) {
        if (active) {
          setAccessToken(null);
          setUser(null);
          setAuthLoading(false);
        }
        return;
      }
      const resolved = await resolveSupabaseUser(token);
      if (active) {
        setAccessToken(resolved ? token : null);
        setUser(resolved);
        setAuthLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      syncSession(data.session?.access_token ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      syncSession(session?.access_token ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const persistDemoUser = (next: AuthenticatedUser | null) => {
    setUser(next);
    try {
      if (next) {
        window.sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
      } else {
        window.sessionStorage.removeItem(DEMO_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const signInDemo = useCallback((role: AppRole) => {
    if (isSupabaseConfigured) return;
    persistDemoUser(DEMO_USERS[role]);
  }, []);

  const signInWithSupabase = useCallback(
    async (expectedPortal: PortalSlug, email: string, password: string): Promise<AuthResult> => {
      if (!supabase) {
        return { ok: false, error: 'Supabase is not configured in environment variables.' };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !data.session) {
        return { ok: false, error: error?.message ?? 'Invalid email or password.' };
      }

      const resolved = await resolveSupabaseUser(data.session.access_token);
      if (!resolved) {
        await supabase.auth.signOut();
        return { ok: false, error: 'Account profile is inactive or not provisioned.' };
      }

      if (resolved.portal !== expectedPortal) {
        await supabase.auth.signOut();
        return {
          ok: false,
          error: `Role mismatch: your account (${ROLE_DEFINITIONS[resolved.role].label}) is restricted to the ${resolved.portal} portal.`,
        };
      }

      setAccessToken(data.session.access_token);
      setUser(resolved);
      return { ok: true };
    },
    []
  );

  const signInWithCredentials = useCallback(
    async (role: AppRole, email: string, password: string): Promise<AuthResult> => {
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      if (password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }

      if (isSupabaseConfigured) {
        return signInWithSupabase(ROLE_DEFINITIONS[role].portal, trimmedEmail, password);
      }

      const template = DEMO_USERS[role];
      persistDemoUser({
        ...template,
        email: trimmedEmail,
      });
      return { ok: true };
    },
    [signInWithSupabase]
  );

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
      setAccessToken(null);
      setUser(null);
      return;
    }
    persistDemoUser(null);
  }, []);

  const canAccessPortal = useCallback(
    (portal: PortalSlug) => {
      if (!user) return false;
      return ROLE_DEFINITIONS[user.role].portal === portal;
    },
    [user]
  );

  const hasPermission = useCallback(
    (permission: string) => {
      if (!user) return false;
      if (user.isSuperAdmin || user.permissions.includes('platform:manage_all')) return true;
      return user.permissions.includes(permission);
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      authLoading,
      supabaseEnabled: isSupabaseConfigured,
      signInDemo,
      signInWithSupabase,
      signInWithCredentials,
      signOut,
      canAccessPortal,
      hasPermission,
    }),
    [
      user,
      accessToken,
      authLoading,
      signInDemo,
      signInWithSupabase,
      signInWithCredentials,
      signOut,
      canAccessPortal,
      hasPermission,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
