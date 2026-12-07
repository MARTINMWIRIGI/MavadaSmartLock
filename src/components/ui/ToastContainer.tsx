import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { NotificationTone, useNotification } from '../../context/NotificationContext';
import { MAVADA_EASE } from '../motion/MotionPrimitives';

const TONE_STYLES: Record<
  NotificationTone,
  { container: string; iconColor: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  info: {
    container: 'border-slate-200 bg-white text-[#111113]',
    iconColor: 'text-[#0E148B]',
    Icon: Info,
  },
  success: {
    container: 'border-[#03B624]/30 bg-white text-[#111113]',
    iconColor: 'text-[#048A1A]',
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

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 md:bottom-5"
    >
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const style = TONE_STYLES[item.tone];
          const Icon = style.Icon;
          return (
            <motion.div
              key={item.id}
              role="status"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.2, ease: MAVADA_EASE }}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${style.container}`}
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
                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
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
