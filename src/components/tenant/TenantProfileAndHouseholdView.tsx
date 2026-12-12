import React, { useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  FileText,
  Globe,
  LifeBuoy,
  LogOut,
  Plus,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
} from 'lucide-react';
import type { TenantCopy, TenantLanguage } from '../../i18n/tenantCopy';
import type { ServiceAuthContext } from '../../services/propertyService';
import {
  addOwnHouseholdMember,
  removeOwnHouseholdMember,
  updateOwnTenantProfile,
} from '../../services/tenantService';
import type {
  BuildingBlock,
  Estate,
  FloorLevel,
  HouseholdMember,
  PropertyUnit,
  TenantProfile,
} from '../../types/portal';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { FormField, TextInput } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface TenantProfileAndHouseholdViewProps {
  lang: TenantLanguage;
  copy: TenantCopy;
  onChangeLanguage: (nextLang: TenantLanguage) => void;
  profile: TenantProfile;
  organisation: {
    id: string;
    name: string;
    primaryContact: string;
    primaryContactEmail?: string;
  };
  estate: Estate | null;
  building: BuildingBlock | null;
  floor: FloorLevel | null;
  unit: PropertyUnit | null;
  householdMembers: HouseholdMember[];
  authCtx: ServiceAuthContext;
  onRefresh: () => Promise<void>;
  onNotify: (payload: {
    tone: 'success' | 'info' | 'warning' | 'alert';
    title: string;
    message?: string;
  }) => void;
  onOpenNotifications: () => void;
  onOpenSupport: () => void;
  onSignOut: () => Promise<void>;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const TenantProfileAndHouseholdView: React.FC<TenantProfileAndHouseholdViewProps> = ({
  lang,
  copy,
  onChangeLanguage,
  profile,
  organisation,
  estate,
  building,
  floor,
  unit,
  householdMembers,
  authCtx,
  onRefresh,
  onNotify,
  onOpenNotifications,
  onOpenSupport,
  onSignOut,
}) => {
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [emergencyContact, setEmergencyContact] = useState(profile.emergencyContact ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [hhName, setHhName] = useState('');
  const [hhRelationship, setHhRelationship] = useState('');
  const [hhPhone, setHhPhone] = useState('');
  const [addingHh, setAddingHh] = useState(false);
  const [hhError, setHhError] = useState<string | null>(null);

  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    setFullName(profile.fullName);
    setPhone(profile.phone);
    setEmergencyContact(profile.emergencyContact ?? '');
  }, [profile.fullName, profile.phone, profile.emergencyContact]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      onNotify({
        tone: 'warning',
        title: lang === 'sw' ? 'Jina si sahihi' : 'Invalid Name',
        message:
          lang === 'sw'
            ? 'Jina kamili linahitaji angalau herufi 2.'
            : 'Full name must be at least 2 characters.',
      });
      return;
    }
    setSavingProfile(true);
    try {
      await updateOwnTenantProfile(
        authCtx,
        {
          fullName: fullName.trim(),
          phone: phone.trim(),
          emergencyContact: emergencyContact.trim() || undefined,
        },
        profile.email
      );
      onNotify({
        tone: 'success',
        title: lang === 'sw' ? 'Taarifa zimehifadhiwa' : 'Profile Updated',
      });
      await onRefresh();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: lang === 'sw' ? 'Imeshindwa kuhifadhi' : 'Update Failed',
        message: err instanceof Error ? err.message : 'Unable to save profile settings.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hhName.trim().length < 2) {
      setHhError(
        lang === 'sw'
          ? 'Weka jina kamili la mwanakaya au mfanyakazi.'
          : 'Enter household member or staff full name.'
      );
      return;
    }
    setHhError(null);
    setAddingHh(true);
    try {
      await addOwnHouseholdMember(
        authCtx,
        {
          fullName: hhName.trim(),
          relationship: hhRelationship.trim() || 'Household Member',
          phone: hhPhone.trim(),
        },
        profile.email
      );
      setHhName('');
      setHhRelationship('');
      setHhPhone('');
      onNotify({
        tone: 'success',
        title: lang === 'sw' ? 'Mtu ameongezwa' : 'Person Added',
        message: hhName.trim(),
      });
      await onRefresh();
    } catch (err) {
      setHhError(err instanceof Error ? err.message : 'Unable to add household member.');
    } finally {
      setAddingHh(false);
    }
  };

  const handleRemoveHousehold = async (member: HouseholdMember) => {
    try {
      await removeOwnHouseholdMember(authCtx, member.id, profile.email);
      onNotify({
        tone: 'info',
        title: lang === 'sw' ? 'Mtu ameondolewa' : 'Person Removed',
        message: member.fullName,
      });
      await onRefresh();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Removal Failed',
        message: err instanceof Error ? err.message : 'Unable to remove household member.',
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Resident Identity Header */}
      <section className="rounded-2xl border border-[#C9E0FF] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#07102E] to-[#0E148B] font-display text-lg font-bold text-white shadow-sm">
              {getInitials(profile.fullName)}
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-bold text-[#07102E]">
                {profile.fullName}
              </h1>
              <p className="truncate text-sm text-slate-600">{profile.email}</p>
              <p className="mt-0.5 text-xs font-semibold text-[#0E148B]">
                {estate?.name ?? 'Residence'} · {unit?.unitCode ?? 'Assigned Unit'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{copy.profile.logoutBtn}</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column */}
        <div className="lg:col-span-6 space-y-5">
          {/* Personal Information (Editable) */}
          <section className="rounded-2xl border border-[#C9E0FF] bg-white p-5 shadow-sm">
            <h2 className="font-display text-base font-bold text-[#07102E]">
              {copy.profile.personalDetailsTitle}
            </h2>
            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <FormField
                id="tp-email"
                label={copy.profile.emailLabel}
                hint={copy.profile.emailReadOnlyHint}
              >
                <TextInput id="tp-email" value={profile.email} disabled className="bg-[#F4F9FF]" />
              </FormField>

              <FormField id="tp-name" label={copy.profile.fullNameLabel}>
                <TextInput
                  id="tp-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </FormField>

              <FormField id="tp-phone" label={copy.profile.phoneLabel}>
                <TextInput
                  id="tp-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 712 340 118"
                />
              </FormField>

              <FormField id="tp-emerg" label={copy.profile.emergencyLabel}>
                <TextInput
                  id="tp-emerg"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Contact name & phone"
                />
              </FormField>

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#0E148B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#132795] disabled:opacity-60 cursor-pointer sm:w-auto"
              >
                {savingProfile ? copy.profile.savingProfileBtn : copy.profile.saveProfileBtn}
              </button>
            </form>
          </section>

          {/* Home & Lease Details */}
          <section className="rounded-2xl border border-[#C9E0FF] bg-white p-5 shadow-sm">
            <h2 className="font-display text-base font-bold text-[#07102E]">
              {copy.profile.propertyInfoTitle}
            </h2>
            <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-[#E3EEFF] bg-[#F4F9FF] p-3.5">
                <dt className="text-[#0E148B]/75">{copy.home.propertyLabel}</dt>
                <dd className="mt-1 font-semibold text-[#07102E]">
                  {estate ? `${estate.name} · ${estate.location}` : organisation.name}
                </dd>
              </div>
              <div className="rounded-xl border border-[#E3EEFF] bg-[#F4F9FF] p-3.5">
                <dt className="text-[#0E148B]/75">{copy.home.unitLabel}</dt>
                <dd className="mt-1 font-semibold text-[#07102E]">
                  {unit
                    ? `${unit.unitCode}${
                        unit.unitLayout || unit.unitType
                          ? ` · ${unit.unitLayout ?? unit.unitType}`
                          : ''
                      } (${building?.name ?? 'Block'})`
                    : 'Unassigned'}
                </dd>
              </div>
              <div className="rounded-xl border border-[#E3EEFF] bg-[#F4F9FF] p-3.5">
                <dt className="text-[#0E148B]/75">{copy.profile.leaseLabel}</dt>
                <dd className="mt-1 font-mono tabular-nums text-[#07102E]">
                  {profile.leaseStart && profile.leaseEnd
                    ? `${profile.leaseStart} → ${profile.leaseEnd}`
                    : 'Active'}
                </dd>
              </div>
              <div className="rounded-xl border border-[#E3EEFF] bg-[#F4F9FF] p-3.5">
                <dt className="text-[#0E148B]/75">{copy.access.statusCardTitle}</dt>
                <dd
                  className={`mt-1 font-semibold capitalize ${
                    profile.accessStatus === 'active'
                      ? 'text-[#048A1A]'
                      : profile.accessStatus === 'suspended'
                      ? 'text-amber-700'
                      : 'text-red-700'
                  }`}
                >
                  {profile.accessStatus === 'active'
                    ? copy.access.statusActive
                    : profile.accessStatus === 'suspended'
                    ? copy.access.statusSuspended
                    : copy.access.statusRevoked}
                </dd>
              </div>
            </dl>
            <div className="mt-4 flex items-center gap-2 border-t border-[#E3EEFF] pt-3 text-xs text-slate-600">
              <Building2 className="h-4 w-4 text-[#0E148B] shrink-0" aria-hidden="true" />
              <span>
                {organisation.name} · {organisation.primaryContact}
                {floor ? ` · ${floor.label}` : ''}
              </span>
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-6 space-y-5">
          {/* Household & Domestic Staff */}
          <section className="rounded-2xl border border-[#C9E0FF] bg-white p-5 shadow-sm">
            <h2 className="font-display text-base font-bold text-[#07102E]">
              {copy.profile.householdTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-500">{copy.profile.householdDesc}</p>

            <div className="mt-4 space-y-4">
              {householdMembers.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#B6D8FF] bg-[#F6FAFF] px-4 py-4 text-xs text-slate-500">
                  {copy.profile.householdEmpty}
                </p>
              ) : (
                <div className="divide-y divide-[#E3EEFF] rounded-xl border border-[#C9E0FF]">
                  {householdMembers.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F4FF] text-[#0E148B]">
                          <Users className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#07102E]">{member.fullName}</p>
                          <p className="text-slate-500">
                            {member.relationship}
                            {member.phone ? ` · ${member.phone}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveHousehold(member)}
                        aria-label={`Remove ${member.fullName}`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddHousehold} className="space-y-3 border-t border-[#E3EEFF] pt-4">
                {hhError && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {hhError}
                  </p>
                )}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <TextInput
                    aria-label={copy.profile.addHouseholdPlaceholderName}
                    value={hhName}
                    onChange={(e) => setHhName(e.target.value)}
                    placeholder={copy.profile.addHouseholdPlaceholderName}
                  />
                  <TextInput
                    aria-label={copy.profile.addHouseholdPlaceholderRole}
                    value={hhRelationship}
                    onChange={(e) => setHhRelationship(e.target.value)}
                    placeholder={copy.profile.addHouseholdPlaceholderRole}
                  />
                  <TextInput
                    aria-label={copy.profile.addHouseholdPlaceholderPhone}
                    value={hhPhone}
                    onChange={(e) => setHhPhone(e.target.value)}
                    placeholder={copy.profile.addHouseholdPlaceholderPhone}
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingHh || profile.accessStatus !== 'active'}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132795] disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {addingHh ? copy.profile.addingHouseholdBtn : copy.profile.addHouseholdBtn}
                  </span>
                </button>
              </form>
            </div>
          </section>

          {/* Language Toggle */}
          <section className="rounded-2xl border border-[#C9E0FF] bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4FF] text-[#0E148B]">
                <Globe className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="flex-1">
                <h2 className="font-display text-base font-bold text-[#07102E]">
                  {copy.profile.languageTitle}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">{copy.profile.languageDesc}</p>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('en')}
                    className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      lang === 'en'
                        ? 'bg-[#0E148B] text-white'
                        : 'border border-[#C9E0FF] bg-[#EFF6FF] text-[#0E148B] hover:bg-[#DCEBFF]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('sw')}
                    className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      lang === 'sw'
                        ? 'bg-[#0E148B] text-white'
                        : 'border border-[#C9E0FF] bg-[#EFF6FF] text-[#0E148B] hover:bg-[#DCEBFF]'
                    }`}
                  >
                    Kiswahili
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Notifications, Help, Security & Privacy */}
          <section className="rounded-2xl border border-[#C9E0FF] bg-white divide-y divide-[#E3EEFF] shadow-sm">
            <div className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <Bell className="h-5 w-5 text-[#0E148B] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-sm font-bold text-[#07102E]">
                    {copy.profile.notificationsTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">{copy.profile.notificationsDesc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenNotifications}
                className="min-h-[44px] shrink-0 rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#0E148B] hover:bg-[#DCEBFF] cursor-pointer"
              >
                {copy.profile.manageNotificationsBtn}
              </button>
            </div>

            <div className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <LifeBuoy className="h-5 w-5 text-[#0E148B] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-sm font-bold text-[#07102E]">
                    {copy.profile.helpTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">{copy.profile.helpDesc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenSupport}
                className="min-h-[44px] shrink-0 rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#0E148B] hover:bg-[#DCEBFF] cursor-pointer"
              >
                {copy.profile.openSupportBtn}
              </button>
            </div>

            <div className="flex items-start gap-3 p-5">
              <ShieldCheck className="h-5 w-5 text-[#048A1A] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="font-display text-sm font-bold text-[#07102E]">
                  {copy.profile.securityTitle}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">{copy.profile.securityDesc}</p>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <FileText className="h-5 w-5 text-[#0E148B] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-sm font-bold text-[#07102E]">
                    {copy.profile.privacyTitle}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyOpen(true)}
                className="min-h-[44px] shrink-0 rounded-xl border border-[#B6D8FF] bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#0E148B] hover:bg-[#DCEBFF] cursor-pointer"
              >
                {copy.profile.privacyBtn}
              </button>
            </div>

            <div className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <Smartphone className="h-5 w-5 text-[#0E148B] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs text-slate-600">
                  <p className="font-display text-sm font-bold text-[#07102E]">
                    Mavada SmartLock Mobile App
                  </p>
                  <p className="mt-0.5">
                    {lang === 'sw'
                      ? 'Weka programu hii kwenye skrini ya simu yako kwa matumizi ya haraka.'
                      : 'Add Mavada SmartLock to your home screen for one-tap access.'}
                  </p>
                </div>
              </div>
              <PWAInstallButton variant="primary" />
            </div>
          </section>
        </div>
      </div>

      {/* Privacy Notice Modal */}
      <Modal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        title={copy.profile.privacyTitle}
        subtitle="Mavada SmartLock · Mavada Technologies"
        footer={
          <button
            type="button"
            onClick={() => setPrivacyOpen(false)}
            className="min-h-[44px] rounded-xl bg-[#0E148B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#132795] cursor-pointer"
          >
            {copy.states.done}
          </button>
        }
      >
        <div className="space-y-3 text-sm text-slate-600">
          <p>
            Your resident profile, household directory, visitor passes, and door history are
            strictly isolated to your residence and property management team.
          </p>
          <p>
            Temporary visitor PINs expire automatically at the time you choose and can be cancelled
            instantly at any time.
          </p>
          <p>
            No biometric fingerprint data is stored or scanned inside your phone browser. On-lock
            fingerprints are enrolled directly at compatible locks with your estate caretaker.
          </p>
        </div>
      </Modal>

      {/* Log Out Confirmation Modal */}
      <Modal
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        title={copy.profile.confirmLogoutTitle}
        footer={
          <div className="flex w-full gap-3">
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(false)}
              className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {copy.home.cancel}
            </button>
            <button
              type="button"
              onClick={() => {
                setLogoutConfirmOpen(false);
                void onSignOut();
              }}
              className="min-h-[48px] flex-1 rounded-xl bg-red-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
            >
              {copy.profile.confirmLogoutBtn}
            </button>
          </div>
        }
      >
        <p className="text-sm text-slate-600">{copy.profile.confirmLogoutBody}</p>
      </Modal>
    </div>
  );
};
