import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { ForgotPasswordModal, LoginShell } from '../../components/auth/LoginShell';
import { FormField, TextInput } from '../../components/ui/FormControls';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/demoData';

const REMEMBER_ADMIN_EMAIL_KEY = 'mavada_remember_admin_email';

export const AdminLoginPage: React.FC = () => {
  const { user, supabaseEnabled, signInDemo, signInWithCredentials } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState(
    () => window.localStorage.getItem(REMEMBER_ADMIN_EMAIL_KEY) ?? ''
  );
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(
    () => Boolean(window.localStorage.getItem(REMEMBER_ADMIN_EMAIL_KEY))
  );
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user?.role === 'super_admin') {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (rememberMe && email.trim()) {
        window.localStorage.setItem(REMEMBER_ADMIN_EMAIL_KEY, email.trim());
      } else {
        window.localStorage.removeItem(REMEMBER_ADMIN_EMAIL_KEY);
      }
    } catch {
      // ignore storage errors
    }
    const result = await signInWithCredentials('super_admin', email, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? 'Unable to sign in.');
      return;
    }
    navigate('/admin', { replace: true });
  };

  const handleDemoSignIn = () => {
    signInDemo('super_admin');
    navigate('/admin', { replace: true });
  };

  return (
    <LoginShell
      portalBadge="Portal 1 · Mavada Super Admin"
      title="Administrator Sign In"
      subtitle="Sign in with your Mavada Technologies administrator credentials."
      panelTitle="Platform Governance & Fleet Operations"
      panelDescription="Restricted internal console for managing customer organisations, smart lock hardware fleets, commercial subscriptions, and immutable security audit logs."
      panelFooterNote={
        supabaseEnabled
          ? 'Supabase Auth & Row Level Security active. Public sign-up cannot provision Super Admin accounts.'
          : 'Preview mode active — connect Supabase credentials for live platform authentication.'
      }
      icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
      accentTone="navy"
    >
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormField id="admin-email" label="Corporate Email">
          <TextInput
            id="admin-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={DEMO_USERS.super_admin.email}
          />
        </FormField>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700">
              Password
            </label>
            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="text-xs font-medium text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative mt-1.5">
            <TextInput
              id="admin-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-[#111113] cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#0E148B] focus:ring-[#19AEFD]"
          />
          <span>Remember corporate email on this device</span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#07102E] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#0C1A4B] disabled:opacity-60 cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Lock className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{submitting ? 'Verifying Session...' : 'Sign In to Admin Console'}</span>
        </button>
      </form>

      {!supabaseEnabled && (
        <div className="mt-6 border-t border-slate-200 pt-5">
          <p className="text-xs text-slate-500">
            Preview Access ({DEMO_USERS.super_admin.fullName})
          </p>
          <button
            type="button"
            onClick={handleDemoSignIn}
            className="mt-2.5 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-slate-300 bg-[#F7F9FC] px-4 py-2 text-xs font-semibold text-[#111113] transition-colors hover:bg-slate-100 cursor-pointer"
          >
            Continue as Mavada Super Admin (Demo)
          </button>
        </div>
      )}

      <ForgotPasswordModal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        defaultEmail={email}
        supabaseEnabled={supabaseEnabled}
      />
    </LoginShell>
  );
};
