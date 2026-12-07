import React from 'react';
import { Navigate, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PortalSlug, ROLE_DEFINITIONS } from '../../types/portal';
import { BrandMark } from '../common/BrandMark';

interface PortalGuardProps {
  requiredPortal: PortalSlug;
  children: React.ReactNode;
}

const LOGIN_ROUTE_MAP: Record<PortalSlug, string> = {
  admin: '/admin/login',
  management: '/management/login',
  tenant: '/tenant/login',
};

const DASHBOARD_ROUTE_MAP: Record<PortalSlug, string> = {
  admin: '/admin',
  management: '/management',
  tenant: '/tenant',
};

const PORTAL_LABEL: Record<PortalSlug, string> = {
  admin: 'Mavada Super Admin',
  management: 'Landlord & Estate Management',
  tenant: 'Tenant Access',
};

export const PortalGuard: React.FC<PortalGuardProps> = ({ requiredPortal, children }) => {
  const { user, authLoading, canAccessPortal, signOut } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <BrandMark />
          <p className="text-xs text-slate-500">Verifying authenticated portal session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={LOGIN_ROUTE_MAP[requiredPortal]} replace />;
  }

  if (!canAccessPortal(requiredPortal)) {
    const allowedRoute = DASHBOARD_ROUTE_MAP[ROLE_DEFINITIONS[user.role].portal];

    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="border-b border-slate-200 bg-white px-6 py-4">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-8">
            <BrandMark />
            <Link
              to={allowedRoute}
              className="text-sm font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              Return to Authorized Portal
            </Link>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-red-50 text-red-700">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-semibold text-slate-900">
              Portal Access Restricted
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Your authenticated role (
              <span className="font-medium text-slate-900">
                {ROLE_DEFINITIONS[user.role].label}
              </span>{' '}
              · {user.email}) is authorized only for your assigned portal and cannot open{' '}
              <span className="font-medium text-slate-900">{PORTAL_LABEL[requiredPortal]}</span>.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Role and organisation boundaries are enforced across both frontend route guards and
              PostgreSQL Row Level Security policies.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to={allowedRoute}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0A192F] px-4 py-2 text-sm font-medium text-white hover:bg-[#112442] transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Go to My Dashboard</span>
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out & Switch Account
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return <>{children}</>;
};
