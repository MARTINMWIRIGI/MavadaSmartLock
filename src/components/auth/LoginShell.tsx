import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Home,
  KeyRound,
  Mail,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BrandMark, MavadaCorporateLogo } from '../common/BrandMark';
import { MAVADA_EASE } from '../motion/MotionPrimitives';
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
  const [menuOpen, setMenuOpen] = useState(false);
  const accentText =
    accentTone === 'green' ? 'text-[#048A1A]' : 'text-[#0E148B]';

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <div className="min-h-screen bg-[#F2F7FF] text-[#111113] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#C9E0FF] bg-white/95 px-4 py-3.5 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open portal navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] text-[#0E148B] transition-colors hover:bg-[#DCEBFF] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="whitespace-nowrap shrink-0">
              <BrandMark />
            </Link>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {headerAction}
            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#C9E0FF] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#0E148B] transition-colors hover:bg-[#DCEBFF] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>All Portals</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Slide-out Hamburger Portal Switcher Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-[#050B21]/65 backdrop-blur-xs"
              onClick={() => setMenuOpen(false)}
            />
            <motion.aside
              aria-label="Portal Switcher"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.24, ease: MAVADA_EASE }}
              className="relative z-10 flex w-80 max-w-[86vw] flex-col bg-gradient-to-b from-[#07102E] via-[#0B1B5E] to-[#0E148B] text-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/12 px-5 py-4">
                <div>
                  <BrandMark tone="light" size="sm" />
                  <p className="mt-1 text-[11px] font-semibold text-[#19AEFD]">
                    Portal Navigation
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-white hover:bg-white/15 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 space-y-2 px-3.5 py-5">
                <Link
                  to="/"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[46px] items-center gap-3 rounded-xl border border-white/10 bg-white/6 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-white/14"
                >
                  <Home className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                  <span>Gateway Home</span>
                </Link>
                <Link
                  to="/admin/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[46px] items-center justify-between rounded-xl border border-white/12 bg-white/8 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-white/16"
                >
                  <span className="inline-flex items-center gap-3">
                    <ShieldCheck className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                    <span>Super Admin</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                </Link>
                <Link
                  to="/management/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[46px] items-center justify-between rounded-xl border border-white/12 bg-white/8 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-white/16"
                >
                  <span className="inline-flex items-center gap-3">
                    <Building2 className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                    <span>Estate Management</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                </Link>
                <Link
                  to="/tenant/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[46px] items-center justify-between rounded-xl border border-white/12 bg-white/8 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-white/16"
                >
                  <span className="inline-flex items-center gap-3">
                    <KeyRound className="h-4 w-4 text-[#03B624]" aria-hidden="true" />
                    <span>Tenant Access</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#19AEFD]" aria-hidden="true" />
                </Link>
              </nav>

              <div className="border-t border-white/12 p-4">
                <p className="text-center text-[10px] font-medium text-sky-200/80">
                  Mavada SmartLock · By Mavada Technologies
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-6 lg:p-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: MAVADA_EASE }}
          className="grid w-full max-w-5xl grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-[#C9E0FF] bg-white shadow-xl lg:grid-cols-12"
        >
          {/* Left Mavada Royal-Blue Featured Brand Showcase Panel */}
          <div className="hidden flex-col justify-between bg-gradient-to-b from-[#07102E] via-[#0B1C5F] to-[#0E148B] p-8 text-white mavada-navy-grid lg:col-span-5 lg:flex">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#19AEFD]">
                {portalBadge}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold leading-snug tracking-tight text-white">
                {panelTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-sky-100/85">
                {panelDescription}
              </p>
            </div>

            {/* Featured Official Mavada Technologies Logo Card */}
            <div className="my-6 flex justify-center">
              <div className="w-full max-w-[240px] rounded-2xl border-2 border-[#19AEFD]/50 bg-white p-4 shadow-[0_20px_40px_-14px_rgba(25,174,253,0.4)]">
                <img
                  src="/assets/aistudio/images__1__e2670960.jpeg"
                  alt="Mavada Technologies official featured logo"
                  referrerPolicy="no-referrer"
                  className="mx-auto h-36 w-36 object-contain"
                />
              </div>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/8 px-4 py-3 text-xs text-sky-100/90">
              <p>{panelFooterNote}</p>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7">
            <div className="flex items-center justify-between gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#07102E] to-[#0E148B] text-white shadow-xs">
                {icon}
              </div>
              <div className="lg:hidden">
                <MavadaCorporateLogo />
              </div>
            </div>

            <p className={`mt-5 text-xs font-semibold ${accentText}`}>{portalBadge}</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#07102E]">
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
              className="min-h-[42px] rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132795] cursor-pointer"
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
              className="min-h-[42px] rounded-xl border border-[#C9E0FF] bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-[#EFF6FF] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132795] disabled:opacity-60 cursor-pointer"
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
