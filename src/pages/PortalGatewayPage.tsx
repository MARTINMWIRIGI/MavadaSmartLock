import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, KeyRound, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../components/common/BrandMark';
import { DemoBanner } from '../components/common/DemoBanner';
import { SafeImage } from '../components/common/SafeImage';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';

export const PortalGatewayPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <DemoBanner compact />

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>

          <nav
            aria-label="Portal navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a href="#portals" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Portals
            </a>
            <Link
              to="/admin/login"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Super Admin
            </Link>
            <Link
              to="/management/login"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Management
            </Link>
            <Link
              to="/tenant/login"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Tenant App
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/tenant/login"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0A192F] px-4 py-2 text-sm font-medium text-white hover:bg-[#112442] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Tenant Sign In</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-7xl px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-xs font-medium tracking-wide text-blue-700">
                Mavada Technologies · Property Access Platform
              </p>
              <h1
                className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl"
                style={{ textWrap: 'balance' }}
              >
                Unified access control for modern residential and commercial estates.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600">
                Mavada SmartLock separates platform administration, estate operations, and resident
                mobile access into three isolated portals backed by a single auditable property
                hierarchy.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/management/login"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Open Estate Management</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <PWAInstallButton variant="subtle" />
              </div>

              <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-200 pt-6">
                <div>
                  <dt className="text-xs text-slate-500">Portal Isolation</dt>
                  <dd className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                    3 Dedicated Routes
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Property Model</dt>
                  <dd className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                    7-Level Hierarchy
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Stage 1 Devices</dt>
                  <dd className="mt-1 font-display text-xl font-semibold text-slate-900">
                    Simulated Only
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full overflow-hidden rounded-xl border border-slate-200 bg-white">
                <SafeImage
                  src="/src/assets/images/portal_smartlock_hardware_1796647279073.jpg"
                  alt="Mavada SmartLock architectural door hardware concept"
                  className="h-72 w-full object-cover lg:h-full"
                />
              </div>
            </div>
          </div>
        </section>

        <section id="portals" className="border-t border-slate-200 bg-white py-14">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                Select an Access Portal
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Each portal operates with distinct authentication, branding, and route-level role
                enforcement.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-6">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#0A192F] text-white">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-xs font-medium text-slate-500">
                    Portal 1 · /admin/login
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">
                    Mavada Super Admin
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Platform-wide governance for Mavada Technologies: organisations, device
                    registry, command simulator, demo billing records, and security audit logs.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-200">
                  <Link
                    to="/admin/login"
                    className="inline-flex min-h-[44px] w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 transition-colors"
                  >
                    <span>Admin Login</span>
                    <ArrowRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  </Link>
                </div>
              </article>

              <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-6">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-700 text-white">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-xs font-medium text-slate-500">
                    Portal 2 · /management/login
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">
                    Landlord & Estate Management
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Multi-estate operations: buildings, floors, units, leases, staff permissions,
                    smart lock assignments, visitor passes, and security incidents.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-200">
                  <Link
                    to="/management/login"
                    className="inline-flex min-h-[44px] w-full items-center justify-between rounded-lg bg-[#0A192F] px-4 py-2 text-sm font-medium text-white hover:bg-[#112442] transition-colors"
                  >
                    <span>Management Login</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>

              <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-6">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-900 text-white">
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-xs font-medium text-slate-500">
                    Portal 3 · /tenant/login
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">
                    Tenant Mobile PWA
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Mobile-first resident portal for assigned smart locks, verified command status,
                    temporary visitor PINs, household profiles, and maintenance requests.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-200">
                  <Link
                    to="/tenant/login"
                    className="inline-flex min-h-[44px] w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 transition-colors"
                  >
                    <span>Tenant Login</span>
                    <ArrowRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 px-6 py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>Mavada SmartLock · Owned by Mavada Technologies · Developed by Imperial Enterprise</p>
          <p>Stage 1 Software MVP Foundation · Simulated Device Environment</p>
        </div>
      </footer>
    </div>
  );
};
