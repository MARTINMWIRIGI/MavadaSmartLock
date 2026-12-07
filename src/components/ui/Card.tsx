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
      : 'text-[#111113]';

  const iconBg =
    tone === 'alert'
      ? 'bg-red-50 text-red-700'
      : tone === 'accent'
      ? 'bg-[#0E148B]/8 text-[#0E148B]'
      : tone === 'success'
      ? 'bg-[#03B624]/10 text-[#048A1A]'
      : 'bg-slate-100 text-slate-700';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: MAVADA_EASE }}
      className="group rounded-xl border border-slate-200/90 bg-white p-5 transition-all duration-200 hover:border-slate-300 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {Icon && (
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105 ${iconBg}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className={`mt-2.5 font-display text-2xl font-bold tracking-tight tabular-nums ${valueColor}`}>
        {value}
      </p>
      {detail && <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{detail}</p>}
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
    <section className={`rounded-xl border border-slate-200/90 bg-white shadow-2xs ${className}`}>
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-base font-semibold tracking-tight text-[#111113]">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </section>
  );
};
