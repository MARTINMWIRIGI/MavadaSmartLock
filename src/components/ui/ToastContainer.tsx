import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { NotificationTone, useNotification } from '../../context/NotificationContext';

const TONE_STYLES: Record<
  NotificationTone,
  { container: string; iconColor: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  info: {
    container: 'border-blue-200 bg-white text-slate-900',
    iconColor: 'text-blue-700',
    Icon: Info,
  },
  success: {
    container: 'border-emerald-200 bg-white text-slate-900',
    iconColor: 'text-emerald-700',
    Icon: CheckCircle2,
  },
  warning: {
    container: 'border-amber-300 bg-amber-50 text-amber-950',
    iconColor: 'text-amber-700',
    Icon: AlertTriangle,
  },
  alert: {
    container: 'border-red-300 bg-red-50 text-red-950',
    iconColor: 'text-red-700',
    Icon: ShieldAlert,
  },
};

export const ToastContainer: React.FC = () => {
  const { items, dismiss } = useNotification();

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 md:bottom-5"
    >
      {items.map((item) => {
        const style = TONE_STYLES[item.tone];
        const Icon = style.Icon;
        return (
          <div
            key={item.id}
            role="status"
            className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${style.container}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">{item.title}</p>
              {item.message && (
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{item.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

interface InlineNoticeProps {
  tone: NotificationTone;
  title: string;
  message: string;
}

export const InlineNotice: React.FC<InlineNoticeProps> = ({ tone, title, message }) => {
  const style = TONE_STYLES[tone];
  const Icon = style.Icon;
  return (
    <div role="note" className={`flex items-start gap-3 rounded-xl border p-4 ${style.container}`}>
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} aria-hidden="true" />
      <div className="text-xs">
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-slate-600 leading-relaxed">{message}</p>
      </div>
    </div>
  );
};
