import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, PanInfo } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Cpu,
  KeyRound,
  Layers,
  LockOpen,
  Pause,
  Play,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import { MAVADA_EASE } from '../motion/MotionPrimitives';

export interface CarouselPortalItem {
  id: 'admin' | 'management' | 'tenant';
  indexLabel: string;
  kicker: string;
  title: string;
  description: string;
  ctaLabel: string;
  to: string;
  highlights: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const PORTALS: CarouselPortalItem[] = [
  {
    id: 'admin',
    indexLabel: '01',
    kicker: 'Platform Governance',
    title: 'Mavada Super Admin',
    description:
      'Manage the entire Mavada SmartLock platform, customers, devices, subscriptions and system operations.',
    ctaLabel: 'Access Super Admin',
    to: '/admin/login',
    highlights: ['Multi-Org Provisioning', 'Device Fleet & Simulator', 'Subscriptions & Audit'],
    icon: ShieldCheck,
  },
  {
    id: 'management',
    indexLabel: '02',
    kicker: 'Estate Operations',
    title: 'Landlord & Estate Management',
    description:
      'Manage properties, buildings, apartments, tenants, visitors, smart locks and estate security.',
    ctaLabel: 'Access Management Portal',
    to: '/management/login',
    highlights: ['Estates, Blocks & Units', 'Tenants & Staff Roles', 'Gates & Incident Response'],
    icon: Building2,
  },
  {
    id: 'tenant',
    indexLabel: '03',
    kicker: 'Resident Mobile PWA',
    title: 'Tenant Access',
    description:
      'Manage your smart access, invite visitors, manage household members and view your access activity.',
    ctaLabel: 'Access Tenant Portal',
    to: '/tenant/login',
    highlights: ['Authorised Door Locks', 'Instant Visitor PINs', 'Household & Activity'],
    icon: KeyRound,
  },
];

const PortalVisualPreview: React.FC<{ portalId: CarouselPortalItem['id']; isActive: boolean }> = ({
  portalId,
  isActive,
}) => {
  if (portalId === 'admin') {
    return (
      <div className="rounded-xl border border-[#B5DAFF] bg-white/85 p-3.5 shadow-2xs backdrop-blur-xs">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#0E148B]">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5 text-[#19AEFD]" aria-hidden="true" />
            <span>Global Platform Console</span>
          </span>
          <span className="font-mono text-[#048A1A]">RLS Verified</span>
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-[#EAF4FF] px-2 py-2">
            <p className="font-mono text-xs font-bold text-[#07102E] tabular-nums">9 Roles</p>
            <p className="text-[10px] text-slate-600">RBAC</p>
          </div>
          <div className="rounded-lg bg-[#EAF4FF] px-2 py-2">
            <p className="font-mono text-xs font-bold text-[#0E148B] tabular-nums">100%</p>
            <p className="text-[10px] text-slate-600">Audited</p>
          </div>
          <div className="rounded-lg bg-[#E9F9EC] px-2 py-2">
            <p className="font-mono text-xs font-bold text-[#048A1A] tabular-nums">Fleet</p>
            <p className="text-[10px] text-slate-600">Monitored</p>
          </div>
        </div>
      </div>
    );
  }

  if (portalId === 'management') {
    return (
      <div className="rounded-xl border border-[#B5DAFF] bg-white/85 p-3.5 shadow-2xs backdrop-blur-xs">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#0E148B]">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-[#19AEFD]" aria-hidden="true" />
            <span>Estate → Unit Access Tree</span>
          </span>
          <span className="font-mono text-[#048A1A]">Gate Active</span>
        </div>
        <div className="mt-2.5 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between rounded-lg bg-[#EAF4FF] px-2.5 py-1.5">
            <span className="font-medium text-[#07102E]">Main Gatehouse · Block B</span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#048A1A]">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Online
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-[#F2F8FF] px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <Users className="h-3 w-3 text-[#0E148B]" aria-hidden="true" />
              Tenants, Staff &amp; Visitors
            </span>
            <motion.span
              animate={isActive ? { opacity: [0.65, 1, 0.65] } : { opacity: 0.8 }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className="font-mono font-semibold text-[#0E148B]"
            >
              Synced
            </motion.span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#B5DAFF] bg-white/85 p-3.5 shadow-2xs backdrop-blur-xs">
      <div className="flex items-center justify-between text-[11px] font-semibold text-[#0E148B]">
        <span className="inline-flex items-center gap-1.5">
          <Smartphone className="h-3.5 w-3.5 text-[#19AEFD]" aria-hidden="true" />
          <span>Resident Smart Key</span>
        </span>
        <span className="font-mono text-[#048A1A]">Installable PWA</span>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-[#EAF4FF] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0E148B] text-white">
            <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] font-bold text-[#07102E]">Unit SmartLock</p>
            <p className="text-[10px] text-slate-600">Visitor PIN Ready</p>
          </div>
        </div>
        <span className="rounded-md bg-white px-2 py-1 font-mono text-[11px] font-bold text-[#0E148B] ring-1 ring-[#B5DAFF] tabular-nums">
          1-Tap
        </span>
      </div>
    </div>
  );
};

export const PortalCarousel: React.FC = () => {
  // Default to index 1 (Management) so Admin flanks left and Tenant flanks right
  const [activeIndex, setActiveIndex] = useState(1);
  const [isPaused, setIsPaused] = useState(false);

  const count = PORTALS.length;

  const goTo = useCallback(
    (index: number) => {
      setActiveIndex(((index % count) + count) % count);
    },
    [count]
  );

  const handleNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);
  const handlePrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPaused, count]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -50 || info.velocity.x < -300) {
      handleNext();
    } else if (info.offset.x > 50 || info.velocity.x > 300) {
      handlePrev();
    }
  };

  const getRelativeOffset = (index: number) => {
    let diff = index - activeIndex;
    if (diff > 1) diff -= count;
    if (diff < -1) diff += count;
    return diff; // -1 (left), 0 (center), +1 (right)
  };

  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-[#C2E2FF] bg-gradient-to-b from-[#EAF4FF] via-[#F2F8FF] to-[#DFEEFF] px-4 py-8 sm:px-8 sm:py-10"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleNext();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handlePrev();
        }
      }}
    >
      {/* Subtle architectural cyan radial highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[540px] -translate-x-1/2 rounded-full bg-[#19AEFD]/18 blur-3xl"
      />

      {/* Top Portal Selector Rail + Playback Control */}
      <div className="relative z-10 flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div
          role="tablist"
          aria-label="Select portal card"
          className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#BFE0FF] bg-white/80 p-1.5 backdrop-blur-sm shadow-2xs"
        >
          {PORTALS.map((portal, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={portal.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => goTo(idx)}
                className={`relative min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'text-white' : 'text-[#07102E] hover:text-[#0E148B]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="portal-carousel-tab"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[#0E148B] shadow-xs"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <span className="font-mono text-[11px] opacity-80">{portal.indexLabel}</span>
                  <span>
                    {portal.id === 'admin'
                      ? 'Super Admin'
                      : portal.id === 'management'
                      ? 'Management'
                      : 'Tenant Access'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Resume portal carousel rotation' : 'Pause portal carousel rotation'}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#BFE0FF] bg-white/85 px-3 text-xs font-medium text-[#07102E] transition-colors hover:bg-white cursor-pointer"
          >
            {isPaused ? (
              <>
                <Play className="h-3.5 w-3.5 text-[#0E148B]" aria-hidden="true" />
                <span>Resume</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5 text-[#0E148B]" aria-hidden="true" />
                <span>Auto</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous login portal"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#BFE0FF] bg-white/90 text-[#07102E] transition-all hover:bg-white hover:border-[#19AEFD] active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next login portal"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#BFE0FF] bg-white/90 text-[#07102E] transition-all hover:bg-white hover:border-[#19AEFD] active:scale-95 cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Desktop 3D Perspective Carousel Stage */}
      <div
        className="relative mx-auto mt-8 hidden h-[450px] max-w-5xl items-center justify-center md:flex"
        style={{ perspective: '1400px' }}
      >
        {PORTALS.map((portal, idx) => {
          const offset = getRelativeOffset(idx);
          const isActive = offset === 0;
          const Icon = portal.icon;

          const xShift = offset * 315;
          const rotateY = offset * -14;
          const scale = isActive ? 1 : 0.87;
          const opacity = isActive ? 1 : 0.78;
          const zIndex = isActive ? 20 : 10;

          return (
            <motion.article
              key={portal.id}
              onClick={() => {
                if (!isActive) goTo(idx);
              }}
              animate={{
                x: xShift,
                scale,
                rotateY,
                opacity,
                zIndex,
              }}
              transition={{
                type: 'spring',
                stiffness: 250,
                damping: 26,
              }}
              whileHover={
                isActive
                  ? { y: -4, transition: { duration: 0.18, ease: MAVADA_EASE } }
                  : { scale: 0.9, opacity: 0.95 }
              }
              style={{ transformStyle: 'preserve-3d' }}
              className={`absolute flex h-[415px] w-[390px] flex-col justify-between rounded-2xl border p-6 transition-shadow ${
                isActive
                  ? 'border-[#8ECAFF] bg-gradient-to-br from-[#F7FBFF] via-[#E8F4FF] to-[#D6ECFF] shadow-[0_24px_50px_-18px_rgba(14,20,139,0.28)]'
                  : 'cursor-pointer border-[#BFE0FF] bg-gradient-to-br from-[#F2F8FF] to-[#E2F0FF] shadow-md'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-[#07102E] text-white shadow-sm">
                    {isActive && (
                      <motion.span
                        aria-hidden="true"
                        animate={{ scale: [1, 1.18, 1], opacity: [0.35, 0, 0.35] }}
                        transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                        className="absolute inset-0 rounded-xl border border-[#19AEFD]"
                      />
                    )}
                    <Icon className="h-5 w-5 text-[#19AEFD]" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-xs font-bold text-[#0E148B]">
                    {portal.indexLabel} · {portal.kicker}
                  </span>
                </div>

                <h3 className="mt-4 font-display text-xl font-bold tracking-tight text-[#07102E]">
                  {portal.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {portal.description}
                </p>

                <div className="mt-4">
                  <PortalVisualPreview portalId={portal.id} isActive={isActive} />
                </div>
              </div>

              <div className="pt-3">
                {isActive ? (
                  <Link
                    to={portal.to}
                    className="group inline-flex min-h-[46px] w-full items-center justify-between rounded-xl bg-[#0E148B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#0A0F6E] active:scale-[0.99]"
                  >
                    <span>{portal.ctaLabel}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => goTo(idx)}
                    className="inline-flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[#9FCEFF] bg-white/80 px-4 py-2 text-xs font-semibold text-[#07102E] transition-colors hover:bg-white cursor-pointer"
                  >
                    <span>Preview {portal.title}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#0E148B]" aria-hidden="true" />
                  </button>
                )}
              </div>
            </motion.article>
          );
        })}
      </div>

      {/* Mobile Swipeable Carousel Deck */}
      <div className="relative mt-6 md:hidden">
        <motion.div
          key={PORTALS[activeIndex].id}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.2}
          onDragEnd={handleDragEnd}
          initial={{ opacity: 0, x: 24, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ duration: 0.24, ease: MAVADA_EASE }}
          className="flex flex-col justify-between rounded-2xl border border-[#8ECAFF] bg-gradient-to-br from-[#F7FBFF] via-[#E8F4FF] to-[#D6ECFF] p-5 shadow-lg touch-pan-y"
        >
          {(() => {
            const portal = PORTALS[activeIndex];
            const Icon = portal.icon;
            return (
              <>
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#07102E] text-white">
                      <Icon className="h-5 w-5 text-[#19AEFD]" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-xs font-bold text-[#0E148B]">
                      {portal.indexLabel} · {portal.kicker}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-xl font-bold tracking-tight text-[#07102E]">
                    {portal.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {portal.description}
                  </p>

                  <div className="mt-4">
                    <PortalVisualPreview portalId={portal.id} isActive={true} />
                  </div>

                  <p className="mt-3 text-[11px] font-medium text-slate-600">
                    {portal.highlights.join(' · ')}
                  </p>
                </div>

                <div className="mt-5 border-t border-[#BFE0FF] pt-4">
                  <Link
                    to={portal.to}
                    className="inline-flex min-h-[48px] w-full items-center justify-between rounded-xl bg-[#0E148B] px-4 py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.99]"
                  >
                    <span>{portal.ctaLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </>
            );
          })()}
        </motion.div>

        <p className="mt-3 text-center text-[11px] font-medium text-slate-600">
          Swipe card left or right to switch portals
        </p>
      </div>

      {/* Bottom Indicator Dots & Quick Direct Links */}
      <div className="relative z-10 mt-6 flex flex-col items-center justify-between gap-4 border-t border-[#C5E3FF] pt-5 sm:flex-row">
        <div className="flex items-center gap-2" aria-label="Portal slide indicators">
          {PORTALS.map((portal, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={portal.id}
                type="button"
                onClick={() => goTo(idx)}
                aria-label={`Show ${portal.title}`}
                className="flex h-8 items-center px-1 cursor-pointer"
              >
                <motion.span
                  animate={{
                    width: active ? 28 : 8,
                    backgroundColor: active ? '#0E148B' : '#93C5FD',
                  }}
                  transition={{ duration: 0.22, ease: MAVADA_EASE }}
                  className="block h-2 rounded-full"
                />
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-[#0E148B]">
          {PORTALS.map((portal) => (
            <Link
              key={portal.id}
              to={portal.to}
              className="hover:underline whitespace-nowrap"
            >
              {portal.ctaLabel} →
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};
