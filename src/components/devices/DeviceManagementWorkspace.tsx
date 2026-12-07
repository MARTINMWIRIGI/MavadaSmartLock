import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BatteryCharging,
  Cpu,
  Plus,
  RefreshCw,
  Replace,
  Search,
  Settings2,
  ShieldAlert,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { DEVICE_TYPE_LABELS } from '../../data/demoData';
import {
  assignSmartLockDevice,
  fetchDeviceWorkspace,
  registerSmartLockDevice,
  replaceSmartLockDevice,
  simulateSmartLockEvent,
  updateSmartLockDevice,
} from '../../services/deviceService';
import type { ServiceAuthContext } from '../../services/propertyService';
import type {
  CommissioningStatus,
  DeviceMaintenanceStatus,
  DeviceType,
  DeviceWorkspaceData,
  SimulatedDeviceEventType,
  SmartLockDevice,
} from '../../types/portal';
import { MetricCard, SectionCard } from '../ui/Card';
import { FormField, SelectInput, TextInput } from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { InlineNotice } from '../ui/ToastContainer';

interface DeviceManagementWorkspaceProps {
  scopeMode: 'global' | 'organisation';
  organisationId?: string;
  authCtx: ServiceAuthContext;
  canManageDevices: boolean;
  canSimulateEvents: boolean;
  onNotify: (opts: { tone: 'success' | 'info' | 'warning' | 'alert'; title: string; message?: string }) => void;
}

const DEVICE_CATEGORY_OPTIONS: { value: DeviceType; label: string }[] = [
  { value: 'apartment_door', label: 'Apartment Biometric Smart Lock' },
  { value: 'office_door', label: 'Office Door Lock' },
  { value: 'estate_gate', label: 'Estate Main Gate Controller' },
  { value: 'pedestrian_gate', label: 'Pedestrian Gate Controller' },
  { value: 'shared_entrance', label: 'Shared Building Entrance Controller' },
  { value: 'common_area', label: 'Common-Area Access Controller' },
];

const SIMULATOR_EVENT_CONTROLS: {
  eventType: SimulatedDeviceEventType;
  label: string;
  tone: 'neutral' | 'warning' | 'danger';
}[] = [
  { eventType: 'online', label: 'Online', tone: 'neutral' },
  { eventType: 'offline', label: 'Offline', tone: 'warning' },
  { eventType: 'low_battery', label: 'Low Battery', tone: 'warning' },
  { eventType: 'door_opened', label: 'Door Opened', tone: 'neutral' },
  { eventType: 'door_closed', label: 'Door Closed', tone: 'neutral' },
  { eventType: 'access_granted', label: 'Access Granted', tone: 'neutral' },
  { eventType: 'access_denied', label: 'Access Denied', tone: 'warning' },
  { eventType: 'tamper_alert', label: 'Tamper Alert', tone: 'danger' },
  { eventType: 'device_fault', label: 'Device Fault', tone: 'danger' },
];

export const DeviceManagementWorkspace: React.FC<DeviceManagementWorkspaceProps> = ({
  scopeMode,
  organisationId,
  authCtx,
  canManageDevices,
  canSimulateEvents,
  onNotify,
}) => {
  const isSuperAdmin = scopeMode === 'global';
  const [workspace, setWorkspace] = useState<DeviceWorkspaceData>({
    devices: [],
    events: [],
    accessPoints: [],
    estates: [],
    organisations: [],
  });
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DeviceType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'attention' | 'retired'>('all');

  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  // Register Device Modal
  const [registerOpen, setRegisterOpen] = useState(false);
  const [regOrgId, setRegOrgId] = useState(organisationId || 'org-01');
  const [regCode, setRegCode] = useState('');
  const [regSerial, setRegSerial] = useState('');
  const [regType, setRegType] = useState<DeviceType>('apartment_door');
  const [regModel, setRegModel] = useState('Mavada BioLock Pro (Simulated)');
  const [regTransport, setRegTransport] =
    useState<SmartLockDevice['transportMode']>('Wi-Fi Bridge (Simulated)');
  const [regSupportsBattery, setRegSupportsBattery] = useState(true);
  const [regFirmware, setRegFirmware] = useState('SIM-FW-1.4.2');
  const [regInstaller, setRegInstaller] = useState('Kelvin Otieno');
  const [regAccessPointId, setRegAccessPointId] = useState('');
  const [regBiometric, setRegBiometric] = useState(true);
  const [regNotes, setRegNotes] = useState('');

  // Inspect / Maintenance Modal
  const [inspectDevice, setInspectDevice] = useState<SmartLockDevice | null>(null);
  const [editFirmware, setEditFirmware] = useState('');
  const [editMaintenance, setEditMaintenance] = useState<DeviceMaintenanceStatus>('operational');
  const [editCommissioning, setEditCommissioning] = useState<CommissioningStatus>('commissioned');
  const [editInstaller, setEditInstaller] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Reassign Property / Access Point Modal
  const [assignDeviceTarget, setAssignDeviceTarget] = useState<SmartLockDevice | null>(null);
  const [assignOrgId, setAssignOrgId] = useState('');
  const [assignApId, setAssignApId] = useState('');

  // Replace Device Modal
  const [replaceTarget, setReplaceTarget] = useState<SmartLockDevice | null>(null);
  const [replaceCode, setReplaceCode] = useState('');
  const [replaceSerial, setReplaceSerial] = useState('');
  const [replaceReason, setReplaceReason] = useState('');

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchDeviceWorkspace(authCtx, organisationId, isSuperAdmin);
      setWorkspace(data);
      if (data.devices.length > 0 && !data.devices.some((d) => d.id === selectedDeviceId)) {
        setSelectedDeviceId(data.devices[0].id);
      }
      if (!organisationId && data.organisations.length > 0) {
        setRegOrgId((prev) => prev || data.organisations[0].id);
      }
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Device Workspace Error',
        message: err instanceof Error ? err.message : 'Could not load device registry.',
      });
    } finally {
      setLoading(false);
    }
  }, [authCtx, organisationId, isSuperAdmin, selectedDeviceId, onNotify]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workspace.devices.filter((d) => {
      if (categoryFilter !== 'all' && d.deviceType !== categoryFilter) return false;
      if (statusFilter === 'online' && d.connectivity !== 'online_simulated') return false;
      if (
        statusFilter === 'attention' &&
        d.connectivity === 'online_simulated' &&
        (d.batteryPercent === null || d.batteryPercent > 25) &&
        d.maintenanceStatus === 'operational'
      ) {
        return false;
      }
      if (statusFilter === 'retired' && d.maintenanceStatus !== 'retired') return false;
      if (!q) return true;
      return (
        d.id.toLowerCase().includes(q) ||
        d.serialNumber.toLowerCase().includes(q) ||
        d.accessPointName.toLowerCase().includes(q) ||
        d.estateName.toLowerCase().includes(q)
      );
    });
  }, [workspace.devices, searchQuery, categoryFilter, statusFilter]);

  const activeSimDevice = useMemo(
    () =>
      workspace.devices.find((d) => d.id === selectedDeviceId) ??
      filteredDevices[0] ??
      workspace.devices[0] ??
      null,
    [workspace.devices, filteredDevices, selectedDeviceId]
  );

  const onlineCount = workspace.devices.filter((d) => d.connectivity === 'online_simulated').length;
  const offlineOrDegraded = workspace.devices.filter(
    (d) => d.connectivity !== 'online_simulated' && d.maintenanceStatus !== 'retired'
  ).length;
  const attentionCount = workspace.devices.filter(
    (d) =>
      (d.batteryPercent !== null && d.batteryPercent <= 25) ||
      d.maintenanceStatus === 'maintenance_required' ||
      d.maintenanceStatus === 'faulty'
  ).length;

  const openInspector = (device: SmartLockDevice) => {
    setInspectDevice(device);
    setEditFirmware(device.firmwareVersion);
    setEditMaintenance(device.maintenanceStatus ?? 'operational');
    setEditCommissioning(device.commissioningStatus ?? 'commissioned');
    setEditInstaller(device.installerName ?? '');
    setEditNotes(device.installationNotes ?? '');
  };

  const openAssignModal = (device: SmartLockDevice) => {
    setAssignDeviceTarget(device);
    setAssignOrgId(device.organisationId);
    setAssignApId(device.accessPointId ?? '');
  };

  const openReplaceModal = (device: SmartLockDevice) => {
    setReplaceTarget(device);
    setReplaceCode(`MVD-SIM-${Math.floor(3000 + Math.random() * 6000)}`);
    setReplaceSerial(`SN-REP-${Date.now().toString().slice(-6)}`);
    setReplaceReason('Hardware replacement due to controller fault / lifecycle refresh');
  };

  const handleRegisterDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await registerSmartLockDevice(authCtx, {
        organisationId: organisationId || regOrgId,
        accessPointId: regAccessPointId || null,
        deviceCode: regCode,
        serialNumber: regSerial,
        deviceType: regType,
        modelName: regModel,
        transportMode: regTransport,
        supportsBattery: regSupportsBattery,
        batteryPercent: regSupportsBattery ? 100 : null,
        firmwareVersion: regFirmware,
        installerName: regInstaller,
        installationNotes: regNotes,
        supportsBiometricLocalOnly: regBiometric,
        hasDoorSensor: true,
        hasTamperSensor: true,
        supportsSafetyInterlock: regType === 'estate_gate',
      });
      setRegisterOpen(false);
      setRegCode('');
      setRegSerial('');
      setSelectedDeviceId(created.id);
      await loadWorkspace();
      onNotify({
        tone: 'success',
        title: `Device ${created.id} Registered (Simulated)`,
        message: `${DEVICE_TYPE_LABELS[created.deviceType]} added to registry.`,
      });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Registration Rejected',
        message: err instanceof Error ? err.message : 'Unable to register device.',
      });
    }
  };

  const handleSaveMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectDevice) return;
    try {
      await updateSmartLockDevice(
        authCtx,
        inspectDevice.id,
        {
          firmwareVersion: editFirmware,
          maintenanceStatus: editMaintenance,
          commissioningStatus: editCommissioning,
          installerName: editInstaller,
          installationNotes: editNotes,
        },
        organisationId,
        isSuperAdmin
      );
      setInspectDevice(null);
      await loadWorkspace();
      onNotify({
        tone: 'success',
        title: `${inspectDevice.id} Updated`,
        message: `Firmware ${editFirmware} · Maintenance: ${editMaintenance}`,
      });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Update Failed',
        message: err instanceof Error ? err.message : 'Unable to update device.',
      });
    }
  };

  const handleAssignDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignDeviceTarget) return;
    try {
      await assignSmartLockDevice(
        authCtx,
        assignDeviceTarget.id,
        {
          organisationId: assignOrgId || assignDeviceTarget.organisationId,
          accessPointId: assignApId || null,
        },
        organisationId,
        isSuperAdmin
      );
      setAssignDeviceTarget(null);
      await loadWorkspace();
      onNotify({
        tone: 'success',
        title: `${assignDeviceTarget.id} Assignment Saved`,
        message: assignApId ? 'Commissioned onto target access point.' : 'Returned to inventory.',
      });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Assignment Rejected',
        message: err instanceof Error ? err.message : 'Could not reassign device.',
      });
    }
  };

  const handleReplaceDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceTarget) return;
    try {
      await replaceSmartLockDevice(
        authCtx,
        replaceTarget.id,
        {
          reason: replaceReason,
          newDevice: {
            deviceCode: replaceCode,
            serialNumber: replaceSerial,
            deviceType: replaceTarget.deviceType,
            modelName: replaceTarget.modelName ?? 'Mavada SL-Series (Simulated)',
            transportMode: replaceTarget.transportMode,
            supportsBattery: replaceTarget.supportsBattery ?? true,
            batteryPercent: (replaceTarget.supportsBattery ?? true) ? 100 : null,
            firmwareVersion: replaceTarget.firmwareVersion,
            installerName: 'Kelvin Otieno',
            supportsBiometricLocalOnly: replaceTarget.supportsBiometricLocalOnly,
            hasDoorSensor: replaceTarget.hasDoorSensor,
            hasTamperSensor: replaceTarget.hasTamperSensor,
            supportsSafetyInterlock: replaceTarget.supportsSafetyInterlock,
          },
        },
        organisationId,
        isSuperAdmin
      );
      setReplaceTarget(null);
      setSelectedDeviceId(replaceCode.toUpperCase());
      await loadWorkspace();
      onNotify({
        tone: 'success',
        title: 'Device Replacement Completed',
        message: `${replaceTarget.id} retired; ${replaceCode.toUpperCase()} commissioned at access point.`,
      });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Replacement Failed',
        message: err instanceof Error ? err.message : 'Unable to replace device.',
      });
    }
  };

  const handleSimulateTelemetry = async (eventType: SimulatedDeviceEventType) => {
    if (!activeSimDevice) return;
    try {
      const evt = await simulateSmartLockEvent(
        authCtx,
        activeSimDevice.id,
        eventType,
        organisationId,
        isSuperAdmin
      );
      await loadWorkspace();
      onNotify({
        tone: evt.severity === 'critical' ? 'alert' : evt.severity === 'warning' ? 'warning' : 'info',
        title: `SIMULATED Event · ${activeSimDevice.id}`,
        message: evt.summary,
      });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Simulation Rejected',
        message: err instanceof Error ? err.message : 'Unable to run simulated event.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <InlineNotice
        tone="info"
        title="Software Protocol Abstraction Mode (Simulated Hardware)"
        message="All devices operate through SimulatedDeviceTransportAdapter. No live cellular eSIM connections, biometric scanners, or physical lock actuators are attached."
      />

      <section aria-label="Device status summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Registered Devices"
          value={workspace.devices.length}
          detail="Across 6 supported categories"
        />
        <MetricCard
          label="Online (Simulated)"
          value={onlineCount}
          detail="Active protocol heartbeat"
          tone="accent"
        />
        <MetricCard
          label="Offline / Degraded"
          value={offlineOrDegraded}
          detail="Telemetry link alert"
          tone={offlineOrDegraded > 0 ? 'alert' : 'default'}
        />
        <MetricCard
          label="Maintenance & Low Battery"
          value={attentionCount}
          detail="Requires technician review"
          tone={attentionCount > 0 ? 'alert' : 'default'}
        />
      </section>

      <SectionCard
        title="SmartLock Device Registry & Assignment"
        description="Search by device ID, serial number, estate, or access point. Register, inspect, reassign, or replace devices."
        noPadding
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadWorkspace()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
            {canManageDevices && (
              <button
                type="button"
                onClick={() => setRegisterOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0A192F] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#112442] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Register Device</span>
              </button>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-60">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <TextInput
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ID, serial, access point..."
                className="pl-9 min-h-[38px]"
              />
            </div>

            <SelectInput
              aria-label="Filter device category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | DeviceType)}
              className="w-56 min-h-[38px]"
            >
              <option value="all">All 6 Device Categories</option>
              {DEVICE_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </SelectInput>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'online', 'attention', 'retired'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setStatusFilter(mode)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer capitalize ${
                  statusFilter === mode
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {filteredDevices.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-slate-500">
            No devices match your search or filter criteria.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredDevices.map((device) => {
              const isSelected = activeSimDevice?.id === device.id;
              return (
                <div
                  key={device.id}
                  className={`flex flex-col justify-between gap-4 px-5 py-4 lg:flex-row lg:items-center ${
                    isSelected ? 'bg-blue-50/40' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {device.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-600">{device.serialNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-blue-700">{device.simulationTag}</span>
                      <span aria-hidden="true">·</span>
                      <span>{DEVICE_TYPE_LABELS[device.deviceType]}</span>
                    </div>

                    <p className="text-sm font-medium text-slate-900">{device.accessPointName}</p>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span>{device.estateName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        {device.connectivity === 'online_simulated' ? (
                          <Wifi className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <WifiOff className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                        )}
                        {device.connectivity === 'online_simulated'
                          ? 'Online (Simulated)'
                          : device.connectivity === 'degraded_simulated'
                          ? 'Degraded (Simulated)'
                          : 'Offline (Simulated)'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <BatteryCharging className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                        {device.batteryPercent !== null
                          ? `${device.batteryPercent}% Battery`
                          : 'Mains Powered'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{device.firmwareVersion}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          device.maintenanceStatus === 'faulty' ||
                          device.maintenanceStatus === 'maintenance_required'
                            ? 'font-semibold text-amber-700'
                            : device.maintenanceStatus === 'retired'
                            ? 'text-slate-400'
                            : 'text-emerald-700'
                        }
                      >
                        {(device.maintenanceStatus ?? 'operational').replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedDeviceId(device.id)}
                      className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                        isSelected
                          ? 'bg-blue-700 text-white'
                          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isSelected ? 'Selected in Simulator' : 'Select Simulator'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openInspector(device)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Inspect / Firmware</span>
                    </button>
                    {canManageDevices && device.maintenanceStatus !== 'retired' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openAssignModal(device)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Assign</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openReplaceModal(device)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 cursor-pointer"
                        >
                          <Replace className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Replace</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Interactive Device Telemetry Simulator & Event History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionCard
            title="Device Telemetry Simulator (SIMULATED)"
            description="Generate clearly labelled simulated telemetry events via the device transport protocol abstraction."
          >
            {activeSimDevice ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-slate-900">
                      {activeSimDevice.id}
                    </span>
                    <span className="font-semibold text-blue-700">SIMULATED ADAPTER</span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">
                    {activeSimDevice.accessPointName}
                  </p>
                  <p className="text-slate-600">
                    State: {activeSimDevice.physicalState} · Door:{' '}
                    {activeSimDevice.doorSensorState ?? 'closed'} · Maintenance:{' '}
                    {activeSimDevice.maintenanceStatus ?? 'operational'}
                  </p>
                  <p className="text-slate-500 tabular-nums">
                    Last Comm: {activeSimDevice.lastCommunication}
                  </p>
                </div>

                {canSimulateEvents ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {SIMULATOR_EVENT_CONTROLS.map((ctrl) => (
                      <button
                        key={ctrl.eventType}
                        type="button"
                        onClick={() => void handleSimulateTelemetry(ctrl.eventType)}
                        className={`min-h-[40px] rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          ctrl.tone === 'danger'
                            ? 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
                            : ctrl.tone === 'warning'
                            ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        {ctrl.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Your role has read-only access to simulated device telemetry.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Select a device from the registry to simulate events.</p>
            )}
          </SectionCard>
        </div>

        <div className="lg:col-span-7">
          <SectionCard
            title="Device Event History (Every Event Marked SIMULATED)"
            description="Telemetry, lifecycle registrations, assignments, firmware updates, and fault alerts."
            noPadding
          >
            {workspace.events.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-slate-500">No device events recorded.</p>
            ) : (
              <div className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
                {workspace.events.slice(0, 25).map((evt) => (
                  <div key={evt.id} className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900">
                          {evt.deviceCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-blue-700">{evt.simulationLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-medium ${
                            evt.severity === 'critical'
                              ? 'text-red-700'
                              : evt.severity === 'warning'
                              ? 'text-amber-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {evt.eventType.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <span className="font-mono text-slate-400 tabular-nums">{evt.occurredAt}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-700">{evt.summary}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Adapter: {evt.protocolAdapter}
                      {evt.accessPointName ? ` · ${evt.accessPointName}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      {/* Register New Device Modal */}
      <Modal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title="Register SmartLock Device (Simulated)"
        subtitle="Unique Device ID and Serial Number are enforced per registry"
      >
        <form onSubmit={handleRegisterDevice} className="space-y-3.5">
          {isSuperAdmin && (
            <FormField id="reg-org" label="Target Organisation">
              <SelectInput
                id="reg-org"
                value={regOrgId}
                onChange={(e) => setRegOrgId(e.target.value)}
              >
                {workspace.organisations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField id="reg-code" label="Unique Device ID">
              <TextInput
                id="reg-code"
                required
                value={regCode}
                onChange={(e) => setRegCode(e.target.value)}
                placeholder="e.g. MVD-SIM-1090"
              />
            </FormField>
            <FormField id="reg-serial" label="Serial Number">
              <TextInput
                id="reg-serial"
                required
                value={regSerial}
                onChange={(e) => setRegSerial(e.target.value)}
                placeholder="e.g. SN-DEMO-99104-A"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField id="reg-type" label="Device Category">
              <SelectInput
                id="reg-type"
                value={regType}
                onChange={(e) => setRegType(e.target.value as DeviceType)}
              >
                {DEVICE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </SelectInput>
            </FormField>
            <FormField id="reg-transport" label="Transport Abstraction">
              <SelectInput
                id="reg-transport"
                value={regTransport}
                onChange={(e) => setRegTransport(e.target.value as SmartLockDevice['transportMode'])}
              >
                <option value="Wi-Fi Bridge (Simulated)">Wi-Fi Bridge (Simulated)</option>
                <option value="4G LTE eSIM (Planned — Simulated)">4G LTE eSIM (Planned — Simulated)</option>
                <option value="Gate Controller (Simulated)">Gate Controller (Simulated)</option>
              </SelectInput>
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField id="reg-fw" label="Firmware Version">
              <TextInput
                id="reg-fw"
                value={regFirmware}
                onChange={(e) => setRegFirmware(e.target.value)}
              />
            </FormField>
            <FormField id="reg-installer" label="Installer Name">
              <TextInput
                id="reg-installer"
                value={regInstaller}
                onChange={(e) => setRegInstaller(e.target.value)}
              />
            </FormField>
          </div>
          <FormField id="reg-ap" label="Assign Access Point (Optional)">
            <SelectInput
              id="reg-ap"
              value={regAccessPointId}
              onChange={(e) => setRegAccessPointId(e.target.value)}
            >
              <option value="">Keep Unassigned (Organisation Inventory)</option>
              {workspace.accessPoints
                .filter((a) => !isSuperAdmin || a.organisationId === regOrgId)
                .map((ap) => (
                  <option key={ap.id} value={ap.id}>
                    {ap.name} ({DEVICE_TYPE_LABELS[ap.deviceType]})
                  </option>
                ))}
            </SelectInput>
          </FormField>
          <div className="flex flex-wrap gap-4 text-xs text-slate-700 pt-1">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={regSupportsBattery}
                onChange={(e) => setRegSupportsBattery(e.target.checked)}
              />
              <span>Battery-powered device</span>
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={regBiometric}
                onChange={(e) => setRegBiometric(e.target.checked)}
              />
              <span>Biometric capability (simulated stub)</span>
            </label>
          </div>
          <FormField id="reg-notes" label="Installation Notes">
            <TextInput
              id="reg-notes"
              value={regNotes}
              onChange={(e) => setRegNotes(e.target.value)}
              placeholder="Mounting & calibration details..."
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRegisterOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] cursor-pointer"
            >
              Register Simulated Device
            </button>
          </div>
        </form>
      </Modal>

      {/* Inspect, Firmware & Maintenance Modal */}
      <Modal
        open={!!inspectDevice}
        onClose={() => setInspectDevice(null)}
        title={inspectDevice ? `${inspectDevice.id} · Device Inspector` : ''}
        subtitle={inspectDevice?.accessPointName}
      >
        {inspectDevice && (
          <form onSubmit={handleSaveMaintenance} className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
              <div>
                <p className="text-slate-500">Serial Number</p>
                <p className="font-mono font-medium text-slate-900">{inspectDevice.serialNumber}</p>
              </div>
              <div>
                <p className="text-slate-500">Capabilities</p>
                <p className="font-medium text-slate-900">
                  {[
                    inspectDevice.supportsBiometricLocalOnly && 'Biometric Stub',
                    inspectDevice.hasDoorSensor && 'Door Sensor',
                    inspectDevice.hasTamperSensor && 'Tamper Switch',
                    inspectDevice.supportsSafetyInterlock && 'Safety Interlock',
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField id="insp-fw" label="Firmware Version">
                <TextInput
                  id="insp-fw"
                  value={editFirmware}
                  onChange={(e) => setEditFirmware(e.target.value)}
                />
              </FormField>
              <FormField id="insp-maint" label="Maintenance Status">
                <SelectInput
                  id="insp-maint"
                  value={editMaintenance}
                  onChange={(e) => setEditMaintenance(e.target.value as DeviceMaintenanceStatus)}
                >
                  <option value="operational">Operational</option>
                  <option value="maintenance_required">Maintenance Required</option>
                  <option value="under_maintenance">Under Maintenance</option>
                  <option value="faulty">Faulty</option>
                  <option value="retired">Retired</option>
                </SelectInput>
              </FormField>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField id="insp-comm" label="Commissioning Status">
                <SelectInput
                  id="insp-comm"
                  value={editCommissioning}
                  onChange={(e) => setEditCommissioning(e.target.value as CommissioningStatus)}
                >
                  <option value="pending_install">Pending Install</option>
                  <option value="commissioned">Commissioned</option>
                  <option value="decommissioned">Decommissioned</option>
                </SelectInput>
              </FormField>
              <FormField id="insp-inst" label="Installer Name">
                <TextInput
                  id="insp-inst"
                  value={editInstaller}
                  onChange={(e) => setEditInstaller(e.target.value)}
                />
              </FormField>
            </div>
            <FormField id="insp-notes" label="Installation & Service Notes">
              <TextInput
                id="insp-notes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInspectDevice(null)}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
              >
                Close
              </button>
              {canManageDevices && (
                <button
                  type="submit"
                  className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white cursor-pointer"
                >
                  Save Device Record
                </button>
              )}
            </div>
          </form>
        )}
      </Modal>

      {/* Reassign Access Point Modal */}
      <Modal
        open={!!assignDeviceTarget}
        onClose={() => setAssignDeviceTarget(null)}
        title={assignDeviceTarget ? `Assign ${assignDeviceTarget.id}` : ''}
        subtitle="Strict organisation isolation enforced on target access point"
      >
        {assignDeviceTarget && (
          <form onSubmit={handleAssignDevice} className="space-y-4">
            <FormField id="asg-ap" label="Target Access Point">
              <SelectInput
                id="asg-ap"
                value={assignApId}
                onChange={(e) => setAssignApId(e.target.value)}
              >
                <option value="">Unassign to Organisation Inventory</option>
                {workspace.accessPoints
                  .filter((a) => a.organisationId === (assignOrgId || assignDeviceTarget.organisationId))
                  .map((ap) => (
                    <option key={ap.id} value={ap.id}>
                      {ap.name} ({DEVICE_TYPE_LABELS[ap.deviceType]})
                    </option>
                  ))}
              </SelectInput>
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAssignDeviceTarget(null)}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                Save Assignment
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Replace Device Modal */}
      <Modal
        open={!!replaceTarget}
        onClose={() => setReplaceTarget(null)}
        title={replaceTarget ? `Replace ${replaceTarget.id}` : ''}
        subtitle="Retires old unit and atomically commissions replacement at the same access point"
      >
        {replaceTarget && (
          <form onSubmit={handleReplaceDevice} className="space-y-4">
            <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
              Retiring <strong>{replaceTarget.id}</strong> moves access point{' '}
              <strong>{replaceTarget.accessPointName}</strong> onto the new replacement unit.
            </div>
            <FormField id="rep-code" label="Replacement Device ID">
              <TextInput
                id="rep-code"
                required
                value={replaceCode}
                onChange={(e) => setReplaceCode(e.target.value)}
              />
            </FormField>
            <FormField id="rep-serial" label="Replacement Serial Number">
              <TextInput
                id="rep-serial"
                required
                value={replaceSerial}
                onChange={(e) => setReplaceSerial(e.target.value)}
              />
            </FormField>
            <FormField id="rep-reason" label="Replacement Reason">
              <TextInput
                id="rep-reason"
                value={replaceReason}
                onChange={(e) => setReplaceReason(e.target.value)}
              />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReplaceTarget(null)}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-amber-700 px-4 py-2 text-xs font-medium text-white hover:bg-amber-800 cursor-pointer"
              >
                Confirm Device Replacement
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

// Keep unused icon reference clean for TS if needed
export type { Activity, Cpu, ShieldAlert };
