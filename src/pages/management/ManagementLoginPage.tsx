import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Building2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { ForgotPasswordModal, LoginShell } from '../../components/auth/LoginShell';
import { FormField, SelectInput, TextInput } from '../../components/ui/FormControls';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/demoData';
import { AppRole, MANAGEMENT_ROLES, ROLE_DEFINITIONS } from '../../types/portal';

const REMEMBER_MGMT_EMAIL_KEY = 'mavada_remember_mgmt_email';

export const ManagementLoginPage: React.FC = () => {
  const { user, supabaseEnabled, signInDemo, signInWithCredentials } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState(
    () => window.localStorage.getItem(REMEMBER_MGMT_EMAIL_KEY) ?? ''
  );
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(
    () => Boolean(window.localStorage.getItem(REMEMBER_MGMT_EMAIL_KEY))
  );
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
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
    try {
      if (rememberMe && email.trim()) {
        window.localStorage.setItem(REMEMBER_MGMT_EMAIL_KEY, email.trim());
      } else {
        window.localStorage.removeItem(REMEMBER_MGMT_EMAIL_KEY);
      }
    } catch {
      // ignore storage errors
    }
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
    <LoginShell
      portalBadge="Portal 2 · Landlord & Estate Management"
      title="Management Portal Sign In"
      subtitle="Access your assigned property organisation, buildings, units, and estate security."
      panelTitle="Organised Access from Estate Gates to Every Unit"
      panelDescription="Role-based property operations across Organisation Owners, Estate Managers, Property Managers, Caretakers, Security Officers, Accountants, and Maintenance Technicians."
      panelFooterNote={
        supabaseEnabled
          ? 'Organisation data isolation is enforced by PostgreSQL Row Level Security.'
          : 'Preview mode active — select any management role below to explore the workspace.'
      }
      icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
      accentTone="royal"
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
        <FormField id="mgmt-email" label="Management Email">
          <TextInput
            id="mgmt-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={DEMO_USERS.org_owner.email}
          />
        </FormField>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="mgmt-password" className="block text-xs font-semibold text-slate-700">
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
              id="mgmt-password"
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
          <span>Remember email on this browser</span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0E148B] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#0A0F6E] disabled:opacity-60 cursor-pointer"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>{submitting ? 'Verifying Session...' : 'Sign In to Estate Management'}</span>
        </button>
      </form>

      {!supabaseEnabled && (
        <div className="mt-6 border-t border-slate-200 pt-5 space-y-3">
          <p className="text-xs text-slate-500">
            Preview Role Selector (Supabase env vars not configured)
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <SelectInput
              aria-label="Choose demo management role"
              value={demoRole}
              onChange={(e) => setDemoRole(e.target.value as AppRole)}
              className="flex-1 text-xs font-medium"
            >
              {MANAGEMENT_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_DEFINITIONS[r].label}
                </option>
              ))}
            </SelectInput>
            <button
              type="button"
              onClick={handleDemoSignIn}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-[#F7F9FC] px-4 py-2 text-xs font-semibold text-[#111113] transition-colors hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              Enter Demo Portal
            </button>
          </div>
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
