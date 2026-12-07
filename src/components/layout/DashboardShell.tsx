import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, LogOut, Menu, X } from 'lucide-react';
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
  const [collapsed, setCollapsed] = useState(false);

  const currentTabTitle =
    navItems.find((item) => item.id === activeTab)?.label ?? navItems[0]?.label ?? 'Overview';

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#111113] flex">
      {/* Desktop Navy Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col bg-[#07102E] text-slate-200 transition-[width] duration-200 ease-out lg:flex ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-4">
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#0C1A4B] text-[#19AEFD] transition-colors hover:bg-[#132795]/60 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <>
              <div className="min-w-0">
                <BrandMark tone="light" size="sm" />
                <p className="mt-1.5 truncate text-[11px] font-medium text-[#19AEFD]">
                  {portalLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                aria-label="Collapse sidebar"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {!collapsed && sidebarSlot && (
          <div className="border-b border-white/10 px-4 py-3">{sidebarSlot}</div>
        )}

        <nav
          aria-label={`${portalLabel} navigation`}
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={collapsed ? item.label : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`relative flex w-full min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  collapsed ? 'justify-center' : ''
                } ${active ? 'text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}
              >
                {active && (
                  <motion.span
                    layoutId={navLayoutId}
                    transition={{ duration: 0.22, ease: MAVADA_EASE }}
                    className="absolute inset-0 rounded-xl bg-[#0E148B] ring-1 ring-[#19AEFD]/35"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 shrink-0 ${
                    active ? 'text-[#19AEFD]' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3.5">
          {!collapsed && (
            <div className="mb-3 px-1">
              <p className="truncate text-xs font-semibold text-white">{userFullName}</p>
              <p className="truncate text-[11px] text-slate-400">{userEmail}</p>
            </div>
          )}
          <button
            type="button"
            title={collapsed ? 'Sign Out' : undefined}
            onClick={onSignOut}
            className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Sign Out</span>}
          </button>
          {!collapsed && (
            <p className="mt-3 text-center text-[10px] font-medium tracking-wide text-slate-400">
              By Mavada Technologies
            </p>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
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
              className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#07102E] text-slate-200 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                <div>
                  <BrandMark tone="light" size="sm" />
                  <p className="mt-1 text-[11px] font-medium text-[#19AEFD]">{portalLabel}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {sidebarSlot && (
                <div className="border-b border-white/10 px-4 py-3">{sidebarSlot}</div>
              )}

              <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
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
                      className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[#0E148B] text-white ring-1 ring-[#19AEFD]/35'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[#19AEFD]' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="border-t border-white/10 p-4">
                <p className="truncate text-xs font-semibold text-white">{userFullName}</p>
                <p className="mb-3 truncate text-[11px] text-slate-400">{userEmail}</p>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 text-xs font-medium text-white"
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
        <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#111113] hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-500">
                  {breadcrumbPrefix} / {currentTabTitle}
                </p>
                <h1 className="truncate font-display text-lg font-bold tracking-tight text-[#111113]">
                  {currentTabTitle}
                </h1>
              </div>
            </div>

            {headerActions && (
              <div className="flex items-center gap-2 shrink-0">{headerActions}</div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-6xl">
            <TabContentTransition tabKey={activeTab} className="space-y-6">
              {children}
            </TabContentTransition>
          </div>
        </main>
      </div>
    </div>
  );
};
