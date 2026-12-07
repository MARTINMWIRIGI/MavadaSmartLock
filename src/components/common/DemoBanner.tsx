import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { STAGE_1_NOTICE } from '../../data/demoData';

interface DemoBannerProps {
  compact?: boolean;
}

export const DemoBanner: React.FC<DemoBannerProps> = ({ compact = false }) => {
  const { supabaseEnabled } = useAuth();

  return (
    <div
      role="note"
      className="flex items-center gap-2.5 border-b border-slate-200 bg-white px-4 py-2 text-xs text-slate-600 sm:px-6"
    >
      <ShieldCheck className="h-4 w-4 shrink-0 text-[#0E148B]" aria-hidden="true" />
      <p className="leading-relaxed">
        <span className="font-semibold text-[#111113]">
          {supabaseEnabled
            ? 'Simulated Hardware Environment:'
            : 'Simulated Hardware · Preview Mode:'}
        </span>{' '}
        {supabaseEnabled
          ? 'Supabase Auth and PostgreSQL Row Level Security are active. SmartLock telemetry remains simulated.'
          : compact
          ? 'Running with local demonstration data. Connect Supabase environment variables to enable live database persistence.'
          : `${STAGE_1_NOTICE} Configure Supabase environment variables to connect live persistence.`}
      </p>
    </div>
  );
};
