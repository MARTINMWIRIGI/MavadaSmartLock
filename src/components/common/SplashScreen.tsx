import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MAVADA_EASE } from '../motion/MotionPrimitives';

interface SplashScreenProps {
  durationMs?: number;
}

/**
 * Branded launch splash screen displaying the official Mavada Technologies logo.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({ durationMs = 1050 }) => {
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
          transition={{ duration: 0.3, ease: MAVADA_EASE }}
          onClick={() => setVisible(false)}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-b from-[#EAF4FF] via-[#F7FAFF] to-[#DFEEFF] px-6 text-center select-none"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.36, ease: MAVADA_EASE }}
            className="relative flex flex-col items-center"
          >
            <div className="relative flex h-32 w-32 items-center justify-center rounded-3xl border border-[#B5DAFF] bg-white p-3 shadow-[0_24px_48px_-16px_rgba(14,20,139,0.22)] sm:h-36 sm:w-36">
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 1.1, 1], opacity: [0.4, 0.1, 0.4] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -inset-1.5 rounded-[28px] border border-[#19AEFD]/50"
              />
              <img
                src="/assets/aistudio/images__1__e2670960.jpeg"
                alt="Mavada Technologies official logo"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>

            <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-[#07102E] sm:text-3xl">
              Mavada SmartLock
            </h1>
            <p className="mt-1 text-xs font-semibold tracking-wide text-[#048A1A]">
              By Mavada Technologies
            </p>

            <div className="mt-6 h-1.5 w-44 overflow-hidden rounded-full bg-[#CFE5FF]">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '0%' }}
                transition={{ duration: durationMs / 1000, ease: MAVADA_EASE }}
                className="h-full w-full rounded-full bg-gradient-to-r from-[#19AEFD] via-[#0E148B] to-[#03B624]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
