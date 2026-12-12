import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MAVADA_EASE } from '../motion/MotionPrimitives';

interface SplashScreenProps {
  durationMs?: number;
}

/**
 * Branded blue launch splash screen prominently featuring the official
 * Mavada Technologies logo and its royal blue, cyan, and green colors.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({ durationMs = 1100 }) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [durationMs]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-label="Loading Mavada SmartLock"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease: MAVADA_EASE }}
          onClick={() => setVisible(false)}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#07102E] via-[#0C1D6E] to-[#0E148B] px-6 text-center select-none mavada-navy-grid"
        >
          {/* Ambient Sky-Blue Glow from Logo Palette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-80 w-[520px] -translate-x-1/2 rounded-full bg-[#19AEFD]/25 blur-3xl"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.38, ease: MAVADA_EASE }}
            className="relative z-10 flex flex-col items-center"
          >
            <div className="relative flex h-40 w-40 items-center justify-center rounded-3xl border-2 border-[#19AEFD]/60 bg-white p-3.5 shadow-[0_28px_60px_-14px_rgba(25,174,253,0.45)] sm:h-44 sm:w-44">
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 1.08, 1], opacity: [0.55, 0.15, 0.55] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -inset-2 rounded-[30px] border border-[#19AEFD]/55"
              />
              <img
                src="/assets/aistudio/images__1__e2670960.jpeg"
                alt="Mavada Technologies official logo"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>

            <h1 className="mt-7 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Mavada SmartLock
            </h1>
            <p className="mt-1.5 text-xs font-semibold tracking-wide text-[#19AEFD]">
              The Future Is Africa Value Addition
            </p>

            <div className="mt-6 h-1.5 w-48 overflow-hidden rounded-full bg-white/15 ring-1 ring-white/15">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '0%' }}
                transition={{ duration: durationMs / 1000, ease: MAVADA_EASE }}
                className="h-full w-full rounded-full bg-gradient-to-r from-[#19AEFD] via-[#38BDF8] to-[#03B624]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
