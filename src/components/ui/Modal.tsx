import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { MAVADA_EASE } from '../motion/MotionPrimitives';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'max-w-lg',
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: MAVADA_EASE }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#050B21]/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: MAVADA_EASE }}
            className={`relative z-10 flex max-h-[90vh] w-full flex-col rounded-t-2xl border border-[#C9E0FF] bg-white shadow-2xl sm:rounded-2xl ${maxWidthClass}`}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E3EEFF] bg-[#F7FBFF]/75 px-6 py-4 sm:rounded-t-2xl">
              <div>
                <h2
                  id="modal-title"
                  className="font-display text-base font-bold tracking-tight text-[#07102E]"
                >
                  {title}
                </h2>
                {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#0E148B]/75 transition-colors hover:bg-[#EFF6FF] hover:text-[#0E148B] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

            {footer && (
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E3EEFF] bg-[#F4F9FF] px-6 py-3.5 sm:rounded-b-2xl">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
