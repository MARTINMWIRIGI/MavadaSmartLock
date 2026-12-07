import React from 'react';
import { Info } from 'lucide-react';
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
      className="flex items-start gap-2.5 border-b border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-slate-700"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
      <p className="leading-relaxed">
        <span className="font-semibold text-slate-900">
          {supabaseEnabled
            ? 'SIMULATED HARDWARE MODE:'
            : 'SIMULATED HARDWARE · DEMO FALLBACK:'}
        </span>{' '}
        {supabaseEnabled
          ? 'Supabase Auth & PostgreSQL RLS active. Hardware telemetry and smart lock controls remain simulated.'
          : compact
          ? 'Configure Supabase env vars to activate live auth & PostgreSQL persistence. Currently running in Stage 2 UI preview with simulated data.'
          : `${STAGE_1_NOTICE} Configure Supabase environment secrets to connect live persistence.`}
      </p>
    </div>
  );
};
