import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

export const MAVADA_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const PageTransition: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.24, ease: MAVADA_EASE }}
    className={className}
  >
    {children}
  </motion.div>
);

export const TabContentTransition: React.FC<{
  tabKey: string;
  children: React.ReactNode;
  className?: string;
}> = ({ tabKey, children, className = '' }) => (
  <AnimatePresence mode="wait" initial={false}>
    <motion.div
      key={tabKey}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.18, ease: MAVADA_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  </AnimatePresence>
);

export const StaggerGrid: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <motion.div
    initial="hidden"
    animate="visible"
    variants={{
      hidden: {},
      visible: {
        transition: {
          staggerChildren: 0.045,
        },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 10 },
      visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.24, ease: MAVADA_EASE },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div
    aria-hidden="true"
    className={`animate-pulse rounded-md bg-slate-200/80 ${className}`}
  />
);

export const DashboardLoadingSkeleton: React.FC<{ message?: string }> = ({
  message = 'Synchronising workspace...',
}) => (
  <div
    role="status"
    aria-live="polite"
    className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
  >
    <div className="flex items-center justify-between gap-4">
      <p className="text-xs font-medium text-slate-600">{message}</p>
      <SkeletonBlock className="h-3 w-24" />
    </div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <SkeletonBlock className="h-14 w-full rounded-lg" />
      <SkeletonBlock className="h-14 w-full rounded-lg" />
      <SkeletonBlock className="h-14 w-full rounded-lg" />
    </div>
  </div>
);

export const SmartLockArchitecturalGraphic: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 400 280"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Subtle concentric security arcs */}
    <circle cx="200" cy="140" r="118" stroke="#19AEFD" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="4 6" />
    <circle cx="200" cy="140" r="88" stroke="#0E148B" strokeOpacity="0.22" strokeWidth="1" />
    {/* Architectural door/gate panel frame */}
    <rect x="116" y="34" width="168" height="212" rx="18" fill="#07102E" stroke="#19AEFD" strokeOpacity="0.35" strokeWidth="1.5" />
    <rect x="132" y="50" width="136" height="180" rx="12" fill="#0C1A4B" />
    {/* Mavada M-inspired top accent bar */}
    <path d="M150 76L200 102L250 76" stroke="#19AEFD" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    {/* Lock body */}
    <rect x="166" y="128" width="68" height="62" rx="12" fill="#FFFFFF" />
    <path
      d="M182 128V112C182 102.06 190.06 94 200 94C209.94 94 218 102.06 218 112V128"
      stroke="#19AEFD"
      strokeWidth="5"
      strokeLinecap="round"
    />
    {/* Keyhole + Mavada green verified indicator */}
    <circle cx="200" cy="154" r="6" fill="#07102E" />
    <rect x="197.5" y="157" width="5" height="14" rx="2.5" fill="#07102E" />
    <circle cx="236" cy="198" r="14" fill="#03B624" />
    <path d="M230.5 198L234.5 202L242 194" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
