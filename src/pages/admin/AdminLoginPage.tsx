import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../../components/common/BrandMark';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/demoData';

export const AdminLoginPage: React.FC = () => {
  const { user, supabaseEnabled, signInDemo, signInWithCredentials } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user?.role === 'super_admin') {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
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
    <div className="min-h-screen bg-[#06101F] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark tone="light" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Portal Gateway</span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-xl border border-slate-800 bg-[#0A192F] lg:grid-cols-12">
          <div className="flex flex-col justify-between border-b border-slate-800 bg-[#081426] p-8 lg:col-span-5 lg:border-b-0 lg:border-r">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-blue-500/30 bg-blue-950/60 text-blue-400">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-5 text-xs font-medium text-blue-400">
                Portal 1 · Mavada Technologies Internal
              </p>
              <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white">
                Super Admin Operations Console
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Restricted governance portal for platform staff overseeing customer organisations,
                account provisioning, security telemetry, and audit logs.
              </p>
            </div>

            <div className="mt-8 border-t border-slate-800 pt-5 text-xs text-slate-400 space-y-1.5">
              <p className="font-medium text-slate-200">Provisioning Policy</p>
              <p>Public sign-up cannot create Super Admin accounts.</p>
              <p>
                {supabaseEnabled
                  ? 'Supabase Auth & Row Level Security active.'
                  : 'Awaiting Supabase env vars — Demo fallback active.'}
              </p>
            </div>
          </div>

          <div className="p-8 lg:col-span-7">
            <h2 className="font-display text-xl font-semibold text-white">
              Administrator Sign In
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Sign in with your Mavada Technologies administrator credentials.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-lg border border-red-500/40 bg-red-950/60 px-4 py-3 text-sm text-red-200"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
              <div>
                <label htmlFor="admin-email" className="block text-xs font-medium text-slate-300">
                  Corporate Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={DEMO_USERS.super_admin.email}
                  className="mt-1.5 w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#06101F] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-medium text-slate-300">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#06101F] px-3.5 py-2.5 pr-11 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'Verifying Session...' : 'Sign In to Admin Console'}</span>
              </button>
            </form>

            {!supabaseEnabled && (
              <div className="mt-6 border-t border-slate-800 pt-6">
                <p className="text-xs text-slate-400">
                  Demo Fallback ({DEMO_USERS.super_admin.fullName} · Supabase env vars not set)
                </p>
                <button
                  type="button"
                  onClick={handleDemoSignIn}
                  className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Continue as Mavada Super Admin (Demo)
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
