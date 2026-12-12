import React from 'react';
import { motion } from 'motion/react';
import { MAVADA_EASE } from '../motion/MotionPrimitives';

interface MetricCardProps {
  label: string;
  value: string | number;
  detail?: string;
  tone?: 'default' | 'alert' | 'accent' | 'success';
  icon?: React.ComponentType<{ className?: string }>;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  detail,
  tone = 'default',
  icon: Icon,
}) => {
  const valueColor =
    tone === 'alert'
      ? 'text-red-700'
      : tone === 'accent'
      ? 'text-[#0E148B]'
      : tone === 'success'
      ? 'text-[#048A1A]'
      : 'text-[#07102E]';

  const iconBg =
    tone === 'alert'
      ? 'bg-red-50 text-red-700'
      : tone === 'accent'
      ? 'bg-[#E6F4FF] text-[#0E148B]'
      : tone === 'success'
      ? 'bg-[#E9F9EC] text-[#048A1A]'
      : 'bg-[#EFF6FF] text-[#0E148B]';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: MAVADA_EASE }}
      className="group rounded-2xl border border-[#C9E0FF] bg-white p-5 shadow-[0_6px_18px_-12px_rgba(14,20,139,0.16)] transition-all duration-200 hover:border-[#7BB8FF] hover:shadow-[0_12px_26px_-14px_rgba(14,20,139,0.25)]"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold text-[#0E148B]/75">{label}</p>
        {Icon && (
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${iconBg}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className={`mt-2.5 font-display text-2xl font-bold tracking-tight tabular-nums ${valueColor}`}>
        {value}
      </p>
      {detail && <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{detail}</p>}
    </motion.div>
  );
};

interface SectionCardProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  noPadding?: boolean;
  className?: string;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  description,
  action,
  children,
  noPadding = false,
  className = '',
}) => {
  return (
    <section
      className={`rounded-2xl border border-[#C9E0FF] bg-white shadow-[0_8px_24px_-16px_rgba(14,20,139,0.16)] ${className}`}
    >
      <div className="flex flex-col justify-between gap-3 rounded-t-2xl border-b border-[#E3EEFF] bg-[#F6FAFF]/80 px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-base font-bold tracking-tight text-[#07102E]">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-xs text-slate-600">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </section>
  );
};
