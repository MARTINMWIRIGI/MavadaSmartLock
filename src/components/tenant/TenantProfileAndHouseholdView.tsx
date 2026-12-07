import React, { useEffect, useState } from 'react';
import { Building2, Plus, Smartphone, Trash2, Users } from 'lucide-react';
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
import { SectionCard } from '../ui/Card';
import { FormField, TextInput } from '../ui/FormControls';

interface TenantProfileAndHouseholdViewProps {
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
}

export const TenantProfileAndHouseholdView: React.FC<TenantProfileAndHouseholdViewProps> = ({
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
}) => {
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [emergencyContact, setEmergencyContact] = useState(profile.emergencyContact ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [hhName, setHhName] = useState('');
  const [hhRelationship, setHhRelationship] = useState('Spouse');
  const [hhPhone, setHhPhone] = useState('');
  const [addingHh, setAddingHh] = useState(false);
  const [hhError, setHhError] = useState<string | null>(null);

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
        title: 'Invalid Name',
        message: 'Full name must be at least 2 characters.',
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
      onNotify({ tone: 'success', title: 'Profile Settings Saved' });
      await onRefresh();
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Update Failed',
        message: err instanceof Error ? err.message : 'Unable to save profile settings.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hhName.trim().length < 2) {
      setHhError('Enter household member full name.');
      return;
    }
    setHhError(null);
    setAddingHh(true);
    try {
      await addOwnHouseholdMember(
        authCtx,
        {
          fullName: hhName.trim(),
          relationship: hhRelationship.trim() || 'Family Member',
          phone: hhPhone.trim(),
        },
        profile.email
      );
      setHhName('');
      setHhPhone('');
      onNotify({ tone: 'success', title: 'Household Member Added', message: hhName.trim() });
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
      onNotify({ tone: 'info', title: 'Household Member Removed', message: member.fullName });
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
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Property & Unit Information */}
        <div className="lg:col-span-6 space-y-6">
          <SectionCard
            title="Property & Unit Information"
            description="Your verified residence hierarchy and lease assignment"
          >
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Property Organisation</dt>
                <dd className="mt-1 font-semibold text-slate-900">{organisation.name}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Estate &amp; Location</dt>
                <dd className="mt-1 font-semibold text-slate-900">
                  {estate ? `${estate.name} · ${estate.location}` : 'Assigned Estate'}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Building &amp; Floor</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {building?.name ?? '—'} · {floor?.label ?? '—'}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Unit &amp; Type</dt>
                <dd className="mt-1 font-semibold text-slate-900">
                  {unit ? `${unit.unitCode} (${unit.unitType})` : 'Unassigned'}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Lease Period</dt>
                <dd className="mt-1 font-mono tabular-nums text-slate-900">
                  {profile.leaseStart && profile.leaseEnd
                    ? `${profile.leaseStart} → ${profile.leaseEnd}`
                    : 'Not specified'}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Resident Access Status</dt>
                <dd
                  className={`mt-1 font-semibold capitalize ${
                    profile.accessStatus === 'active'
                      ? 'text-emerald-700'
                      : profile.accessStatus === 'suspended'
                      ? 'text-amber-700'
                      : 'text-red-700'
                  }`}
                >
                  {profile.accessStatus}
                </dd>
              </div>
            </dl>
            <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <Building2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>
                Estate Management Contact: {organisation.primaryContact}
                {organisation.primaryContactEmail ? ` (${organisation.primaryContactEmail})` : ''}
              </span>
            </div>
          </SectionCard>

          {/* Household Member Management */}
          <SectionCard
            title="Household Members"
            description="Manage family members or co-residents linked to your unit"
          >
            <div className="space-y-4">
              {householdMembers.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-4 py-4 text-xs text-slate-500">
                  No additional household members registered on {unit?.unitCode ?? 'your unit'}.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {householdMembers.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Users className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">{member.fullName}</p>
                          <p className="text-slate-500">
                            {member.relationship} {member.phone ? `· ${member.phone}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveHousehold(member)}
                        aria-label={`Remove ${member.fullName}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddHousehold} className="space-y-3 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold text-slate-900">Add Household Member</p>
                {hhError && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {hhError}
                  </p>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <TextInput
                    aria-label="Household member full name"
                    value={hhName}
                    onChange={(e) => setHhName(e.target.value)}
                    placeholder="Full name"
                  />
                  <TextInput
                    aria-label="Relationship"
                    value={hhRelationship}
                    onChange={(e) => setHhRelationship(e.target.value)}
                    placeholder="Spouse / Dependent"
                  />
                  <TextInput
                    aria-label="Phone number"
                    value={hhPhone}
                    onChange={(e) => setHhPhone(e.target.value)}
                    placeholder="+254 712 000 000"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingHh || profile.accessStatus !== 'active'}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{addingHh ? 'Adding...' : 'Add Household Member'}</span>
                </button>
              </form>
            </div>
          </SectionCard>
        </div>

        {/* Profile Settings & Mobile PWA Install */}
        <div className="lg:col-span-6 space-y-6">
          <SectionCard
            title="Profile Settings"
            description="Update your resident contact information and emergency details"
          >
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <FormField id="tp-email" label="Registered Email (Read-Only)">
                <TextInput id="tp-email" value={profile.email} disabled className="bg-slate-50" />
              </FormField>
              <FormField id="tp-name" label="Full Name">
                <TextInput
                  id="tp-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </FormField>
              <FormField id="tp-phone" label="Mobile Phone">
                <TextInput
                  id="tp-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 712 340 118"
                />
              </FormField>
              <FormField id="tp-emerg" label="Emergency Contact">
                <TextInput
                  id="tp-emerg"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Contact name and phone"
                />
              </FormField>
              {profile.nationalIdMasked && (
                <p className="text-xs text-slate-500">
                  Verified Identity Reference: <span className="font-mono">{profile.nationalIdMasked}</span>
                </p>
              )}
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0A192F] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
              >
                {savingProfile ? 'Saving Profile...' : 'Save Profile Settings'}
              </button>
            </form>
          </SectionCard>

          <SectionCard
            title="Mobile Resident App (PWA)"
            description="Install Mavada SmartLock on Android or iOS for rapid home-screen access"
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3 text-xs text-slate-600">
                <Smartphone className="h-5 w-5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  Designed mobile-first with standalone launch, offline status caching, and
                  48px touch controls for daily gate and unit access.
                </p>
              </div>
              <PWAInstallButton variant="primary" />
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
};
