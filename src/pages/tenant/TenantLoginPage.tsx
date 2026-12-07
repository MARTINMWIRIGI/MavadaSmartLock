import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound } from 'lucide-react';
import { BrandMark } from '../../components/common/BrandMark';
import { SafeImage } from '../../components/common/SafeImage';
import { PWAInstallButton } from '../../components/pwa/PWAInstallButton';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { DEMO_USERS } from '../../data/demoData';

export const TenantLoginPage: React.FC = () => {
  const { user, supabaseEnabled, signInDemo, signInWithCredentials } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>
          <div className="flex items-center gap-3">
            <PWAInstallButton variant="subtle" />
            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>All Portals</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <div className="grid w-full max-w-4xl grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-12">
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7">
            <div className="flex items-center justify-between gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0A192F] text-white">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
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
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Register Tenant
                </button>
              </div>
            </div>

            <p className="mt-4 text-xs font-medium text-blue-700">
              Portal 3 · Resident Mobile Access
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-slate-900">
              {mode === 'login' ? 'Tenant SmartLock Sign In' : 'Create Resident Account'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === 'login'
                ? 'Access your apartment smart locks, create visitor PINs, and view unit access history.'
                : 'Self-registration provisions a standard Tenant role only. Staff and Super Admin roles cannot be created here.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="tenant-full-name"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Full Name
                  </label>
                  <input
                    id="tenant-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Brian Ochieng"
                    className="mt-1.5 w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 sm:text-sm"
                  />
                </div>
              )}

              <div>
                <label htmlFor="tenant-email" className="block text-xs font-medium text-slate-700">
                  Resident Email
                </label>
                <input
                  id="tenant-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={DEMO_USERS.tenant.email}
                  className="mt-1.5 w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="tenant-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="tenant-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters for registration"
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-3 pr-12 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 hover:text-slate-900"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-blue-700 px-4 py-3 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Processing...'
                  : mode === 'login'
                  ? 'Sign In to Tenant Portal'
                  : 'Register Tenant Account'}
              </button>
            </form>

            {!supabaseEnabled && (
              <div className="mt-6 border-t border-slate-200 pt-5">
                <p className="text-xs text-slate-500">
                  Demo Fallback ({DEMO_USERS.tenant.title} · Supabase env vars not set)
                </p>
                <button
                  type="button"
                  onClick={handleDemoSignIn}
                  className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Continue as Stage 2 Resident (Demo)
                </button>
              </div>
            )}
          </div>

          <div className="relative hidden lg:block lg:col-span-5">
            <SafeImage
              src="/src/assets/images/portal_smartlock_hardware_1796647279073.jpg"
              alt="Mavada SmartLock modern apartment door hardware"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#06101F]/90 via-[#0A192F]/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-white">
              <p className="text-xs font-medium text-blue-300">Installable PWA</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-200">
                Designed for one-handed mobile control with verified lock-state confirmation.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
