import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, Eye, EyeOff } from 'lucide-react';
import { BrandMark } from '../../components/common/BrandMark';
import { SafeImage } from '../../components/common/SafeImage';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/demoData';
import { AppRole, MANAGEMENT_ROLES, ROLE_DEFINITIONS } from '../../types/portal';

export const ManagementLoginPage: React.FC = () => {
  const { user, supabaseEnabled, signInDemo, signInWithCredentials } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [demoRole, setDemoRole] = useState<AppRole>('org_owner');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user && ROLE_DEFINITIONS[user.role].portal === 'management') {
    return <Navigate to="/management" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = await signInWithCredentials('org_owner', email, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? 'Unable to sign in.');
      return;
    }
    navigate('/management', { replace: true });
  };

  const handleDemoSignIn = () => {
    signInDemo(demoRole);
    navigate('/management', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Portal Gateway</span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="grid w-full max-w-5xl grid-cols-1 items-stretch overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-12">
          <div className="relative hidden lg:block lg:col-span-6">
            <SafeImage
              src="/src/assets/images/portal_estate_architecture_1796647278632.jpg"
              alt="Residential estate gatehouse and glass lobby at twilight"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#06101F]/90 via-[#0A192F]/40 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-8 text-white">
              <p className="text-xs font-medium text-blue-300">
                Portal 2 · Landlord &amp; Estate Management
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold leading-snug">
                Organised property access from estate gates down to individual units.
              </h2>
              <p className="mt-2 text-sm text-slate-200">
                Role-based staff permissions across Owners, Estate Managers, Property Managers,
                Caretakers, Security Officers, Accountants, and Maintenance Technicians.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-center p-8 sm:p-10 lg:col-span-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-4 text-xs font-medium text-blue-700">
              Landlord &amp; Estate Operations
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-slate-900">
              Management Portal Sign In
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Access your assigned property organisation and estate dashboard.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
              <div>
                <label htmlFor="mgmt-email" className="block text-xs font-medium text-slate-700">
                  Management Email
                </label>
                <input
                  id="mgmt-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={DEMO_USERS.org_owner.email}
                  className="mt-1.5 w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="mgmt-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="mgmt-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-slate-900"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#0A192F] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#112442] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Verifying Session...' : 'Sign In to Estate Management'}
              </button>
            </form>

            {!supabaseEnabled && (
              <div className="mt-6 border-t border-slate-200 pt-5 space-y-3">
                <p className="text-xs text-slate-500">
                  Demo Fallback Role Preview (Supabase env vars not set)
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    aria-label="Choose demo management role"
                    value={demoRole}
                    onChange={(e) => setDemoRole(e.target.value as AppRole)}
                    className="min-h-[42px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
                  >
                    {MANAGEMENT_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_DEFINITIONS[r].label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleDemoSignIn}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Enter Demo Portal
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
