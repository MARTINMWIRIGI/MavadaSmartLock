import React from 'react';
import { Navigate, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PortalSlug, ROLE_DEFINITIONS } from '../../types/portal';
import { BrandMark, MavadaCorporateLogo } from '../common/BrandMark';
import { MAVADA_EASE } from '../motion/MotionPrimitives';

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
      <div className="min-h-screen bg-gradient-to-b from-[#EAF4FF] via-[#F2F7FF] to-[#DFEEFF] flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.22, ease: MAVADA_EASE }}
          className="flex flex-col items-center gap-4 rounded-2xl border border-[#C9E0FF] bg-white px-8 py-8 text-center shadow-md"
        >
          <img
            src="/assets/aistudio/images__1__e2670960.jpeg"
            alt="Mavada Technologies official logo"
            referrerPolicy="no-referrer"
            className="h-20 w-20 rounded-xl object-contain"
          />
          <BrandMark />
          <div className="h-1.5 w-36 overflow-hidden rounded-full bg-[#EAF4FF]">
            <motion.div
              className="h-full w-1/2 rounded-full bg-[#0E148B]"
              animate={{ x: ['-100%', '200%'] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>
          <p className="text-xs font-medium text-slate-500">
            Verifying authenticated portal session...
          </p>
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={LOGIN_ROUTE_MAP[requiredPortal]} replace />;
  }

  if (!canAccessPortal(requiredPortal)) {
    const allowedRoute = DASHBOARD_ROUTE_MAP[ROLE_DEFINITIONS[user.role].portal];

    return (
      <div className="min-h-screen bg-[#F2F7FF] flex flex-col">
        <header className="border-b border-[#C9E0FF] bg-white px-6 py-4">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-8">
            <BrandMark />
            <Link
              to={allowedRoute}
              className="text-sm font-semibold text-[#0E148B] hover:text-[#132795] whitespace-nowrap shrink-0"
            >
              Return to Authorized Portal
            </Link>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center p-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: MAVADA_EASE }}
            className="w-full max-w-lg rounded-2xl border border-[#C9E0FF] bg-white p-8 shadow-sm"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-700">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-[#07102E]">
              Portal Access Restricted
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Your authenticated role (
              <span className="font-semibold text-[#07102E]">
                {ROLE_DEFINITIONS[user.role].label}
              </span>{' '}
              · {user.email}) is authorized only for your assigned portal and cannot open{' '}
              <span className="font-semibold text-[#07102E]">{PORTAL_LABEL[requiredPortal]}</span>.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Role and organisation boundaries are enforced across frontend route guards and
              PostgreSQL Row Level Security policies.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to={allowedRoute}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0E148B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#132795] transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Go to My Dashboard</span>
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[#B6D8FF] bg-white px-4 py-2 text-sm font-medium text-[#0E148B] hover:bg-[#EFF6FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out &amp; Switch Account
              </button>
            </div>

            <div className="mt-6 border-t border-[#E3EEFF] pt-5">
              <MavadaCorporateLogo />
            </div>
          </motion.div>
        </main>
      </div>
    );
  }

  return <>{children}</>;
};
