import React from 'react';
import { Check, Lock, ShieldAlert, Unlock, WifiOff } from 'lucide-react';

export type SmartLockVisualState =
  | 'locked'
  | 'unlocked'
  | 'unlocking'
  | 'locking'
  | 'offline'
  | 'interlock';

interface SmartLockVisualProps {
  state: SmartLockVisualState;
}

export const SmartLockVisual: React.FC<SmartLockVisualProps> = ({ state }) => {
  const isProcessing = state === 'unlocking' || state === 'locking';
  const isUnlocked = state === 'unlocked';
  const isOffline = state === 'offline';
  const isInterlock = state === 'interlock';

  const outerRingClass = isUnlocked
    ? 'border-emerald-200 bg-emerald-50/70'
    : isOffline
    ? 'border-red-200 bg-red-50/70'
    : isInterlock
    ? 'border-amber-200 bg-amber-50/70'
    : isProcessing
    ? 'border-sky-300 bg-sky-50/80'
    : 'border-slate-200 bg-slate-50/90';

  const doorBodyClass = isUnlocked
    ? 'bg-emerald-700 border-emerald-600'
    : isOffline
    ? 'bg-slate-600 border-slate-500'
    : isInterlock
    ? 'bg-amber-700 border-amber-600'
    : 'bg-[#0A192F] border-[#1B365D]';

  return (
    <div className="relative mx-auto flex h-44 w-44 items-center justify-center select-none">
      {/* Soft progress ring while communicating with backend */}
      {isProcessing && (
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-4 border-sky-200 border-t-sky-600 animate-spin"
        />
      )}

      {/* Outer Halo Circle */}
      <div
        className={`flex h-40 w-40 items-center justify-center rounded-full border-2 transition-colors duration-200 ${outerRingClass}`}
      >
        {/* Smart Door & Lock Hardware Body */}
        <div
          className={`relative flex h-28 w-20 flex-col items-center justify-between rounded-2xl border-2 px-3 py-3 shadow-sm transition-transform duration-200 ${doorBodyClass} ${
            isProcessing ? 'scale-[0.97]' : 'scale-100'
          }`}
        >
          {/* Top Keypad / Biometric Sensor Window */}
          <div className="flex w-full items-center justify-center">
            <div
              className={`h-8 w-8 rounded-xl flex items-center justify-center transition-colors duration-200 ${
                isUnlocked
                  ? 'bg-emerald-500/25 text-emerald-100'
                  : isOffline
                  ? 'bg-red-500/25 text-red-100'
                  : isInterlock
                  ? 'bg-amber-500/25 text-amber-100'
                  : 'bg-sky-400/20 text-sky-200'
              }`}
            >
              {isOffline ? (
                <WifiOff className="h-4 w-4" aria-hidden="true" />
              ) : isInterlock ? (
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              ) : isUnlocked ? (
                <Unlock className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
          </div>

          {/* Horizontal Door Handle Latch */}
          <div className="relative flex w-full items-center justify-end pr-1">
            <div
              className={`h-2 w-10 rounded-full bg-white/90 transition-transform duration-200 origin-right ${
                isUnlocked ? '-rotate-12' : 'rotate-0'
              }`}
            />
          </div>

          {/* Bottom Confirmation Dot / Keyhole */}
          <div className="flex items-center justify-center">
            {isUnlocked ? (
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-[#0A192F]">
                <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
              </span>
            ) : (
              <span className="h-2 w-2 rounded-full bg-white/35" />
            )}
          </div>

          {/* Animated Bolt Tongue extending when locked, retracting when unlocked */}
          <div
            aria-hidden="true"
            className={`absolute -right-2.5 top-1/2 -translate-y-1/2 h-3.5 rounded-r-md transition-all duration-200 ${
              isUnlocked
                ? 'w-0 opacity-0 bg-emerald-400'
                : isOffline
                ? 'w-2 opacity-60 bg-slate-400'
                : 'w-2.5 opacity-100 bg-sky-400'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
