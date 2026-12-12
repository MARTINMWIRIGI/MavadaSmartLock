import React, { useMemo, useState } from 'react';
import { CheckCircle2, History, Lock, ShieldAlert, Unlock } from 'lucide-react';
import {
  formatFriendlyActivityDescription,
  type TenantCopy,
  type TenantLanguage,
} from '../../i18n/tenantCopy';
import type { VisitorAccessEvent } from '../../types/portal';

type DateFilter = 'all' | 'today' | 'yesterday' | 'earlier';
type PersonFilter = 'all' | 'Tenant' | 'Visitor';

interface TenantActivityViewProps {
  lang: TenantLanguage;
  copy: TenantCopy;
  accessHistory: VisitorAccessEvent[];
}

function getLocalDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function extractEventDateKey(occurredAt: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(occurredAt)) {
    return occurredAt.slice(0, 10);
  }
  const parsed = new Date(occurredAt);
  if (!Number.isNaN(parsed.getTime())) {
    return getLocalDateKey(parsed);
  }
  return '';
}

export const TenantActivityView: React.FC<TenantActivityViewProps> = ({
  lang,
  copy,
  accessHistory,
}) => {
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [personFilter, setPersonFilter] = useState<PersonFilter>('all');

  const todayKey = getLocalDateKey(new Date());
  const yesterdayKey = getLocalDateKey(new Date(Date.now() - 24 * 60 * 60 * 1000));

  const filteredEvents = useMemo(() => {
    return accessHistory.filter((evt) => {
      if (personFilter !== 'all' && evt.actorType !== personFilter) {
        return false;
      }
      if (dateFilter === 'all') return true;

      const evtDate = extractEventDateKey(evt.occurredAt);
      if (dateFilter === 'today') return evtDate === todayKey;
      if (dateFilter === 'yesterday') return evtDate === yesterdayKey;
      return Boolean(evtDate) && evtDate < yesterdayKey;
    });
  }, [accessHistory, dateFilter, personFilter, todayKey, yesterdayKey]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#C9E0FF] bg-white p-5 shadow-sm">
        <h1 className="font-display text-xl font-bold text-[#07102E]">{copy.activity.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{copy.activity.subtitle}</p>

        {/* Date Filter Buttons */}
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ['all', copy.activity.filterAll],
              ['today', copy.activity.filterToday],
              ['yesterday', copy.activity.filterYesterday],
              ['earlier', copy.activity.filterEarlier],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setDateFilter(key)}
              className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                dateFilter === key
                  ? 'bg-[#0E148B] text-white shadow-xs'
                  : 'border border-[#C9E0FF] bg-[#EFF6FF] text-[#0E148B] hover:bg-[#DCEBFF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Person Filter Buttons */}
        <div className="mt-2.5 flex flex-wrap gap-2">
          {(
            [
              ['all', copy.activity.personAll],
              ['Tenant', copy.activity.personMe],
              ['Visitor', copy.activity.personVisitors],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPersonFilter(key)}
              className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                personFilter === key
                  ? 'border border-[#19AEFD]/60 bg-[#DCEBFF] text-[#0E148B]'
                  : 'border border-[#C9E0FF] bg-white text-slate-600 hover:bg-[#F4F9FF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Access Timeline */}
      <section className="rounded-2xl border border-[#C9E0FF] bg-white shadow-sm">
        {accessHistory.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#0E148B]">
              <History className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-base font-semibold text-[#07102E]">
              {copy.activity.emptyTitle}
            </h2>
            <p className="mx-auto max-w-sm text-sm text-slate-500">{copy.activity.emptyBody}</p>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#0E148B]">
              <History className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-base font-semibold text-[#07102E]">
              {copy.activity.emptyTitle}
            </h2>
            <p className="mx-auto max-w-sm text-sm text-slate-500">
              {copy.activity.emptyFilteredBody}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E3EEFF]">
            {filteredEvents.map((evt) => {
              const friendly = formatFriendlyActivityDescription(evt.outcome, evt.actorName, lang);
              const isLocked = evt.outcome.toLowerCase().includes('locked') && !evt.outcome.toLowerCase().includes('unlocked');
              const isUnlocked = evt.outcome.toLowerCase().includes('unlocked');

              return (
                <div
                  key={evt.id}
                  className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        friendly.isDenied
                          ? 'bg-red-50 text-red-700'
                          : isLocked
                          ? 'bg-[#EFF6FF] text-[#0E148B]'
                          : 'bg-[#E9F9EC] text-[#048A1A]'
                      }`}
                    >
                      {friendly.isDenied ? (
                        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                      ) : isLocked ? (
                        <Lock className="h-5 w-5" aria-hidden="true" />
                      ) : isUnlocked ? (
                        <Unlock className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#07102E]">{friendly.headline}</p>
                      <p className="mt-0.5 text-xs text-slate-600">{evt.accessPointName}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{evt.method}</p>
                    </div>
                  </div>
                  <div className="pl-13 sm:pl-0 sm:text-right shrink-0">
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {evt.occurredAt.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
