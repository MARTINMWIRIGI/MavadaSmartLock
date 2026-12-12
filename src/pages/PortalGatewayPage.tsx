import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Home,
  KeyRound,
  Layers,
  Lock,
  Menu,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { BrandMark, MavadaCorporateLogo } from '../components/common/BrandMark';
import { PortalCarousel } from '../components/gateway/PortalCarousel';
import { MAVADA_EASE, PageTransition } from '../components/motion/MotionPrimitives';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { PORTAL_FAQS } from '../lib/seo';

export const PortalGatewayPage: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <div className="min-h-screen bg-[#F2F7FF] text-[#111113] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#C9E0FF] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open portal navigation menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] text-[#0E148B] transition-colors hover:bg-[#DCEBFF] cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark size="sm" />
          </Link>
        </div>
      </header>

      {/* Slide-out Mavada Blue Hamburger Navigation Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-[#050B21]/65 backdrop-blur-xs"
              onClick={() => setMenuOpen(false)}
            />
            <motion.aside
              aria-label="Mavada SmartLock Gateway Navigation"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.24, ease: MAVADA_EASE }}
              className="relative z-10 flex w-80 max-w-[86vw] flex-col bg-gradient-to-b from-[#07102E] via-[#0B1B5E] to-[#0E148B] text-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/12 px-5 py-4">
                <div>
                  <BrandMark tone="light" size="sm" />
                  <p className="mt-1 text-[11px] font-semibold text-[#19AEFD]">
                    Access Portal Gateway
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-white hover:bg-white/15 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 space-y-2 overflow-y-auto px-3.5 py-5">
                <a
                  href="#portals"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[46px] items-center gap-3 rounded-xl border border-white/10 bg-white/6 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-white/14"
                >
                  <Layers className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                  <span>Select Portal</span>
                </a>
                <a
                  href="#platform"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[46px] items-center gap-3 rounded-xl border border-white/10 bg-white/6 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-white/14"
                >
                  <Home className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                  <span>Platform Overview</span>
                </a>

                <div className="my-3 border-t border-white/12 pt-3 space-y-2">
                  <p className="px-2 text-[11px] font-semibold text-[#19AEFD]">
                    Role-Isolated Portals
                  </p>
                  <Link
                    to="/admin/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[48px] items-center justify-between rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-white/16"
                  >
                    <span className="inline-flex items-center gap-3">
                      <ShieldCheck className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                      <span>Mavada Super Admin</span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/management/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[48px] items-center justify-between rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-white/16"
                  >
                    <span className="inline-flex items-center gap-3">
                      <Building2 className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                      <span>Estate Management</span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/tenant/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[48px] items-center justify-between rounded-xl border border-[#19AEFD]/45 bg-[#19AEFD]/20 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-[#19AEFD]/30"
                  >
                    <span className="inline-flex items-center gap-3">
                      <KeyRound className="h-4 w-4 text-[#03B624]" aria-hidden="true" />
                      <span>Tenant Access Portal</span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                  </Link>
                </div>
              </nav>

              <div className="border-t border-white/12 p-4 space-y-3">
                <PWAInstallButton variant="primary" />
                <p className="text-center text-[10px] font-medium text-sky-200/80">
                  Mavada SmartLock · By Mavada Technologies
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <main id="main-content" className="flex-1 flex flex-col">
      <PageTransition className="flex-1">
        {/* Hero Section */}
        <section
          aria-labelledby="hero-heading"
          className="relative overflow-hidden border-b border-[#C9E0FF] bg-gradient-to-b from-white via-[#F6FAFF] to-[#EAF3FF] mavada-arch-grid"
        >
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-18">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="flex flex-col justify-center lg:col-span-7">
                <div className="mb-6">
                  <MavadaCorporateLogo variant="card" />
                </div>

                <h1
                  id="hero-heading"
                  className="font-display text-3xl font-bold tracking-tight text-[#07102E] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]"
                  style={{ textWrap: 'balance' }}
                >
                  Smarter Access. Safer Properties.
                </h1>

                <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-700 sm:text-lg">
                  One intelligent platform to manage property access, smart locks, visitors and
                  security across residential and commercial properties.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <a
                    href="#portals"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#0E148B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#132795] whitespace-nowrap shrink-0"
                  >
                    <span>Explore Portal Carousel</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <Link
                    to="/management/login"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#B6D8FF] bg-white px-5 py-2.5 text-sm font-semibold text-[#0E148B] transition-colors hover:bg-[#EFF6FF] whitespace-nowrap shrink-0"
                  >
                    <Building2 className="h-4 w-4 text-[#0E148B]" aria-hidden="true" />
                    <span>Estate Management</span>
                  </Link>
                  <PWAInstallButton variant="subtle" />
                </div>

                <dl className="mt-10 grid grid-cols-1 gap-4 border-t border-[#C9E0FF] pt-7 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#C9E0FF] bg-white/90 p-3.5 shadow-2xs">
                    <dt className="text-xs font-medium text-[#0E148B]/75">Isolated Workspaces</dt>
                    <dd className="mt-1 font-display text-base font-bold text-[#07102E]">
                      3 Role-Locked Portals
                    </dd>
                  </div>
                  <div className="rounded-xl border border-[#C9E0FF] bg-white/90 p-3.5 shadow-2xs">
                    <dt className="text-xs font-medium text-[#0E148B]/75">Access Architecture</dt>
                    <dd className="mt-1 font-display text-base font-bold text-[#07102E]">
                      Estate to Unit Control
                    </dd>
                  </div>
                  <div className="rounded-xl border border-[#B5ECC0] bg-[#F2FBF4] p-3.5 shadow-2xs">
                    <dt className="text-xs font-medium text-[#048A1A]">Command Integrity</dt>
                    <dd className="mt-1 font-display text-base font-bold text-[#048A1A]">
                      Verified Lock Telemetry
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Featured Mavada Technologies Brand & Product Showcase Card */}
              <div className="lg:col-span-5 flex items-center">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.08, ease: MAVADA_EASE }}
                  className="w-full overflow-hidden rounded-2xl border border-[#19AEFD]/40 bg-gradient-to-br from-[#07102E] via-[#0B1C5F] to-[#0E148B] p-6 text-white shadow-xl mavada-navy-grid"
                >
                  <div className="flex items-center justify-between gap-4 border-b border-white/12 pb-4">
                    <BrandMark tone="light" size="sm" />
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#19AEFD]">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Access Platform</span>
                    </span>
                  </div>

                  {/* Featured Logo Centerpiece Image */}
                  <div className="my-5 flex justify-center">
                    <div className="w-full max-w-[260px] rounded-2xl border-2 border-[#19AEFD]/45 bg-white p-4 shadow-[0_18px_36px_-12px_rgba(25,174,253,0.4)]">
                      <img
                        src="/assets/aistudio/images__1__e2670960.jpeg"
                        alt="Mavada Technologies official logo for Mavada SmartLock access control"
                        width={160}
                        height={160}
                        referrerPolicy="no-referrer"
                        className="mx-auto h-40 w-40 object-contain"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-white/12 pt-4 text-xs">
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/8 px-4 py-3">
                      <div>
                        <p className="font-semibold text-white">Main Estate Gatehouse</p>
                        <p className="text-[11px] text-sky-100/80">
                          Perimeter gate controller · Security interlock
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#03B624]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Verified</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/8 px-4 py-3">
                      <div>
                        <p className="font-semibold text-white">Apartment Unit SmartLock</p>
                        <p className="text-[11px] text-sky-100/80">
                          Resident unlock &amp; temporary visitor PINs
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#19AEFD]">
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
        <section id="portals" aria-labelledby="portals-heading" className="py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-8 max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-[#0E148B]">
                Dedicated Role-Based Portals
              </p>
              <h2
                id="portals-heading"
                className="mt-2 font-display text-2xl font-bold tracking-tight text-[#07102E] sm:text-3xl"
              >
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

        {/* Platform Capabilities Overview in Blue Cards */}
        <section
          id="platform"
          aria-labelledby="platform-heading"
          className="border-t border-[#C9E0FF] bg-white py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-8 max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-[#0E148B]">
                Smart Property Security Across Kenya &amp; East Africa
              </p>
              <h2
                id="platform-heading"
                className="mt-2 font-display text-2xl font-bold tracking-tight text-[#07102E]"
              >
                Built for Modern Homes, Estates &amp; Commercial Properties
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <article className="rounded-2xl border border-[#C9E0FF] bg-gradient-to-br from-[#F7FBFF] to-[#EAF3FF] p-6 shadow-2xs">
                <p className="font-mono text-xs font-bold text-[#0E148B]">01</p>
                <h3 className="mt-2 font-display text-base font-bold text-[#07102E]">
                  Structured Property Hierarchy
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                  Organise portfolios cleanly across organisations, estates, blocks, floors, units,
                  and individual smart access points.
                </p>
              </article>
              <article className="rounded-2xl border border-[#C9E0FF] bg-gradient-to-br from-[#F7FBFF] to-[#EAF3FF] p-6 shadow-2xs">
                <p className="font-mono text-xs font-bold text-[#048A1A]">02</p>
                <h3 className="mt-2 font-display text-base font-bold text-[#07102E]">
                  Verified Lock Commands
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                  Every remote unlock separates command submission, device acknowledgement, and
                  physical confirmation with full audit logging.
                </p>
              </article>
              <article className="rounded-2xl border border-[#C9E0FF] bg-gradient-to-br from-[#F7FBFF] to-[#EAF3FF] p-6 shadow-2xs">
                <p className="font-mono text-xs font-bold text-[#0E148B]">03</p>
                <h3 className="mt-2 font-display text-base font-bold text-[#07102E]">
                  Mobile-First Resident &amp; Gate Control
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                  Built as an installable PWA for residents, estate managers, caretakers, and gate
                  security officers on Android and iPhone devices.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Frequently Asked Questions matching Schema.org FAQPage */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="border-t border-[#C9E0FF] bg-[#F2F7FF] py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-8 max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-[#0E148B]">
                Platform Questions
              </p>
              <h2
                id="faq-heading"
                className="mt-2 font-display text-2xl font-bold tracking-tight text-[#07102E]"
              >
                Frequently Asked Questions
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {PORTAL_FAQS.map((item) => (
                <article
                  key={item.question}
                  className="rounded-2xl border border-[#C9E0FF] bg-white p-6 shadow-2xs"
                >
                  <h3 className="font-display text-base font-bold text-[#07102E]">
                    {item.question}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">{item.answer}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </PageTransition>
      </main>

      <footer className="border-t border-[#C9E0FF] bg-white px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <MavadaCorporateLogo />
          <nav
            aria-label="Footer portal links"
            className="flex flex-wrap items-center gap-6 text-xs font-semibold text-[#0E148B]"
          >
            <Link to="/admin/login" className="hover:underline">
              Super Admin
            </Link>
            <Link to="/management/login" className="hover:underline">
              Management Portal
            </Link>
            <Link to="/tenant/login" className="hover:underline">
              Tenant Access
            </Link>
          </nav>
          <p className="text-xs text-slate-500">
            Mavada SmartLock · By Mavada Technologies
          </p>
        </div>
      </footer>
    </div>
  );
};
