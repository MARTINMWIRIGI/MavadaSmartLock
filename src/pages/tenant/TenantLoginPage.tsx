import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { ForgotPasswordModal, LoginShell } from '../../components/auth/LoginShell';
import { PWAInstallButton } from '../../components/pwa/PWAInstallButton';
import { FormField, TextInput } from '../../components/ui/FormControls';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { DEMO_USERS } from '../../data/demoData';

const REMEMBER_TENANT_EMAIL_KEY = 'mavada_remember_tenant_email';

export const TenantLoginPage: React.FC = () => {
  const { user, supabaseEnabled, signInDemo, signInWithCredentials } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(
    () => window.localStorage.getItem(REMEMBER_TENANT_EMAIL_KEY) ?? ''
  );
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(
    () => Boolean(window.localStorage.getItem(REMEMBER_TENANT_EMAIL_KEY))
  );
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user?.role === 'tenant') {
    return <Navigate to="/tenant" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    if (mode === 'login') {
      try {
        if (rememberMe && email.trim()) {
          window.localStorage.setItem(REMEMBER_TENANT_EMAIL_KEY, email.trim());
        } else {
          window.localStorage.removeItem(REMEMBER_TENANT_EMAIL_KEY);
        }
      } catch {
        // ignore storage errors
      }
      const result = await signInWithCredentials('tenant', email, password);
      setSubmitting(false);
      if (!result.ok) {
        setError(result.error ?? 'Unable to sign in.');
        return;
      }
      navigate('/tenant', { replace: true });
      return;
    }

    // Public self-registration endpoint strictly provisions Tenant accounts only
    try {
      const resp = await fetch('/api/auth/register-tenant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          role: 'tenant',
        }),
      });
      const payload = (await resp.json()) as { error?: string };
      if (!resp.ok) {
        setError(payload.error ?? 'Registration could not be completed.');
        setSubmitting(false);
        return;
      }
      notify({
        tone: 'success',
        title: 'Tenant Account Created',
        message: 'You can now sign in with your resident credentials.',
      });
      setMode('login');
    } catch {
      setError('Network error while contacting registration server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSignIn = () => {
    signInDemo('tenant');
    navigate('/tenant', { replace: true });
  };

  return (
    <LoginShell
      portalBadge="Portal 3 · Tenant Mobile Access"
      title={mode === 'login' ? 'Tenant SmartLock Sign In' : 'Create Resident Account'}
      subtitle={
        mode === 'login'
          ? 'Manage your assigned smart locks, create visitor PINs, and review unit access activity.'
          : 'Self-registration provisions a standard Tenant role only.'
      }
      panelTitle="Simple, Mobile-First Resident Access"
      panelDescription="Install Mavada SmartLock on your Android or iPhone home screen for instant access to your apartment smart locks, visitor invitations, and household profiles."
      panelFooterNote={
        supabaseEnabled
          ? 'Installable PWA with verified resident session security.'
          : 'Installable PWA · Preview mode active for resident demonstration.'
      }
      icon={<KeyRound className="h-5 w-5" aria-hidden="true" />}
      accentTone="green"
      headerAction={<PWAInstallButton variant="subtle" />}
    >
      <div className="mb-5 flex items-center gap-1 rounded-xl border border-[#C9E0FF] bg-[#EFF6FF] p-1 w-fit">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError(null);
          }}
          className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
            mode === 'login'
              ? 'bg-white text-[#0E148B] shadow-xs'
              : 'text-slate-600 hover:text-[#0E148B]'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setError(null);
          }}
          className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
            mode === 'register'
              ? 'bg-white text-[#0E148B] shadow-xs'
              : 'text-slate-600 hover:text-[#0E148B]'
          }`}
        >
          Register Tenant
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {mode === 'register' && (
          <FormField id="tenant-full-name" label="Full Name">
            <TextInput
              id="tenant-full-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Brian Ochieng"
              className="min-h-[48px] text-base sm:text-sm"
            />
          </FormField>
        )}

        <FormField id="tenant-email" label="Resident Email">
          <TextInput
            id="tenant-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={DEMO_USERS.tenant.email}
            className="min-h-[48px] text-base sm:text-sm"
          />
        </FormField>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="tenant-password" className="block text-xs font-semibold text-slate-700">
              Password
            </label>
            {mode === 'login' && (
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="text-xs font-medium text-[#0E148B] hover:text-[#0A0F6E] cursor-pointer"
              >
                Forgot password?
              </button>
            )}
          </div>
          <div className="relative mt-1.5">
            <TextInput
              id="tenant-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters for registration"
              className="min-h-[48px] pr-12 text-base sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 hover:text-[#111113] cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mode === 'login' && (
          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0E148B] focus:ring-[#19AEFD]"
            />
            <span>Remember my email on this device</span>
          </label>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0E148B] px-4 py-3 text-sm font-semibold text-white transition-all hover:bg-[#0A0F6E] disabled:opacity-60 cursor-pointer"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>
            {submitting
              ? 'Processing...'
              : mode === 'login'
              ? 'Sign In to Tenant Portal'
              : 'Register Tenant Account'}
          </span>
        </button>
      </form>

      {!supabaseEnabled && (
        <div className="mt-6 border-t border-[#E3EEFF] pt-5">
          <p className="text-xs text-slate-500">
            Preview Access ({DEMO_USERS.tenant.fullName} · {DEMO_USERS.tenant.title})
          </p>
          <button
            type="button"
            onClick={handleDemoSignIn}
            className="mt-2.5 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] px-4 py-3 text-sm font-semibold text-[#0E148B] transition-colors hover:bg-[#DCEBFF] cursor-pointer"
          >
            Continue as Resident (Demo)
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
