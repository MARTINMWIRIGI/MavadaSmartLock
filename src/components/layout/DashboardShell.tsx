import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LogOut, Menu, X } from 'lucide-react';
import { BrandMark } from '../common/BrandMark';
import { MAVADA_EASE, TabContentTransition } from '../motion/MotionPrimitives';

export interface DashboardNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DashboardShellProps {
  portalLabel: string;
  breadcrumbPrefix: string;
  navItems: DashboardNavItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  navLayoutId: string;
  userFullName?: string;
  userEmail?: string;
  onSignOut: () => void;
  sidebarSlot?: React.ReactNode;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  portalLabel,
  breadcrumbPrefix,
  navItems,
  activeTab,
  onSelectTab,
  navLayoutId,
  userFullName,
  userEmail,
  onSignOut,
  sidebarSlot,
  headerActions,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  const currentTabTitle =
    navItems.find((item) => item.id === activeTab)?.label ?? navItems[0]?.label ?? 'Overview';

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleHamburgerClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setDesktopSidebarOpen((prev) => !prev);
    } else {
      setMobileMenuOpen((prev) => !prev);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F7FF] text-[#111113] flex">
      {/* Desktop Blue Navigation Sidebar (toggled by Hamburger button) */}
      <aside
        className={`hidden shrink-0 flex-col bg-gradient-to-b from-[#07102E] via-[#0B1B5E] to-[#0E148B] text-slate-100 transition-[width] duration-200 ease-out lg:flex overflow-hidden ${
          desktopSidebarOpen ? 'w-68 border-r border-[#19AEFD]/25 shadow-lg' : 'w-0'
        }`}
      >
        <div className="w-68 flex h-full flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-white/12 px-4 py-4">
            <div className="min-w-0">
              <BrandMark tone="light" size="sm" />
              <p className="mt-1.5 truncate text-[11px] font-semibold text-[#19AEFD]">
                {portalLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDesktopSidebarOpen(false)}
              aria-label="Hide navigation menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-slate-200 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {sidebarSlot && (
            <div className="border-b border-white/12 px-4 py-3">{sidebarSlot}</div>
          )}

          <nav
            aria-label={`${portalLabel} navigation`}
            className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-white'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={navLayoutId}
                      transition={{ duration: 0.22, ease: MAVADA_EASE }}
                      className="absolute inset-0 rounded-xl bg-[#19AEFD]/20 ring-1 ring-[#19AEFD]/55"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-4 w-4 shrink-0 ${
                      active ? 'text-[#19AEFD]' : 'text-sky-200/80'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="relative z-10 truncate">{item.label}</span>
                  {active && (
                    <span
                      className="relative z-10 ml-auto h-2 w-2 rounded-full bg-[#03B624]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-white/12 p-3.5">
            <div className="mb-3 rounded-xl border border-white/12 bg-white/8 px-3 py-2.5">
              <p className="truncate text-xs font-semibold text-white">{userFullName}</p>
              <p className="truncate text-[11px] text-sky-200/80">{userEmail}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/18 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
            <p className="mt-3 text-center text-[10px] font-medium tracking-wide text-sky-200/75">
              By Mavada Technologies
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile & Tablet Hamburger Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-[#050B21]/65 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.24, ease: MAVADA_EASE }}
              className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-gradient-to-b from-[#07102E] via-[#0B1B5E] to-[#0E148B] text-slate-100 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/12 px-5 py-4">
                <div>
                  <BrandMark tone="light" size="sm" />
                  <p className="mt-1 text-[11px] font-semibold text-[#19AEFD]">{portalLabel}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-white hover:bg-white/15 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {sidebarSlot && (
                <div className="border-b border-white/12 px-4 py-3">{sidebarSlot}</div>
              )}

              <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#19AEFD]/22 text-white ring-1 ring-[#19AEFD]/55'
                          : 'text-slate-200 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[#19AEFD]' : 'text-sky-200/80'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                      {active && (
                        <span
                          className="ml-auto h-2 w-2 rounded-full bg-[#03B624]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="border-t border-white/12 p-4">
                <div className="mb-3 rounded-xl border border-white/12 bg-white/8 px-3 py-2.5">
                  <p className="truncate text-xs font-semibold text-white">{userFullName}</p>
                  <p className="truncate text-[11px] text-sky-200/80">{userEmail}</p>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 text-xs font-semibold text-white hover:bg-white/18 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-[#C9E0FF] bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleHamburgerClick}
              aria-label="Toggle navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] text-[#0E148B] transition-colors hover:bg-[#DCEBFF] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <BrandMark size="sm" />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-6xl">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#0E148B]/80">
                  {breadcrumbPrefix} / {currentTabTitle}
                </p>
                <h1 className="truncate font-display text-xl font-bold tracking-tight text-[#07102E]">
                  {currentTabTitle}
                </h1>
              </div>
              {headerActions && (
                <div className="flex items-center gap-2 shrink-0">{headerActions}</div>
              )}
            </div>
            <TabContentTransition tabKey={activeTab} className="space-y-6">
              {children}
            </TabContentTransition>
          </div>
        </main>
      </div>
    </div>
  );
};
