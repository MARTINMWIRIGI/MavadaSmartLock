import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  Smartphone,
} from 'lucide-react';
import { BrandMark, MavadaCorporateLogo } from '../components/common/BrandMark';
import { PortalCarousel } from '../components/gateway/PortalCarousel';
import {
  MAVADA_EASE,
  PageTransition,
  SmartLockArchitecturalGraphic,
} from '../components/motion/MotionPrimitives';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';

export const PortalGatewayPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#111113] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>

          <nav
            aria-label="Portal navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#platform"
              className="hover:text-[#0E148B] transition-colors whitespace-nowrap shrink-0"
            >
              Platform
            </a>
            <a
              href="#portals"
              className="hover:text-[#0E148B] transition-colors whitespace-nowrap shrink-0"
            >
              Portals
            </a>
            <Link
              to="/admin/login"
              className="hover:text-[#0E148B] transition-colors whitespace-nowrap shrink-0"
            >
              Super Admin
            </Link>
            <Link
              to="/management/login"
              className="hover:text-[#0E148B] transition-colors whitespace-nowrap shrink-0"
            >
              Management
            </Link>
            <Link
              to="/tenant/login"
              className="hover:text-[#0E148B] transition-colors whitespace-nowrap shrink-0"
            >
              Tenant App
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/tenant/login"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#07102E] px-4 py-2 text-sm font-medium text-white transition-all hover:bg-[#0C1A4B] whitespace-nowrap shrink-0"
            >
              <span>Sign In</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <PageTransition className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-200 bg-white mavada-arch-grid">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="flex flex-col justify-center lg:col-span-7">
                <div className="mb-6">
                  <MavadaCorporateLogo variant="card" />
                </div>

                <h1
                  className="font-display text-3xl font-bold tracking-tight text-[#111113] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]"
                  style={{ textWrap: 'balance' }}
                >
                  Smarter Access. Safer Properties.
                </h1>

                <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                  One intelligent platform to manage property access, smart locks, visitors and
                  security across residential and commercial properties.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <a
                    href="#portals"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#0E148B] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#0A0F6E] whitespace-nowrap shrink-0"
                  >
                    <span>Explore Portal Carousel</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <Link
                    to="/management/login"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-[#111113] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Building2 className="h-4 w-4 text-[#0E148B]" aria-hidden="true" />
                    <span>Estate Management</span>
                  </Link>
                  <PWAInstallButton variant="subtle" />
                </div>

                <dl className="mt-10 grid grid-cols-1 gap-5 border-t border-slate-200 pt-7 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Isolated Workspaces</dt>
                    <dd className="mt-1 font-display text-lg font-bold text-[#111113]">
                      3 Role-Locked Portals
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Access Architecture</dt>
                    <dd className="mt-1 font-display text-lg font-bold text-[#111113]">
                      Estate to Unit Control
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Command Integrity</dt>
                    <dd className="mt-1 font-display text-lg font-bold text-[#048A1A]">
                      Verified Lock Telemetry
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Architectural Product Preview Card */}
              <div className="lg:col-span-5 flex items-center">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.08, ease: MAVADA_EASE }}
                  className="w-full overflow-hidden rounded-2xl border border-[#0C1A4B] bg-[#07102E] p-6 text-white shadow-xl mavada-navy-grid"
                >
                  <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
                    <BrandMark tone="light" size="sm" />
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#19AEFD]">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Access Architecture</span>
                    </span>
                  </div>

                  <div className="my-4 flex justify-center">
                    <SmartLockArchitecturalGraphic className="h-44 w-full max-w-[300px]" />
                  </div>

                  <div className="space-y-2.5 border-t border-white/10 pt-4 text-xs">
                    <div className="flex items-center justify-between rounded-xl bg-[#0C1A4B]/90 px-4 py-3">
                      <div>
                        <p className="font-semibold text-white">Main Estate Gatehouse</p>
                        <p className="text-[11px] text-slate-300">
                          Perimeter gate controller · Security interlock
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 font-medium text-[#03B624]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Verified</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-[#0C1A4B]/90 px-4 py-3">
                      <div>
                        <p className="font-semibold text-white">Apartment Unit SmartLock</p>
                        <p className="text-[11px] text-slate-300">
                          Resident unlock &amp; temporary visitor PINs
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 font-medium text-[#19AEFD]">
                        <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Mobile Ready</span>
                      </span>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Light-Blue Portal Carousel Section */}
        <section id="portals" className="py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-8 max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-[#0E148B]">
                Dedicated Role-Based Portals
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#111113] sm:text-3xl">
                Select Your Access Portal
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Browse or swipe through our three dedicated login environments — each enforcing
                strict authentication, role boundaries, and organisation isolation.
              </p>
            </div>

            <PortalCarousel />
          </div>
        </section>

        {/* Platform Capabilities Overview */}
        <section id="platform" className="border-t border-slate-200 bg-white py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <div>
                <p className="font-mono text-xs font-semibold text-[#0E148B]">01</p>
                <h3 className="mt-2 font-display text-base font-bold text-[#111113]">
                  Structured Property Hierarchy
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Organise portfolios cleanly across organisations, estates, blocks, floors, units,
                  and individual smart access points.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs font-semibold text-[#048A1A]">02</p>
                <h3 className="mt-2 font-display text-base font-bold text-[#111113]">
                  Verified Lock Commands
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Every remote unlock separates command submission, device acknowledgement, and
                  physical confirmation with full audit logging.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs font-semibold text-[#0E148B]">03</p>
                <h3 className="mt-2 font-display text-base font-bold text-[#111113]">
                  Mobile-First Resident &amp; Gate Control
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Built as an installable PWA for residents, estate managers, caretakers, and gate
                  security officers on Android and iPhone devices.
                </p>
              </div>
            </div>
          </div>
        </section>
      </PageTransition>

      <footer className="border-t border-slate-200 bg-white px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <MavadaCorporateLogo />
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
            <Link to="/admin/login" className="hover:text-[#0E148B] transition-colors">
              Super Admin
            </Link>
            <Link to="/management/login" className="hover:text-[#0E148B] transition-colors">
              Management Portal
            </Link>
            <Link to="/tenant/login" className="hover:text-[#0E148B] transition-colors">
              Tenant Access
            </Link>
          </div>
          <p className="text-xs text-slate-500">
            Mavada SmartLock · By Mavada Technologies
          </p>
        </div>
      </footer>
    </div>
  );
};
