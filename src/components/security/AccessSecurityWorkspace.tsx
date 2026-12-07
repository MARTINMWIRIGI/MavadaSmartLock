import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileClock,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Siren,
  XCircle,
} from 'lucide-react';
import {
  advanceRemoteAccessCommand,
  createAccessPermissionRule,
  createEmergencyAccessRequestRecord,
  createSecurityIncidentRecord,
  createUserDeviceAssignment,
  decideEmergencyAccessRequestRecord,
  demoAccessSecurityStore,
  fetchAccessSecurityWorkspace,
  requestRemoteAccessCommand,
  simulateSecurityAccessEvent,
  testRemoteCommandReplayProtection,
  updateAccessPermissionRuleStatus,
  updateSecurityIncidentStatus,
  updateTenantAccessStatusWithAudit,
} from '../../services/accessSecurityService';
import { COMMAND_STAGE_LABELS } from '../../services/commandSecurity';
import type { ServiceAuthContext } from '../../services/propertyService';
import type {
  AccessPermissionLevel,
  AccessPermissionScope,
  AccessSecurityWorkspaceData,
  AccessSubjectType,
  RemoteAccessCommandRecord,
  RemoteCommandLifecycleState,
  SecurityIncidentRecord,
  TenantAccessStatus,
} from '../../types/portal';
import { MetricCard, SectionCard } from '../ui/Card';
import { FormField, SelectInput, TextInput } from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { InlineNotice } from '../ui/ToastContainer';

interface AccessSecurityWorkspaceProps {
  scopeMode: 'global' | 'organisation';
  organisationId?: string;
  authCtx: ServiceAuthContext;
  actor: { name: string; email: string; role: string };
  canManagePermissions: boolean;
  canAuthoriseCommands: boolean;
  onNotify: (opts: {
    tone: 'success' | 'info' | 'warning' | 'alert';
    title: string;
    message?: string;
  }) => void;
}

type SecuritySubTab = 'commands' | 'permissions' | 'events' | 'incidents' | 'audit';

const LIFECYCLE_STEPS: RemoteCommandLifecycleState[] = [
  'requested',
  'authorised',
  'sent',
  'acknowledged',
  'physically_confirmed',
];

export const AccessSecurityWorkspace: React.FC<AccessSecurityWorkspaceProps> = ({
  scopeMode,
  organisationId,
  authCtx,
  actor,
  canManagePermissions,
  canAuthoriseCommands,
  onNotify,
}) => {
  const isSuperAdmin = scopeMode === 'global';
  const [subTab, setSubTab] = useState<SecuritySubTab>('commands');
  const [workspace, setWorkspace] = useState<AccessSecurityWorkspaceData>(() =>
    demoAccessSecurityStore.getWorkspace(organisationId, isSuperAdmin)
  );
  const [loading, setLoading] = useState(false);

  // Command workflow state
  const [cmdDeviceId, setCmdDeviceId] = useState('');
  const [cmdAction, setCmdAction] =
    useState<RemoteAccessCommandRecord['commandAction']>('unlock');
  const [cmdTtl, setCmdTtl] = useState(45);

  // Event filters
  const [eventSearch, setEventSearch] = useState('');
  const [eventOutcomeFilter, setEventOutcomeFilter] = useState<
    'all' | 'granted' | 'failed_only' | 'tamper_only'
  >('all');
  const [eventActorFilter, setEventActorFilter] = useState<
    'all' | 'Tenant' | 'Staff' | 'Visitor' | 'Emergency' | 'Simulator'
  >('all');
  const [eventDeviceFilter, setEventDeviceFilter] = useState('all');

  // Modals
  const [permModalOpen, setPermModalOpen] = useState(false);
  const [permSubjectType, setPermSubjectType] = useState<AccessSubjectType>('staff');
  const [permSubjectName, setPermSubjectName] = useState('');
  const [permSubjectRole, setPermSubjectRole] = useState('security_officer');
  const [permScopeType, setPermScopeType] = useState<AccessPermissionScope>('access_point');
  const [permScopeId, setPermScopeId] = useState('');
  const [permLevel, setPermLevel] = useState<AccessPermissionLevel>('entry');
  const [permSchedule, setPermSchedule] = useState('06:00–22:00 EAT Daily');
  const [permReason, setPermReason] = useState('');

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [asgSubjectType, setAsgSubjectType] = useState<AccessSubjectType>('staff');
  const [asgSubjectName, setAsgSubjectName] = useState('');
  const [asgSubjectRole, setAsgSubjectRole] = useState('caretaker');
  const [asgDeviceId, setAsgDeviceId] = useState('');
  const [asgReason, setAsgReason] = useState('');

  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [emgDeviceId, setEmgDeviceId] = useState('');
  const [emgRef, setEmgRef] = useState('');
  const [emgJustification, setEmgJustification] = useState('');

  const [incidentModalOpen, setIncidentModalOpen] = useState(false);
  const [incDeviceId, setIncDeviceId] = useState('');
  const [incType, setIncType] = useState<SecurityIncidentRecord['incidentType']>('tamper_alert');
  const [incSeverity, setIncSeverity] = useState<SecurityIncidentRecord['severity']>('high');
  const [incTitle, setIncTitle] = useState('');
  const [incSummary, setIncSummary] = useState('');

  const activeOrgId = organisationId || workspace.organisations[0]?.id || 'org-01';

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAccessSecurityWorkspace(authCtx, organisationId, isSuperAdmin);
      setWorkspace(data);
      if (data.devices.length > 0) {
        setCmdDeviceId((prev) =>
          prev && data.devices.some((d) => d.id === prev) ? prev : data.devices[0].id
        );
        setAsgDeviceId((prev) =>
          prev && data.devices.some((d) => d.id === prev) ? prev : data.devices[0].id
        );
        setEmgDeviceId((prev) =>
          prev && data.devices.some((d) => d.id === prev) ? prev : data.devices[0].id
        );
        setIncDeviceId((prev) =>
          prev && data.devices.some((d) => d.id === prev) ? prev : data.devices[0].id
        );
      }
      if (data.accessPoints.length > 0 && !permScopeId) {
        setPermScopeId(data.accessPoints[0].id);
      }
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Access Security Sync Error',
        message: err instanceof Error ? err.message : 'Unable to load security workspace.',
      });
    } finally {
      setLoading(false);
    }
  }, [authCtx, organisationId, isSuperAdmin, permScopeId, onNotify]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return workspace.accessEvents.filter((evt) => {
      if (eventOutcomeFilter === 'granted' && evt.outcome !== 'granted') return false;
      if (
        eventOutcomeFilter === 'failed_only' &&
        !['denied', 'failed', 'blocked_interlock', 'expired'].includes(evt.outcome)
      ) {
        return false;
      }
      if (
        eventOutcomeFilter === 'tamper_only' &&
        evt.eventCategory !== 'tamper_alert' &&
        evt.outcome !== 'tamper_detected'
      ) {
        return false;
      }
      if (eventActorFilter !== 'all' && evt.actorType !== eventActorFilter) return false;
      if (eventDeviceFilter !== 'all' && evt.deviceId !== eventDeviceFilter) return false;
      if (!q) return true;
      return (
        evt.actorName.toLowerCase().includes(q) ||
        evt.accessPointName.toLowerCase().includes(q) ||
        evt.deviceId.toLowerCase().includes(q) ||
        (evt.failureReason ?? '').toLowerCase().includes(q)
      );
    });
  }, [
    workspace.accessEvents,
    eventSearch,
    eventOutcomeFilter,
    eventActorFilter,
    eventDeviceFilter,
  ]);

  const failedCount = workspace.accessEvents.filter((e) =>
    ['denied', 'failed', 'blocked_interlock', 'expired'].includes(e.outcome)
  ).length;
  const tamperCount = workspace.accessEvents.filter(
    (e) => e.eventCategory === 'tamper_alert' || e.outcome === 'tamper_detected'
  ).length;
  const openIncidentsCount = workspace.incidents.filter((i) => i.status !== 'resolved').length;
  const pendingEmergencyCount = workspace.emergencyRequests.filter(
    (r) => r.status === 'requested' || r.status === 'authorised' || r.status === 'active'
  ).length;

  const handleRequestCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmdDeviceId) return;
    try {
      const targetDevice = workspace.devices.find((d) => d.id === cmdDeviceId);
      const created = await requestRemoteAccessCommand(
        authCtx,
        {
          organisationId: targetDevice?.organisationId ?? activeOrgId,
          deviceId: cmdDeviceId,
          commandAction: cmdAction,
          actorName: actor.name,
          actorEmail: actor.email,
          actorRole: actor.role,
          ttlSeconds: cmdTtl,
        },
        isSuperAdmin
      );
      await loadWorkspace();
      onNotify({
        tone: 'info',
        title: `Command ${created.lifecycleState.toUpperCase()} (Simulated)`,
        message: `Nonce ${created.nonce} issued for ${created.deviceId}. Not yet sent or physically verified.`,
      });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Command Request Rejected',
        message: err instanceof Error ? err.message : 'Unable to initiate command.',
      });
    }
  };

  const handleAdvanceCommand = async (
    cmd: RemoteAccessCommandRecord,
    targetState: Exclude<RemoteCommandLifecycleState, 'requested'>,
    forceExpire = false
  ) => {
    try {
      const next = await advanceRemoteAccessCommand(
        authCtx,
        cmd.id,
        targetState,
        { email: actor.email, role: actor.role },
        organisationId,
        isSuperAdmin,
        { forceExpire }
      );
      await loadWorkspace();
      const stageMeta = COMMAND_STAGE_LABELS[next.lifecycleState];
      onNotify({
        tone:
          next.lifecycleState === 'physically_confirmed'
            ? 'success'
            : next.lifecycleState === 'failed' || next.lifecycleState === 'expired'
            ? 'alert'
            : 'info',
        title: `${cmd.deviceId}: ${stageMeta.label}`,
        message: next.failureReason || stageMeta.explanation,
      });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Command Transition Failed',
        message: err instanceof Error ? err.message : 'Unable to advance command.',
      });
    }
  };

  const handleReplayTest = async (cmd: RemoteAccessCommandRecord) => {
    try {
      const res = await testRemoteCommandReplayProtection(authCtx, cmd.id, {
        email: actor.email,
        role: actor.role,
      });
      await loadWorkspace();
      onNotify({
        tone: res.blocked ? 'warning' : 'alert',
        title: 'Replay Attack Blocked & Logged',
        message: res.reason,
      });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Replay Check Error',
        message: err instanceof Error ? err.message : 'Error running replay check.',
      });
    }
  };

  const handleCreatePermission = async (e: React.FormEvent) => {
    e.preventDefault();
    const ap = workspace.accessPoints.find((a) => a.id === permScopeId);
    try {
      await createAccessPermissionRule(
        authCtx,
        {
          organisationId: ap?.organisationId ?? activeOrgId,
          subjectType: permSubjectType,
          subjectRef: `subj-${Date.now().toString(36)}`,
          subjectName: permSubjectName,
          subjectRole: permSubjectRole,
          scopeType: permScopeType,
          scopeId: permScopeId || 'scope-default',
          scopeLabel: ap?.name ?? 'Organisation Scope',
          permissionLevel: permLevel,
          scheduleSummary: permSchedule,
          reason: permReason,
        },
        { email: actor.email, role: actor.role }
      );
      setPermModalOpen(false);
      setPermSubjectName('');
      setPermReason('');
      await loadWorkspace();
      onNotify({ tone: 'success', title: 'Access Permission Granted & Audited' });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Permission Grant Failed',
        message: err instanceof Error ? err.message : 'Unable to create rule.',
      });
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    const dev = workspace.devices.find((d) => d.id === asgDeviceId);
    try {
      await createUserDeviceAssignment(
        authCtx,
        {
          organisationId: dev?.organisationId ?? activeOrgId,
          subjectType: asgSubjectType,
          subjectRef: `usr-${Date.now().toString(36)}`,
          subjectName: asgSubjectName,
          subjectRole: asgSubjectRole,
          deviceId: asgDeviceId,
          reason: asgReason,
        },
        { email: actor.email, role: actor.role },
        isSuperAdmin
      );
      setAssignModalOpen(false);
      setAsgSubjectName('');
      setAsgReason('');
      await loadWorkspace();
      onNotify({ tone: 'success', title: `Assigned ${asgSubjectName} to ${asgDeviceId}` });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Assignment Failed',
        message: err instanceof Error ? err.message : 'Unable to assign user to device.',
      });
    }
  };

  const handleTenantStatusChange = async (tenantId: string, nextStatus: TenantAccessStatus) => {
    try {
      await updateTenantAccessStatusWithAudit(
        authCtx,
        activeOrgId,
        tenantId,
        nextStatus,
        `Updated via Security Access Control by ${actor.name}`,
        { email: actor.email, role: actor.role }
      );
      await loadWorkspace();
      onNotify({
        tone: nextStatus === 'active' ? 'success' : 'warning',
        title: `Tenant Access Status: ${nextStatus.toUpperCase()}`,
        message: 'Linked device assignments and permission change log updated.',
      });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Status Update Failed',
        message: err instanceof Error ? err.message : 'Unable to update tenant access status.',
      });
    }
  };

  const handleCreateEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    const dev = workspace.devices.find((d) => d.id === emgDeviceId);
    try {
      await createEmergencyAccessRequestRecord(
        authCtx,
        {
          organisationId: dev?.organisationId ?? activeOrgId,
          deviceId: emgDeviceId,
          incidentReference: emgRef,
          justification: emgJustification,
          requestedByName: actor.name,
          requestedByRole: actor.role,
        },
        actor.email,
        isSuperAdmin
      );
      setEmergencyModalOpen(false);
      setEmgRef('');
      setEmgJustification('');
      await loadWorkspace();
      onNotify({ tone: 'warning', title: 'Emergency Access Request Logged' });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Emergency Request Failed',
        message: err instanceof Error ? err.message : 'Unable to submit emergency request.',
      });
    }
  };

  const handleCreateIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    const dev = workspace.devices.find((d) => d.id === incDeviceId);
    try {
      await createSecurityIncidentRecord(
        authCtx,
        {
          organisationId: dev?.organisationId ?? activeOrgId,
          deviceId: incDeviceId,
          incidentType: incType,
          severity: incSeverity,
          title: incTitle,
          summary: incSummary,
        },
        { email: actor.email, role: actor.role },
        isSuperAdmin
      );
      setIncidentModalOpen(false);
      setIncTitle('');
      setIncSummary('');
      await loadWorkspace();
      onNotify({ tone: 'alert', title: 'Security Incident Recorded' });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Incident Creation Failed',
        message: err instanceof Error ? err.message : 'Unable to record security incident.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <InlineNotice
        tone="info"
        title="Authenticated Security Architecture (No Unauthenticated Unlock Endpoints)"
        message="Remote commands require authenticated RBAC authorization, device identity verification, short-lived TTL signing, and one-time nonce replay protection. Commands Sent or Acknowledged are NEVER displayed as physically verified unlocks."
      />

      <section aria-label="Security overview metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Active Access Permissions"
          value={workspace.permissions.filter((p) => p.status === 'active').length}
          detail={`${workspace.deviceAssignments.length} user-device bindings`}
        />
        <MetricCard
          label="Failed & Denied Events"
          value={failedCount}
          detail={`${tamperCount} tamper alerts logged`}
          tone={failedCount > 0 ? 'alert' : 'default'}
        />
        <MetricCard
          label="Open Security Incidents"
          value={openIncidentsCount}
          detail={`${workspace.incidents.length} total recorded`}
          tone={openIncidentsCount > 0 ? 'alert' : 'default'}
        />
        <MetricCard
          label="Emergency Requests"
          value={pendingEmergencyCount}
          detail={`${workspace.remoteCommands.length} signed remote commands`}
          tone="accent"
        />
      </section>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              ['commands', 'Signed Command Workflow'],
              ['permissions', 'Permissions & Devices'],
              ['events', 'Access, Failed & Tamper'],
              ['incidents', 'Incidents & Emergency'],
              ['audit', 'Permission & Audit Trail'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                subTab === id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadWorkspace()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Sync Records</span>
        </button>
      </div>

      {/* SUB-TAB 1: 7-STAGE SIGNED REMOTE ACCESS COMMAND WORKFLOW */}
      {subTab === 'commands' && (
        <div className="space-y-6">
          <SectionCard
            title="Issue Signed Short-Lived Remote Command (Simulated)"
            description="Requires authenticated RBAC approval. Mints device-scoped HMAC/Ed25519 envelope with expiry & one-time nonce."
          >
            <form onSubmit={handleRequestCommand} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <FormField id="cmd-device" label="Target Device (Device Identity)">
                <SelectInput
                  id="cmd-device"
                  value={cmdDeviceId}
                  onChange={(e) => setCmdDeviceId(e.target.value)}
                >
                  {workspace.devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.id} · {d.accessPointName}
                    </option>
                  ))}
                </SelectInput>
              </FormField>

              <FormField id="cmd-action" label="Command Action">
                <SelectInput
                  id="cmd-action"
                  value={cmdAction}
                  onChange={(e) =>
                    setCmdAction(e.target.value as RemoteAccessCommandRecord['commandAction'])
                  }
                >
                  <option value="unlock">Unlock (Simulated)</option>
                  <option value="lock">Lock (Simulated)</option>
                  <option value="emergency_unlock">Emergency Unlock (Simulated)</option>
                  <option value="status_probe">Status Probe</option>
                </SelectInput>
              </FormField>

              <FormField id="cmd-ttl" label="Command TTL (Seconds)">
                <SelectInput
                  id="cmd-ttl"
                  value={String(cmdTtl)}
                  onChange={(e) => setCmdTtl(Number(e.target.value))}
                >
                  <option value="15">15s (Strict Short TTL)</option>
                  <option value="45">45s (Standard Signed TTL)</option>
                  <option value="120">120s (Gate Window)</option>
                </SelectInput>
              </FormField>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={!canAuthoriseCommands || !cmdDeviceId}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-50 cursor-pointer"
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  <span>Request Signed Command</span>
                </button>
              </div>
            </form>
          </SectionCard>

          <SectionCard
            title="Remote Command Lifecycle Pipeline (7 Explicit States)"
            description="Commands distinguish Requested, Authorised, Sent, Acknowledged, Physically Confirmed (Simulated), Failed, and Expired."
            noPadding
          >
            <div className="divide-y divide-slate-200">
              {workspace.remoteCommands.map((cmd) => {
                const meta = COMMAND_STAGE_LABELS[cmd.lifecycleState];
                const isSentOrAck =
                  cmd.lifecycleState === 'sent' || cmd.lifecycleState === 'acknowledged';
                return (
                  <div key={cmd.id} className="p-5 space-y-4">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-slate-900">{cmd.id}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-blue-700">{cmd.simulationLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{cmd.deviceId}</span>
                          <span aria-hidden="true">·</span>
                          <span className="uppercase font-semibold text-slate-800">
                            {cmd.commandAction.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-900">
                          {cmd.accessPointName} · Requested by {cmd.actorName} ({cmd.actorRole})
                        </p>
                      </div>

                      <div className="text-xs sm:text-right">
                        <p
                          className={`font-semibold ${
                            cmd.lifecycleState === 'physically_confirmed'
                              ? 'text-emerald-700'
                              : cmd.lifecycleState === 'failed' || cmd.lifecycleState === 'expired'
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {meta.label}
                        </p>
                        <p className="text-[11px] text-slate-500">{meta.explanation}</p>
                      </div>
                    </div>

                    {/* Explicit Unconfirmed Warning when Sent or Acknowledged */}
                    {isSentOrAck && (
                      <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                        <span>
                          <strong>Lock NOT Physically Verified:</strong> Command state is{' '}
                          <strong>{cmd.lifecycleState.toUpperCase()}</strong>. Transport receipt is
                          strictly separated from physical lock sensor confirmation.
                        </span>
                      </div>
                    )}

                    {/* 5-step forward stepper + failure/expiry terminal indicator */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                      {LIFECYCLE_STEPS.map((step, i) => {
                        const activeIdx = LIFECYCLE_STEPS.indexOf(cmd.lifecycleState);
                        const reached =
                          activeIdx >= i &&
                          cmd.lifecycleState !== 'failed' &&
                          cmd.lifecycleState !== 'expired';
                        return (
                          <div
                            key={step}
                            className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                              reached
                                ? step === 'physically_confirmed'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold'
                                  : 'border-blue-300 bg-blue-50 text-blue-900 font-medium'
                                : 'border-slate-200 bg-slate-50 text-slate-500'
                            }`}
                          >
                            {i + 1}. {COMMAND_STAGE_LABELS[step].label}
                          </div>
                        );
                      })}
                      <div
                        className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                          cmd.lifecycleState === 'failed' || cmd.lifecycleState === 'expired'
                            ? 'border-red-300 bg-red-50 text-red-900 font-semibold'
                            : 'border-slate-200 bg-slate-50 text-slate-400'
                        }`}
                      >
                        {cmd.lifecycleState === 'expired' ? 'Expired (TTL)' : 'Failed / Expired'}
                      </div>
                    </div>

                    {/* Cryptographic envelope metadata */}
                    <div className="grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 text-[11px] font-mono text-slate-600 sm:grid-cols-3 tabular-nums">
                      <div className="truncate">Device Key: {cmd.deviceKeyId}</div>
                      <div className="truncate">Nonce: {cmd.nonce}</div>
                      <div className="truncate">Sig: {cmd.commandSignature.slice(0, 22)}...</div>
                      <div className="truncate">Issued: {cmd.issuedAt.slice(0, 19).replace('T', ' ')}</div>
                      <div className="truncate">Expires: {cmd.expiresAt.slice(0, 19).replace('T', ' ')}</div>
                      <div className="truncate">{cmd.signatureAlgorithm}</div>
                    </div>

                    {cmd.failureReason && (
                      <p className="text-xs font-medium text-red-700">Reason: {cmd.failureReason}</p>
                    )}

                    {/* Workflow transition controls */}
                    {canAuthoriseCommands && (
                      <div className="flex flex-wrap items-center gap-2">
                        {cmd.lifecycleState === 'requested' && (
                          <button
                            type="button"
                            onClick={() => void handleAdvanceCommand(cmd, 'authorised')}
                            className="min-h-[36px] rounded-lg bg-[#0A192F] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                          >
                            2. Authorise &amp; Sign
                          </button>
                        )}
                        {cmd.lifecycleState === 'authorised' && (
                          <button
                            type="button"
                            onClick={() => void handleAdvanceCommand(cmd, 'sent')}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>3. Send Envelope</span>
                          </button>
                        )}
                        {cmd.lifecycleState === 'sent' && (
                          <button
                            type="button"
                            onClick={() => void handleAdvanceCommand(cmd, 'acknowledged')}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>4. Device Acknowledge (Consume Nonce)</span>
                          </button>
                        )}
                        {cmd.lifecycleState === 'acknowledged' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleAdvanceCommand(cmd, 'physically_confirmed')}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>5. Confirm Physical State (Simulated)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleReplayTest(cmd)}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 cursor-pointer"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Test Replay Rejection</span>
                            </button>
                          </>
                        )}
                        {['requested', 'authorised', 'sent', 'acknowledged'].includes(
                          cmd.lifecycleState
                        ) && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleAdvanceCommand(cmd, 'failed')}
                              className="min-h-[36px] rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              Mark Failed
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleAdvanceCommand(cmd, 'expired', true)}
                              className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Simulate TTL Expiry
                            </button>
                          </>
                        )}
                        {cmd.lifecycleState === 'physically_confirmed' && (
                          <button
                            type="button"
                            onClick={() => void handleReplayTest(cmd)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 cursor-pointer"
                          >
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Test Replay Rejection</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </SectionCard>
        </div>
      )}

      {/* SUB-TAB 2: PERMISSIONS, TENANT/STAFF/VISITOR ACCESS & USER-DEVICE ASSIGNMENTS */}
      {subTab === 'permissions' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SectionCard
              title="Access Permissions (Tenants, Staff & Visitors)"
              description="Granular property/device policies with automatic change logging."
              noPadding
              action={
                canManagePermissions && (
                  <button
                    type="button"
                    onClick={() => setPermModalOpen(true)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#0A192F] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Grant Permission</span>
                  </button>
                )
              }
            >
              <div className="divide-y divide-slate-100">
                {workspace.permissions.map((perm) => (
                  <div key={perm.id} className="px-5 py-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        {perm.subjectName} ({perm.subjectType} · {perm.subjectRole})
                      </span>
                      <span
                        className={`font-semibold capitalize ${
                          perm.status === 'active'
                            ? 'text-emerald-700'
                            : perm.status === 'suspended'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        {perm.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">
                      {perm.scopeLabel} · Level: {perm.permissionLevel.replace('_', ' ')}
                    </p>
                    <p className="text-[11px] text-slate-500">{perm.scheduleSummary}</p>
                    {canManagePermissions && (
                      <div className="flex items-center gap-2 pt-1">
                        {perm.status !== 'active' && (
                          <button
                            type="button"
                            onClick={() =>
                              void updateAccessPermissionRuleStatus(
                                authCtx,
                                perm.id,
                                'active',
                                { email: actor.email, role: actor.role },
                                organisationId,
                                isSuperAdmin,
                                'Re-activated by management'
                              ).then(loadWorkspace)
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Activate
                          </button>
                        )}
                        {perm.status === 'active' && (
                          <button
                            type="button"
                            onClick={() =>
                              void updateAccessPermissionRuleStatus(
                                authCtx,
                                perm.id,
                                'suspended',
                                { email: actor.email, role: actor.role },
                                organisationId,
                                isSuperAdmin,
                                'Temporarily suspended'
                              ).then(loadWorkspace)
                            }
                            className="rounded border border-amber-200 px-2 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-50 cursor-pointer"
                          >
                            Suspend
                          </button>
                        )}
                        {perm.status !== 'revoked' && (
                          <button
                            type="button"
                            onClick={() =>
                              void updateAccessPermissionRuleStatus(
                                authCtx,
                                perm.id,
                                'revoked',
                                { email: actor.email, role: actor.role },
                                organisationId,
                                isSuperAdmin,
                                'Revoked by administrator'
                              ).then(loadWorkspace)
                            }
                            className="rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard
              title="User-to-Device Assignments"
              description="Explicit device entitlements mapped per tenant, staff member, or visitor."
              noPadding
              action={
                canManagePermissions && (
                  <button
                    type="button"
                    onClick={() => setAssignModalOpen(true)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Bind User to Device</span>
                  </button>
                )
              }
            >
              <div className="divide-y divide-slate-100">
                {workspace.deviceAssignments.map((asg) => (
                  <div key={asg.id} className="px-5 py-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        {asg.subjectName} ({asg.subjectRole})
                      </span>
                      <span className="font-mono font-semibold text-blue-700">{asg.deviceId}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{asg.accessPointName}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 capitalize">
                      Status: {asg.status} · Assigned by {asg.assignedBy}
                    </p>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>

          <SectionCard
            title="Tenant Access Status Control"
            description="Suspending or revoking a tenant immediately pauses linked device assignments and writes an audit record."
            noPadding
          >
            <div className="divide-y divide-slate-100">
              {workspace.tenants.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {t.fullName} <span className="text-xs text-slate-500">· {t.email}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      Status:{' '}
                      <span
                        className={`font-semibold capitalize ${
                          t.accessStatus === 'active'
                            ? 'text-emerald-700'
                            : t.accessStatus === 'suspended'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        {t.accessStatus}
                      </span>{' '}
                      · Lease {t.leaseStart ?? '—'} → {t.leaseEnd ?? '—'}
                    </p>
                  </div>
                  {canManagePermissions && (
                    <div className="flex items-center gap-2 shrink-0">
                      {(['active', 'suspended', 'revoked'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={t.accessStatus === st}
                          onClick={() => void handleTenantStatusChange(t.id, st)}
                          className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium capitalize cursor-pointer ${
                            t.accessStatus === st
                              ? 'bg-slate-900 text-white'
                              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {/* SUB-TAB 3: ACCESS EVENTS, FILTERS, FAILED ACCESS & TAMPER EVENTS */}
      {subTab === 'events' && (
        <SectionCard
          title="Access Events, Failed Attempts & Tamper Records (Simulated)"
          description="Filter by actor category, device, or security outcome (granted, failed/denied, tamper)."
          noPadding
          action={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void simulateSecurityAccessEvent(
                    authCtx,
                    {
                      organisationId: activeOrgId,
                      deviceId: cmdDeviceId || workspace.devices[0]?.id || 'MVD-SIM-1042',
                      actorName: 'Unrecognised Keypad PIN',
                      actorType: 'Simulator',
                      eventCategory: 'failed_access',
                      outcome: 'denied',
                      method: 'Keypad PIN Verification (Simulated)',
                      failureReason: 'Simulated invalid credential attempt',
                    },
                    { email: actor.email, role: actor.role },
                    isSuperAdmin
                  ).then(() => {
                    void loadWorkspace();
                    onNotify({ tone: 'warning', title: 'Failed Access Event Logged (Simulated)' });
                  })
                }
                className="min-h-[36px] rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 cursor-pointer"
              >
                + Simulate Failed Access
              </button>
              <button
                type="button"
                onClick={() =>
                  void simulateSecurityAccessEvent(
                    authCtx,
                    {
                      organisationId: activeOrgId,
                      deviceId: cmdDeviceId || workspace.devices[0]?.id || 'MVD-SIM-1042',
                      actorName: 'Enclosure Switch',
                      actorType: 'Simulator',
                      eventCategory: 'tamper_alert',
                      outcome: 'tamper_detected',
                      method: 'Enclosure Tamper Sensor (Simulated)',
                      failureReason: 'Simulated housing cover opened without maintenance mode',
                    },
                    { email: actor.email, role: actor.role },
                    isSuperAdmin
                  ).then(() => {
                    void loadWorkspace();
                    onNotify({
                      tone: 'alert',
                      title: 'Tamper Event & Incident Created (Simulated)',
                    });
                  })
                }
                className="min-h-[36px] rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-800 cursor-pointer"
              >
                + Simulate Tamper Event
              </button>
            </div>
          }
        >
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3.5">
            <div className="relative w-56">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <TextInput
                type="search"
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
                placeholder="Search actor, door, reason..."
                className="pl-9 min-h-[36px]"
              />
            </div>

            <SelectInput
              aria-label="Filter event outcome"
              value={eventOutcomeFilter}
              onChange={(e) =>
                setEventOutcomeFilter(
                  e.target.value as 'all' | 'granted' | 'failed_only' | 'tamper_only'
                )
              }
              className="w-48 min-h-[36px]"
            >
              <option value="all">All Access Outcomes</option>
              <option value="granted">Granted Only</option>
              <option value="failed_only">Failed / Denied Only</option>
              <option value="tamper_only">Tamper Events Only</option>
            </SelectInput>

            <SelectInput
              aria-label="Filter actor type"
              value={eventActorFilter}
              onChange={(e) =>
                setEventActorFilter(
                  e.target.value as 'all' | 'Tenant' | 'Staff' | 'Visitor' | 'Emergency' | 'Simulator'
                )
              }
              className="w-40 min-h-[36px]"
            >
              <option value="all">All Actor Types</option>
              <option value="Tenant">Tenant</option>
              <option value="Staff">Staff</option>
              <option value="Visitor">Visitor</option>
              <option value="Emergency">Emergency</option>
              <option value="Simulator">Simulator</option>
            </SelectInput>

            <SelectInput
              aria-label="Filter by device"
              value={eventDeviceFilter}
              onChange={(e) => setEventDeviceFilter(e.target.value)}
              className="w-44 min-h-[36px]"
            >
              <option value="all">All Devices</option>
              {workspace.devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id}
                </option>
              ))}
            </SelectInput>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredEvents.map((evt) => (
              <div key={evt.id} className="px-5 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-900">{evt.deviceId}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-blue-700">{evt.simulationLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold uppercase ${
                        evt.outcome === 'granted'
                          ? 'text-emerald-700'
                          : evt.outcome === 'tamper_detected'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {evt.outcome.replace('_', ' ')}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-slate-400">{evt.occurredAt}</span>
                </div>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {evt.accessPointName} — {evt.actorName} ({evt.actorType})
                </p>
                <p className="text-xs text-slate-600">
                  Method: {evt.method}
                  {evt.failureReason ? ` · Detail: ${evt.failureReason}` : ''}
                </p>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* SUB-TAB 4: SECURITY INCIDENTS & EMERGENCY ACCESS REQUESTS */}
      {subTab === 'incidents' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SectionCard
            title="Security Incident Records"
            description="Track tamper alerts, repeated access failures, interlock faults, and replay blocks."
            noPadding
            action={
              <button
                type="button"
                onClick={() => setIncidentModalOpen(true)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#0A192F] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log Incident</span>
              </button>
            }
          >
            <div className="divide-y divide-slate-100">
              {workspace.incidents.map((inc) => (
                <div key={inc.id} className="px-5 py-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-slate-900">
                      {inc.id} · {inc.deviceId}
                    </span>
                    <span
                      className={`font-semibold uppercase ${
                        inc.severity === 'critical' || inc.severity === 'high'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {inc.severity} · {inc.status}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{inc.title}</p>
                  <p className="text-xs text-slate-600">{inc.summary}</p>
                  {canManagePermissions && inc.status !== 'resolved' && (
                    <div className="flex items-center gap-2 pt-1">
                      {inc.status === 'open' && (
                        <button
                          type="button"
                          onClick={() =>
                            void updateSecurityIncidentStatus(
                              authCtx,
                              inc.id,
                              'investigating',
                              { email: actor.email, role: actor.role },
                              'Assigned to security duty officer',
                              organisationId,
                              isSuperAdmin
                            ).then(loadWorkspace)
                          }
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Mark Investigating
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void updateSecurityIncidentStatus(
                            authCtx,
                            inc.id,
                            'resolved',
                            { email: actor.email, role: actor.role },
                            'Verified hardware integrity & closed',
                            organisationId,
                            isSuperAdmin
                          ).then(loadWorkspace)
                        }
                        className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        Resolve Incident
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Emergency Access Request Records"
            description="Dual-record override requests requiring explicit justification, authorisation, and timed expiry."
            noPadding
            action={
              <button
                type="button"
                onClick={() => setEmergencyModalOpen(true)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-800 cursor-pointer"
              >
                <Siren className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Request Emergency Access</span>
              </button>
            }
          >
            <div className="divide-y divide-slate-100">
              {workspace.emergencyRequests.map((req) => (
                <div key={req.id} className="px-5 py-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-slate-900">
                      {req.deviceId} · {req.accessPointName}
                    </span>
                    <span
                      className={`font-semibold uppercase ${
                        req.status === 'authorised' || req.status === 'active'
                          ? 'text-emerald-700'
                          : req.status === 'denied' || req.status === 'revoked'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-900">
                    Requester: {req.requestedByName} ({req.requestedByRole})
                    {req.incidentReference ? ` · Ref: ${req.incidentReference}` : ''}
                  </p>
                  <p className="text-xs text-slate-600">{req.justification}</p>
                  {req.expiresAt && (
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                      Authorised by {req.authorisedByName} · Expires {req.expiresAt}
                    </p>
                  )}
                  {canAuthoriseCommands && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {req.status === 'requested' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void decideEmergencyAccessRequestRecord(
                                authCtx,
                                req.id,
                                'authorise',
                                actor,
                                60,
                                organisationId,
                                isSuperAdmin
                              ).then(loadWorkspace)
                            }
                            className="rounded bg-[#0A192F] px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
                          >
                            Authorise (60m Window)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void decideEmergencyAccessRequestRecord(
                                authCtx,
                                req.id,
                                'deny',
                                actor,
                                60,
                                organisationId,
                                isSuperAdmin
                              ).then(loadWorkspace)
                            }
                            className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 cursor-pointer"
                          >
                            Deny
                          </button>
                        </>
                      )}
                      {(req.status === 'authorised' || req.status === 'active') && (
                        <button
                          type="button"
                          onClick={() =>
                            void decideEmergencyAccessRequestRecord(
                              authCtx,
                              req.id,
                              'revoke',
                              actor,
                              60,
                              organisationId,
                              isSuperAdmin
                            ).then(loadWorkspace)
                          }
                          className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 cursor-pointer"
                        >
                          Revoke Window
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {/* SUB-TAB 5: PERMISSION CHANGE HISTORY & IMMUTABLE AUDIT TRAIL */}
      {subTab === 'audit' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SectionCard
            title="Permission Change History"
            description="Every permission grant, suspension, tenant status transition, and device binding diff."
            noPadding
          >
            <div className="divide-y divide-slate-100">
              {workspace.permissionHistory.map((chg) => (
                <div key={chg.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">
                      {chg.subjectName} · {chg.action}
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums">{chg.createdAt}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Actor: {chg.actorEmail} ({chg.actorRole})
                  </p>
                  <p className="font-mono text-[11px] text-slate-500">
                    {JSON.stringify(chg.previousState)} → {JSON.stringify(chg.newState)}
                  </p>
                  {chg.reason && <p className="text-xs text-slate-600">Reason: {chg.reason}</p>}
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Immutable Security Audit Trail"
            description="Server & policy events logged across authentication, remote commands, incidents, and emergency overrides."
            noPadding
          >
            <div className="divide-y divide-slate-100">
              {workspace.auditLogs.map((log) => (
                <div key={log.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">
                      {log.action} · <span className="font-normal text-slate-600">{log.targetType}</span>
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {log.createdAt.slice(0, 19).replace('T', ' ')}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {log.actorEmail ?? 'system'} ({log.actorRole})
                  </p>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {/* Grant Permission Modal */}
      <Modal
        open={permModalOpen}
        onClose={() => setPermModalOpen(false)}
        title="Grant Access Permission Rule"
        subtitle="Recorded in Permission Change History and Audit Trail"
      >
        <form onSubmit={handleCreatePermission} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <FormField id="perm-subj-type" label="Subject Category">
              <SelectInput
                id="perm-subj-type"
                value={permSubjectType}
                onChange={(e) => setPermSubjectType(e.target.value as AccessSubjectType)}
              >
                <option value="staff">Staff</option>
                <option value="tenant">Tenant</option>
                <option value="visitor">Visitor</option>
              </SelectInput>
            </FormField>
            <FormField id="perm-role" label="Subject Role">
              <TextInput
                id="perm-role"
                value={permSubjectRole}
                onChange={(e) => setPermSubjectRole(e.target.value)}
              />
            </FormField>
          </div>
          <FormField id="perm-name" label="Subject Full Name">
            <TextInput
              id="perm-name"
              required
              value={permSubjectName}
              onChange={(e) => setPermSubjectName(e.target.value)}
              placeholder="e.g. Samuel Kiprop"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="perm-scope-type" label="Scope Level">
              <SelectInput
                id="perm-scope-type"
                value={permScopeType}
                onChange={(e) => setPermScopeType(e.target.value as AccessPermissionScope)}
              >
                <option value="access_point">Access Point</option>
                <option value="estate">Estate</option>
                <option value="unit">Unit</option>
                <option value="device">Device</option>
              </SelectInput>
            </FormField>
            <FormField id="perm-level" label="Permission Level">
              <SelectInput
                id="perm-level"
                value={permLevel}
                onChange={(e) => setPermLevel(e.target.value as AccessPermissionLevel)}
              >
                <option value="entry">Standard Entry</option>
                <option value="schedule_limited">Schedule Limited</option>
                <option value="supervisory">Supervisory</option>
                <option value="emergency_override">Emergency Override</option>
              </SelectInput>
            </FormField>
          </div>
          <FormField id="perm-ap" label="Target Access Point">
            <SelectInput
              id="perm-ap"
              value={permScopeId}
              onChange={(e) => setPermScopeId(e.target.value)}
            >
              {workspace.accessPoints.map((ap) => (
                <option key={ap.id} value={ap.id}>
                  {ap.name}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField id="perm-sched" label="Schedule Window">
            <TextInput
              id="perm-sched"
              value={permSchedule}
              onChange={(e) => setPermSchedule(e.target.value)}
            />
          </FormField>
          <FormField id="perm-reason" label="Reason">
            <TextInput
              id="perm-reason"
              value={permReason}
              onChange={(e) => setPermReason(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPermModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Save Permission Rule
            </button>
          </div>
        </form>
      </Modal>

      {/* Bind User to Device Modal */}
      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign User to SmartLock Device"
        subtitle="Enforces same-organisation device isolation"
      >
        <form onSubmit={handleCreateAssignment} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <FormField id="asg-subj-type" label="User Type">
              <SelectInput
                id="asg-subj-type"
                value={asgSubjectType}
                onChange={(e) => setAsgSubjectType(e.target.value as AccessSubjectType)}
              >
                <option value="staff">Staff</option>
                <option value="tenant">Tenant</option>
                <option value="visitor">Visitor</option>
              </SelectInput>
            </FormField>
            <FormField id="asg-role" label="Role">
              <TextInput
                id="asg-role"
                value={asgSubjectRole}
                onChange={(e) => setAsgSubjectRole(e.target.value)}
              />
            </FormField>
          </div>
          <FormField id="asg-name" label="User Full Name">
            <TextInput
              id="asg-name"
              required
              value={asgSubjectName}
              onChange={(e) => setAsgSubjectName(e.target.value)}
              placeholder="e.g. Joseph Mutua"
            />
          </FormField>
          <FormField id="asg-dev" label="SmartLock Device">
            <SelectInput
              id="asg-dev"
              value={asgDeviceId}
              onChange={(e) => setAsgDeviceId(e.target.value)}
            >
              {workspace.devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id} · {d.accessPointName}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField id="asg-reason" label="Assignment Note">
            <TextInput
              id="asg-reason"
              value={asgReason}
              onChange={(e) => setAsgReason(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAssignModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Assign Device
            </button>
          </div>
        </form>
      </Modal>

      {/* Emergency Access Request Modal */}
      <Modal
        open={emergencyModalOpen}
        onClose={() => setEmergencyModalOpen(false)}
        title="Submit Emergency Access Request"
        subtitle="Requires justification and manager/security authorisation"
      >
        <form onSubmit={handleCreateEmergency} className="space-y-3.5">
          <FormField id="emg-dev" label="Target Device">
            <SelectInput
              id="emg-dev"
              value={emgDeviceId}
              onChange={(e) => setEmgDeviceId(e.target.value)}
            >
              {workspace.devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id} · {d.accessPointName}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField id="emg-ref" label="Incident / Ticket Reference">
            <TextInput
              id="emg-ref"
              value={emgRef}
              onChange={(e) => setEmgRef(e.target.value)}
              placeholder="e.g. EMG-MAINT-204"
            />
          </FormField>
          <FormField id="emg-just" label="Emergency Justification">
            <TextInput
              id="emg-just"
              required
              value={emgJustification}
              onChange={(e) => setEmgJustification(e.target.value)}
              placeholder="Reason requiring immediate time-limited override..."
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEmergencyModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-red-700 px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Submit Emergency Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Security Incident Modal */}
      <Modal
        open={incidentModalOpen}
        onClose={() => setIncidentModalOpen(false)}
        title="Log Security Incident"
        subtitle="Recorded for audit and incident response triage"
      >
        <form onSubmit={handleCreateIncident} className="space-y-3.5">
          <FormField id="inc-dev" label="Affected Device">
            <SelectInput
              id="inc-dev"
              value={incDeviceId}
              onChange={(e) => setIncDeviceId(e.target.value)}
            >
              {workspace.devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id} · {d.accessPointName}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="inc-type" label="Incident Type">
              <SelectInput
                id="inc-type"
                value={incType}
                onChange={(e) =>
                  setIncType(e.target.value as SecurityIncidentRecord['incidentType'])
                }
              >
                <option value="tamper_alert">Tamper Alert</option>
                <option value="failed_access_burst">Failed Access Burst</option>
                <option value="interlock_fault">Interlock Fault</option>
                <option value="offline_device">Offline Device</option>
                <option value="replay_attempt">Replay Attempt</option>
                <option value="emergency_override">Emergency Override</option>
              </SelectInput>
            </FormField>
            <FormField id="inc-sev" label="Severity">
              <SelectInput
                id="inc-sev"
                value={incSeverity}
                onChange={(e) =>
                  setIncSeverity(e.target.value as SecurityIncidentRecord['severity'])
                }
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </SelectInput>
            </FormField>
          </div>
          <FormField id="inc-title" label="Incident Title">
            <TextInput
              id="inc-title"
              required
              value={incTitle}
              onChange={(e) => setIncTitle(e.target.value)}
              placeholder="Short description..."
            />
          </FormField>
          <FormField id="inc-sum" label="Details & Observations">
            <TextInput
              id="inc-sum"
              required
              value={incSummary}
              onChange={(e) => setIncSummary(e.target.value)}
              placeholder="Observed telemetry or guard report..."
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIncidentModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Record Security Incident
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export type { FileClock, Lock, ShieldCheck, XCircle };
