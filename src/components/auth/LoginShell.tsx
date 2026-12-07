import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { BrandMark, MavadaCorporateLogo } from '../common/BrandMark';
import { MAVADA_EASE, SmartLockArchitecturalGraphic } from '../motion/MotionPrimitives';
import { supabase } from '../../lib/supabaseClient';
import { Modal } from '../ui/Modal';
import { FormField, TextInput } from '../ui/FormControls';

interface LoginShellProps {
  portalBadge: string;
  title: string;
  subtitle: string;
  panelTitle: string;
  panelDescription: string;
  panelFooterNote: string;
  icon: React.ReactNode;
  accentTone?: 'navy' | 'royal' | 'green';
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export const LoginShell: React.FC<LoginShellProps> = ({
  portalBadge,
  title,
  subtitle,
  panelTitle,
  panelDescription,
  panelFooterNote,
  icon,
  accentTone = 'royal',
  headerAction,
  children,
}) => {
  const accentText =
    accentTone === 'green' ? 'text-[#048A1A]' : 'text-[#0E148B]';

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#111113] flex flex-col">
      <header className="border-b border-slate-200/90 bg-white px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>
          <div className="flex items-center gap-3 shrink-0">
            {headerAction}
            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#111113] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>All Portals</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-6 lg:p-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: MAVADA_EASE }}
          className="grid w-full max-w-5xl grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg lg:grid-cols-12"
        >
          {/* Left Mavada Brand & Security Showcase Panel */}
          <div className="hidden flex-col justify-between bg-[#07102E] p-8 text-white mavada-navy-grid lg:col-span-5 lg:flex">
            <div>
              <div className="inline-flex items-center gap-3 rounded-xl bg-white px-3.5 py-2 shadow-xs">
                <img
                  src="/assets/aistudio/images__1__e2670960.jpeg"
                  alt="Mavada Technologies official corporate logo"
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-md object-contain"
                />
                <div className="leading-tight">
                  <p className="font-display text-xs font-bold text-[#111113]">
                    Mavada SmartLock
                  </p>
                  <p className="text-[11px] font-medium text-[#048A1A]">
                    By Mavada Technologies
                  </p>
                </div>
              </div>

              <p className="mt-7 text-xs font-semibold tracking-wide text-[#19AEFD]">
                {portalBadge}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold leading-snug tracking-tight text-white">
                {panelTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                {panelDescription}
              </p>
            </div>

            <div className="my-6 flex justify-center">
              <SmartLockArchitecturalGraphic className="h-40 w-full max-w-[260px]" />
            </div>

            <div className="border-t border-white/10 pt-5 text-xs text-slate-300">
              <p>{panelFooterNote}</p>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7">
            <div className="flex items-center justify-between gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#07102E] text-white">
                {icon}
              </div>
              <div className="lg:hidden">
                <MavadaCorporateLogo />
              </div>
            </div>

            <p className={`mt-5 text-xs font-semibold ${accentText}`}>{portalBadge}</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111113]">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>

            <div className="mt-6">{children}</div>
          </div>
        </motion.div>
      </main>
    </div>
  );
};

interface ForgotPasswordModalProps {
  open: boolean;
  onClose: () => void;
  defaultEmail?: string;
  supabaseEnabled: boolean;
}

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  open,
  onClose,
  defaultEmail = '',
  supabaseEnabled,
}) => {
  const [resetEmail, setResetEmail] = useState(defaultEmail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = resetEmail.trim();
    if (!target || !target.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    setError(null);

    if (!supabaseEnabled || !supabase) {
      setError(
        'Password reset emails require live Supabase Auth configuration. In local preview mode, use the Demo Sign-In button or contact your estate administrator.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(target, {
        redirectTo: `${window.location.origin}/`,
      });
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setSent(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setSent(false);
        setError(null);
        onClose();
      }}
      title="Reset Password"
      subtitle="Request a secure password recovery link via Supabase Auth"
    >
      {sent ? (
        <div className="space-y-4 text-sm text-slate-700">
          <div className="flex items-start gap-3 rounded-xl border border-[#03B624]/30 bg-[#03B624]/5 p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#048A1A]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#111113]">Recovery Email Sent</p>
              <p className="mt-1 text-xs text-slate-600">
                If an account exists for <span className="font-medium">{resetEmail}</span>, a
                password reset link has been dispatched.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setSent(false);
                onClose();
              }}
              className="min-h-[42px] rounded-xl bg-[#07102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C1A4B] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleReset} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              {error}
            </div>
          )}
          <FormField id="reset-email" label="Account Email Address">
            <TextInput
              id="reset-email"
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="name@domain.co.ke"
            />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A0F6E] disabled:opacity-60 cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitting ? 'Sending...' : 'Send Reset Link'}</span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
