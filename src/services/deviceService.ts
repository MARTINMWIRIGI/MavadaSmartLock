import {
  DEMO_ACCESS_POINTS,
  DEMO_DEVICE_EVENTS,
  DEMO_DEVICES,
  DEMO_ESTATES,
  DEMO_ORGANISATIONS,
} from '../data/demoData';
import type {
  AccessPoint,
  CommissioningStatus,
  DeviceEventRecord,
  DeviceMaintenanceStatus,
  DeviceType,
  DeviceWorkspaceData,
  SimulatedDeviceEventType,
  SmartLockDevice,
} from '../types/portal';
import { getDeviceTransportAdapter } from './deviceProtocol';
import type { ServiceAuthContext } from './propertyService';

export interface RegisterDeviceInput {
  organisationId: string;
  estateId?: string | null;
  accessPointId?: string | null;
  deviceCode: string;
  serialNumber: string;
  deviceType: DeviceType;
  modelName: string;
  transportMode: SmartLockDevice['transportMode'];
  supportsBattery: boolean;
  batteryPercent?: number | null;
  firmwareVersion: string;
  installerName?: string;
  installedAt?: string;
  installationNotes?: string;
  supportsBiometricLocalOnly: boolean;
  hasDoorSensor: boolean;
  hasTamperSensor: boolean;
  supportsSafetyInterlock?: boolean;
}

export interface UpdateDeviceInput {
  firmwareVersion?: string;
  maintenanceStatus?: DeviceMaintenanceStatus;
  commissioningStatus?: CommissioningStatus;
  installerName?: string;
  installedAt?: string;
  installationNotes?: string;
}

export interface AssignDeviceInput {
  organisationId: string;
  estateId?: string | null;
  accessPointId: string | null;
}

export interface ReplaceDeviceInput {
  replacementDeviceId?: string;
  newDevice?: Omit<RegisterDeviceInput, 'organisationId' | 'estateId' | 'accessPointId'>;
  reason?: string;
}

function nowIsoReadable(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export class DemoDeviceStore {
  private devices: SmartLockDevice[];
  private events: DeviceEventRecord[];
  private accessPoints: AccessPoint[];

  constructor() {
    this.devices = DEMO_DEVICES.map((d) => ({ ...d }));
    this.events = DEMO_DEVICE_EVENTS.map((e) => ({ ...e }));
    this.accessPoints = DEMO_ACCESS_POINTS.map((ap) => ({ ...ap }));
  }

  getWorkspace(organisationId?: string, isSuperAdmin = false): DeviceWorkspaceData {
    const devices =
      isSuperAdmin && !organisationId
        ? this.devices.map((d) => ({ ...d }))
        : this.devices
            .filter((d) => !organisationId || d.organisationId === organisationId)
            .map((d) => ({ ...d }));

    const events =
      isSuperAdmin && !organisationId
        ? this.events.map((e) => ({ ...e }))
        : this.events
            .filter((e) => !organisationId || e.organisationId === organisationId)
            .map((e) => ({ ...e }));

    const accessPoints =
      isSuperAdmin && !organisationId
        ? this.accessPoints.map((a) => ({ ...a }))
        : this.accessPoints
            .filter((a) => !organisationId || a.organisationId === organisationId)
            .map((a) => ({ ...a }));

    const estates =
      isSuperAdmin && !organisationId
        ? DEMO_ESTATES.map((e) => ({ ...e }))
        : DEMO_ESTATES.filter((e) => !organisationId || e.organisationId === organisationId).map(
            (e) => ({ ...e })
          );

    const organisations =
      isSuperAdmin && !organisationId
        ? DEMO_ORGANISATIONS.map((o) => ({ ...o }))
        : DEMO_ORGANISATIONS.filter((o) => !organisationId || o.id === organisationId).map((o) => ({
            ...o,
          }));

    return { devices, events, accessPoints, estates, organisations };
  }

  getDevicesForOrg(organisationId: string): SmartLockDevice[] {
    return this.devices.filter((d) => d.organisationId === organisationId).map((d) => ({ ...d }));
  }

  registerDevice(input: RegisterDeviceInput): SmartLockDevice {
    const code = input.deviceCode.trim().toUpperCase();
    const serial = input.serialNumber.trim().toUpperCase();

    if (code.length < 3 || serial.length < 4) {
      throw new Error('Device ID (3+ chars) and Serial Number (4+ chars) are required.');
    }
    if (this.devices.some((d) => d.id.toUpperCase() === code)) {
      throw new Error(`Device ID "${code}" already exists in the registry.`);
    }
    if (this.devices.some((d) => d.serialNumber.toUpperCase() === serial)) {
      throw new Error(`Serial number "${serial}" already exists in the registry.`);
    }

    let ap: AccessPoint | undefined;
    let estateId = input.estateId ?? null;
    if (input.accessPointId) {
      ap = this.accessPoints.find((a) => a.id === input.accessPointId);
      if (!ap || ap.organisationId !== input.organisationId) {
        throw new Error(
          'Organisation isolation violation: target access point does not belong to this organisation.'
        );
      }
      estateId = ap.estateId;
    }

    const estate = estateId ? DEMO_ESTATES.find((e) => e.id === estateId) : undefined;

    const device: SmartLockDevice = {
      id: code,
      serialNumber: serial,
      accessPointId: ap ? ap.id : null,
      accessPointName: ap ? ap.name : 'Unassigned Stock Device',
      organisationId: input.organisationId,
      estateId,
      estateName: estate ? estate.name : 'Organisation Inventory',
      locationLabel: ap ? ap.name : estate ? estate.name : 'Pending Physical Assignment',
      deviceType: input.deviceType,
      modelName: input.modelName.trim() || 'Mavada SL-Series (Simulated)',
      connectivity: 'online_simulated',
      transportMode: input.transportMode,
      supportsBattery: input.supportsBattery,
      batteryPercent: input.supportsBattery ? input.batteryPercent ?? 100 : null,
      firmwareVersion: input.firmwareVersion.trim() || 'SIM-FW-1.4.2',
      installedAt: input.installedAt || nowIsoReadable().slice(0, 10),
      installerName: input.installerName?.trim() || undefined,
      installationNotes: input.installationNotes?.trim() || undefined,
      lastCommunication: `${nowIsoReadable()} (Simulated)`,
      physicalState: 'locked',
      doorSensorState: 'closed',
      maintenanceStatus: 'operational',
      commissioningStatus: ap ? 'commissioned' : 'pending_install',
      replacedByDeviceId: null,
      supportsBiometricLocalOnly: input.supportsBiometricLocalOnly,
      hasDoorSensor: input.hasDoorSensor,
      hasTamperSensor: input.hasTamperSensor,
      supportsSafetyInterlock:
        input.deviceType === 'estate_gate' || Boolean(input.supportsSafetyInterlock),
      isSimulated: true,
      simulationTag: 'SIMULATED',
    };

    this.devices.unshift(device);
    this.events.unshift({
      id: `dev-evt-${Date.now().toString(36)}`,
      organisationId: device.organisationId,
      deviceId: device.id,
      deviceCode: device.id,
      accessPointId: device.accessPointId,
      accessPointName: device.accessPointName,
      eventType: 'device_registered',
      severity: 'info',
      summary: `SIMULATED: Device ${device.id} (${device.serialNumber}) registered.`,
      protocolAdapter: 'simulated-protocol-v1',
      isSimulated: true,
      simulationLabel: 'SIMULATED',
      occurredAt: nowIsoReadable(),
    });

    return device;
  }

  updateDevice(
    deviceId: string,
    input: UpdateDeviceInput,
    scopedOrgId?: string,
    isSuperAdmin = false
  ): SmartLockDevice {
    const idx = this.devices.findIndex((d) => d.id === deviceId);
    if (idx === -1) throw new Error('Device not found.');
    const current = this.devices[idx];
    if (!isSuperAdmin && scopedOrgId && current.organisationId !== scopedOrgId) {
      throw new Error('Organisation isolation violation: access denied.');
    }

    const firmwareChanged =
      input.firmwareVersion !== undefined && input.firmwareVersion !== current.firmwareVersion;

    const updated: SmartLockDevice = {
      ...current,
      firmwareVersion:
        input.firmwareVersion !== undefined
          ? input.firmwareVersion.trim() || current.firmwareVersion
          : current.firmwareVersion,
      maintenanceStatus: input.maintenanceStatus ?? current.maintenanceStatus,
      commissioningStatus: input.commissioningStatus ?? current.commissioningStatus,
      installerName:
        input.installerName !== undefined ? input.installerName.trim() : current.installerName,
      installedAt:
        input.installedAt !== undefined ? input.installedAt || current.installedAt : current.installedAt,
      installationNotes:
        input.installationNotes !== undefined
          ? input.installationNotes.trim()
          : current.installationNotes,
    };

    this.devices[idx] = updated;
    this.events.unshift({
      id: `dev-evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      organisationId: updated.organisationId,
      deviceId: updated.id,
      deviceCode: updated.id,
      accessPointId: updated.accessPointId,
      accessPointName: updated.accessPointName,
      eventType: firmwareChanged ? 'firmware_updated' : 'maintenance_updated',
      severity: updated.maintenanceStatus === 'faulty' ? 'warning' : 'info',
      summary: `SIMULATED: ${updated.id} updated (firmware ${updated.firmwareVersion}, maintenance ${updated.maintenanceStatus}).`,
      protocolAdapter: 'simulated-protocol-v1',
      isSimulated: true,
      simulationLabel: 'SIMULATED',
      occurredAt: nowIsoReadable(),
    });

    return updated;
  }

  assignDevice(
    deviceId: string,
    input: AssignDeviceInput,
    scopedOrgId?: string,
    isSuperAdmin = false
  ): SmartLockDevice {
    const idx = this.devices.findIndex((d) => d.id === deviceId);
    if (idx === -1) throw new Error('Device not found.');
    const current = this.devices[idx];

    if (!isSuperAdmin) {
      if (
        (scopedOrgId && current.organisationId !== scopedOrgId) ||
        input.organisationId !== current.organisationId
      ) {
        throw new Error(
          'Organisation isolation violation: cannot assign or move devices outside your organisation.'
        );
      }
    }

    let ap: AccessPoint | undefined;
    let estateId = input.estateId ?? null;
    if (input.accessPointId) {
      ap = this.accessPoints.find((a) => a.id === input.accessPointId);
      if (!ap || ap.organisationId !== input.organisationId) {
        throw new Error(
          'Organisation isolation violation: access point does not belong to target organisation.'
        );
      }
      estateId = ap.estateId;
    }

    const estate = estateId ? DEMO_ESTATES.find((e) => e.id === estateId) : undefined;
    const updated: SmartLockDevice = {
      ...current,
      organisationId: input.organisationId,
      estateId,
      estateName: estate ? estate.name : 'Organisation Inventory',
      accessPointId: ap ? ap.id : null,
      accessPointName: ap ? ap.name : 'Unassigned Stock Device',
      locationLabel: ap ? ap.name : estate ? estate.name : 'Pending Physical Assignment',
      commissioningStatus: ap ? 'commissioned' : 'pending_install',
    };

    this.devices[idx] = updated;
    this.events.unshift({
      id: `dev-evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      organisationId: updated.organisationId,
      deviceId: updated.id,
      deviceCode: updated.id,
      accessPointId: updated.accessPointId,
      accessPointName: updated.accessPointName,
      eventType: 'device_assigned',
      severity: 'info',
      summary: ap
        ? `SIMULATED: ${updated.id} assigned to ${ap.name}.`
        : `SIMULATED: ${updated.id} unassigned back to inventory.`,
      protocolAdapter: 'simulated-protocol-v1',
      isSimulated: true,
      simulationLabel: 'SIMULATED',
      occurredAt: nowIsoReadable(),
    });

    return updated;
  }

  replaceDevice(
    oldDeviceId: string,
    input: ReplaceDeviceInput,
    scopedOrgId?: string,
    isSuperAdmin = false
  ): { retiredDevice: SmartLockDevice; replacementDevice: SmartLockDevice } {
    const oldIdx = this.devices.findIndex((d) => d.id === oldDeviceId);
    if (oldIdx === -1) throw new Error('Target device not found.');
    const oldDevice = this.devices[oldIdx];

    if (!isSuperAdmin && scopedOrgId && oldDevice.organisationId !== scopedOrgId) {
      throw new Error('Organisation isolation violation: cannot replace external device.');
    }

    let replacementDevice: SmartLockDevice;

    if (input.replacementDeviceId) {
      const repIdx = this.devices.findIndex((d) => d.id === input.replacementDeviceId);
      if (repIdx === -1) throw new Error('Replacement device not found.');
      const candidate = this.devices[repIdx];
      if (candidate.id === oldDevice.id) {
        throw new Error('Cannot replace a device with itself.');
      }
      if (candidate.organisationId !== oldDevice.organisationId) {
        throw new Error(
          'Organisation isolation violation: spare device must belong to the same organisation.'
        );
      }
      replacementDevice = {
        ...candidate,
        estateId: oldDevice.estateId,
        estateName: oldDevice.estateName,
        accessPointId: oldDevice.accessPointId,
        accessPointName: oldDevice.accessPointName,
        locationLabel: oldDevice.locationLabel,
        commissioningStatus: oldDevice.accessPointId ? 'commissioned' : 'pending_install',
        maintenanceStatus: 'operational',
      };
      this.devices[repIdx] = replacementDevice;
    } else if (input.newDevice) {
      replacementDevice = this.registerDevice({
        ...input.newDevice,
        organisationId: oldDevice.organisationId,
        estateId: oldDevice.estateId,
        accessPointId: oldDevice.accessPointId,
        installationNotes:
          input.newDevice.installationNotes || `Replacement for retired device ${oldDevice.id}`,
      });
    } else {
      throw new Error('Select a spare device or enter new replacement device details.');
    }

    const retiredDevice: SmartLockDevice = {
      ...oldDevice,
      accessPointId: null,
      accessPointName: `Retired (Replaced by ${replacementDevice.id})`,
      maintenanceStatus: 'retired',
      commissioningStatus: 'decommissioned',
      replacedByDeviceId: replacementDevice.id,
      connectivity: 'offline_simulated',
    };
    const currentOldIdx = this.devices.findIndex((d) => d.id === oldDevice.id);
    if (currentOldIdx !== -1) {
      this.devices[currentOldIdx] = retiredDevice;
    }

    this.events.unshift({
      id: `dev-evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      organisationId: oldDevice.organisationId,
      deviceId: replacementDevice.id,
      deviceCode: replacementDevice.id,
      accessPointId: replacementDevice.accessPointId,
      accessPointName: replacementDevice.accessPointName,
      eventType: 'device_replaced',
      severity: 'info',
      summary: `SIMULATED: ${replacementDevice.id} commissioned in place of retired ${oldDevice.id}.${
        input.reason ? ` Reason: ${input.reason}` : ''
      }`,
      protocolAdapter: 'simulated-protocol-v1',
      isSimulated: true,
      simulationLabel: 'SIMULATED',
      occurredAt: nowIsoReadable(),
    });

    return { retiredDevice, replacementDevice };
  }

  simulateEvent(
    deviceId: string,
    eventType: SimulatedDeviceEventType,
    scopedOrgId?: string,
    isSuperAdmin = false
  ): { device: SmartLockDevice; event: DeviceEventRecord } {
    const idx = this.devices.findIndex((d) => d.id === deviceId);
    if (idx === -1) throw new Error('Device not found.');
    const current = this.devices[idx];

    if (!isSuperAdmin && scopedOrgId && current.organisationId !== scopedOrgId) {
      throw new Error('Organisation isolation violation: access denied.');
    }

    const adapter = getDeviceTransportAdapter();
    const outcome = adapter.simulateTelemetryEvent(current, eventType);

    const updated: SmartLockDevice = {
      ...current,
      ...outcome.devicePatch,
    };
    this.devices[idx] = updated;

    const eventRecord: DeviceEventRecord = {
      id: `dev-evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      ...outcome.event,
    };
    this.events.unshift(eventRecord);

    return { device: updated, event: eventRecord };
  }
}

export const demoDeviceStore = new DemoDeviceStore();

async function deviceApiRequest<T>(
  path: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const resp = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers ?? {}),
    },
  });
  const payload = (await resp.json().catch(() => ({}))) as { error?: string } & T;
  if (!resp.ok) {
    throw new Error(payload.error || `Device request failed with status ${resp.status}.`);
  }
  return payload;
}

export async function fetchDeviceWorkspace(
  auth: ServiceAuthContext,
  organisationId?: string,
  isSuperAdmin = false
): Promise<DeviceWorkspaceData> {
  if (auth.supabaseEnabled && auth.accessToken) {
    const q = organisationId ? `?organisationId=${encodeURIComponent(organisationId)}` : '';
    return deviceApiRequest<DeviceWorkspaceData>(`/api/devices/workspace${q}`, auth.accessToken);
  }
  return demoDeviceStore.getWorkspace(organisationId, isSuperAdmin);
}

export async function registerSmartLockDevice(
  auth: ServiceAuthContext,
  input: RegisterDeviceInput
): Promise<SmartLockDevice> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return deviceApiRequest<SmartLockDevice>('/api/devices', auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }
  return demoDeviceStore.registerDevice(input);
}

export async function updateSmartLockDevice(
  auth: ServiceAuthContext,
  deviceId: string,
  input: UpdateDeviceInput,
  scopedOrgId?: string,
  isSuperAdmin = false
): Promise<SmartLockDevice> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return deviceApiRequest<SmartLockDevice>(
      `/api/devices/${encodeURIComponent(deviceId)}`,
      auth.accessToken,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      }
    );
  }
  return demoDeviceStore.updateDevice(deviceId, input, scopedOrgId, isSuperAdmin);
}

export async function assignSmartLockDevice(
  auth: ServiceAuthContext,
  deviceId: string,
  input: AssignDeviceInput,
  scopedOrgId?: string,
  isSuperAdmin = false
): Promise<SmartLockDevice> {
  if (auth.supabaseEnabled && auth.accessToken) {
    return deviceApiRequest<SmartLockDevice>(
      `/api/devices/${encodeURIComponent(deviceId)}/assign`,
      auth.accessToken,
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
  }
  return demoDeviceStore.assignDevice(deviceId, input, scopedOrgId, isSuperAdmin);
}

export async function replaceSmartLockDevice(
  auth: ServiceAuthContext,
  oldDeviceId: string,
  input: ReplaceDeviceInput,
  scopedOrgId?: string,
  isSuperAdmin = false
): Promise<void> {
  if (auth.supabaseEnabled && auth.accessToken) {
    await deviceApiRequest(`/api/devices/${encodeURIComponent(oldDeviceId)}/replace`, auth.accessToken, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return;
  }
  demoDeviceStore.replaceDevice(oldDeviceId, input, scopedOrgId, isSuperAdmin);
}

export async function simulateSmartLockEvent(
  auth: ServiceAuthContext,
  deviceId: string,
  eventType: SimulatedDeviceEventType,
  scopedOrgId?: string,
  isSuperAdmin = false
): Promise<DeviceEventRecord> {
  if (auth.supabaseEnabled && auth.accessToken) {
    const res = await deviceApiRequest<{ event: DeviceEventRecord }>(
      `/api/devices/${encodeURIComponent(deviceId)}/simulate`,
      auth.accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ eventType }),
      }
    );
    return res.event;
  }
  return demoDeviceStore.simulateEvent(deviceId, eventType, scopedOrgId, isSuperAdmin).event;
}
