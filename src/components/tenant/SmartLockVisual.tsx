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
    ? 'border-[#03B624]/45 bg-[#ECFDF1]'
    : isOffline
    ? 'border-red-200 bg-red-50/75'
    : isInterlock
    ? 'border-amber-200 bg-amber-50/75'
    : isProcessing
    ? 'border-[#19AEFD] bg-[#E6F4FF]'
    : 'border-[#B6D8FF] bg-[#EFF6FF]';

  const doorBodyClass = isUnlocked
    ? 'bg-gradient-to-b from-[#04781A] to-[#03B624] border-[#03B624]'
    : isOffline
    ? 'bg-slate-600 border-slate-500'
    : isInterlock
    ? 'bg-amber-700 border-amber-600'
    : 'bg-gradient-to-b from-[#07102E] to-[#0E148B] border-[#19AEFD]/60';

  return (
    <div className="relative mx-auto flex h-44 w-44 items-center justify-center select-none">
      {/* Soft progress ring while communicating with backend */}
      {isProcessing && (
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-4 border-[#C9E0FF] border-t-[#19AEFD] animate-spin"
        />
      )}

      {/* Outer Halo Circle */}
      <div
        className={`flex h-40 w-40 items-center justify-center rounded-full border-2 shadow-inner transition-colors duration-200 ${outerRingClass}`}
      >
        {/* Smart Door & Lock Hardware Body */}
        <div
          className={`relative flex h-28 w-20 flex-col items-center justify-between rounded-2xl border-2 px-3 py-3 shadow-md transition-transform duration-200 ${doorBodyClass} ${
            isProcessing ? 'scale-[0.97]' : 'scale-100'
          }`}
        >
          {/* Top Keypad / Biometric Sensor Window */}
          <div className="flex w-full items-center justify-center">
            <div
              className={`h-8 w-8 rounded-xl flex items-center justify-center transition-colors duration-200 ${
                isUnlocked
                  ? 'bg-white/20 text-white'
                  : isOffline
                  ? 'bg-red-500/25 text-red-100'
                  : isInterlock
                  ? 'bg-amber-500/25 text-amber-100'
                  : 'bg-[#19AEFD]/20 text-[#1ACCFC]'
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
              className={`h-2 w-10 rounded-full bg-white/95 transition-transform duration-200 origin-right ${
                isUnlocked ? '-rotate-12' : 'rotate-0'
              }`}
            />
          </div>

          {/* Bottom Confirmation Dot / Keyhole */}
          <div className="flex items-center justify-center">
            {isUnlocked ? (
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#048A1A]">
                <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
              </span>
            ) : (
              <span className="h-2 w-2 rounded-full bg-[#19AEFD]/60" />
            )}
          </div>

          {/* Animated Bolt Tongue extending when locked, retracting when unlocked */}
          <div
            aria-hidden="true"
            className={`absolute -right-2.5 top-1/2 -translate-y-1/2 h-3.5 rounded-r-md transition-all duration-200 ${
              isUnlocked
                ? 'w-0 opacity-0 bg-[#03B624]'
                : isOffline
                ? 'w-2 opacity-60 bg-slate-400'
                : 'w-2.5 opacity-100 bg-[#19AEFD]'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
