import type {
  ConnectivityStatus,
  DeviceEventRecord,
  DeviceMaintenanceStatus,
  DoorSensorState,
  LockPhysicalState,
  SimulatedDeviceEventType,
  SmartLockDevice,
} from '../types/portal';

/**
 * Hardware Communication Abstraction Layer for Mavada SmartLock.
 *
 * All implementations MUST treat simulated adapters explicitly as software simulations.
 * Future hardware integrations (MQTT / Cellular eSIM / BLE / IP Gate Controllers)
 * implement DeviceTransportProtocol without changing domain or UI code.
 */
export interface DeviceCommandRequest {
  command: 'unlock' | 'lock' | 'ping';
  requestedBy: string;
  reason?: string;
}

export interface DeviceCommandResult {
  protocolAdapter: string;
  isSimulated: true;
  simulationLabel: 'SIMULATED';
  accepted: boolean;
  phase: 'physically_verified' | 'blocked_interlock' | 'rejected_offline';
  nextPhysicalState: LockPhysicalState;
  message: string;
  occurredAt: string;
}

export interface SimulatedEventOutcome {
  devicePatch: Partial<SmartLockDevice>;
  event: Omit<DeviceEventRecord, 'id'>;
}

export interface DeviceTransportProtocol {
  readonly protocolId: string;
  readonly protocolName: string;
  readonly isSimulated: true;
  dispatchCommand(device: SmartLockDevice, req: DeviceCommandRequest): DeviceCommandResult;
  simulateTelemetryEvent(
    device: SmartLockDevice,
    eventType: SimulatedDeviceEventType
  ): SimulatedEventOutcome;
}

function nowIsoReadable(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export class SimulatedDeviceTransportAdapter implements DeviceTransportProtocol {
  readonly protocolId = 'simulated-protocol-v1';
  readonly protocolName = 'Mavada Software Simulation Adapter (No Physical Hardware)';
  readonly isSimulated = true as const;

  dispatchCommand(device: SmartLockDevice, req: DeviceCommandRequest): DeviceCommandResult {
    const occurredAt = nowIsoReadable();

    if (device.connectivity === 'offline_simulated') {
      return {
        protocolAdapter: this.protocolId,
        isSimulated: true,
        simulationLabel: 'SIMULATED',
        accepted: false,
        phase: 'rejected_offline',
        nextPhysicalState: device.physicalState,
        message: `SIMULATED: ${device.id} is offline; command "${req.command}" rejected by protocol gateway.`,
        occurredAt,
      };
    }

    if (
      (device.deviceType === 'estate_gate' || device.supportsSafetyInterlock) &&
      device.physicalState === 'interlock_hold'
    ) {
      return {
        protocolAdapter: this.protocolId,
        isSimulated: true,
        simulationLabel: 'SIMULATED',
        accepted: false,
        phase: 'blocked_interlock',
        nextPhysicalState: 'interlock_hold',
        message: `SIMULATED: Safety obstruction interlock active on ${device.id}; remote actuation blocked.`,
        occurredAt,
      };
    }

    const nextPhysicalState: LockPhysicalState =
      req.command === 'unlock' ? 'unlocked' : req.command === 'lock' ? 'locked' : device.physicalState;

    return {
      protocolAdapter: this.protocolId,
      isSimulated: true,
      simulationLabel: 'SIMULATED',
      accepted: true,
      phase: 'physically_verified',
      nextPhysicalState,
      message: `SIMULATED: ${req.command.toUpperCase()} verified through software telemetry stub (no physical hardware actuated).`,
      occurredAt,
    };
  }

  simulateTelemetryEvent(
    device: SmartLockDevice,
    eventType: SimulatedDeviceEventType
  ): SimulatedEventOutcome {
    const occurredAt = nowIsoReadable();
    let connectivity: ConnectivityStatus = device.connectivity;
    let batteryPercent = device.batteryPercent;
    let physicalState: LockPhysicalState = device.physicalState;
    let doorSensorState: DoorSensorState = device.doorSensorState ?? 'closed';
    let maintenanceStatus: DeviceMaintenanceStatus = device.maintenanceStatus ?? 'operational';
    let severity: 'info' | 'warning' | 'critical' = 'info';
    let summary = '';

    switch (eventType) {
      case 'online':
        connectivity = 'online_simulated';
        if (maintenanceStatus === 'faulty') maintenanceStatus = 'operational';
        severity = 'info';
        summary = `SIMULATED: Heartbeat online restored via ${device.transportMode}.`;
        break;
      case 'offline':
        connectivity = 'offline_simulated';
        severity = 'warning';
        summary = `SIMULATED: Device link lost; heartbeat timeout exceeded.`;
        break;
      case 'low_battery':
        if (device.batteryPercent !== null || device.supportsBattery) {
          batteryPercent = 12;
          maintenanceStatus = 'maintenance_required';
          severity = 'warning';
          summary = `SIMULATED: Low battery threshold triggered (12% simulated charge remaining).`;
        } else {
          connectivity = 'degraded_simulated';
          maintenanceStatus = 'maintenance_required';
          severity = 'warning';
          summary = `SIMULATED: Backup power voltage drop detected on mains controller.`;
        }
        break;
      case 'door_opened':
        doorSensorState = 'open';
        severity = 'info';
        summary = `SIMULATED: Door contact sensor reported OPEN state on ${device.accessPointName}.`;
        break;
      case 'door_closed':
        doorSensorState = 'closed';
        physicalState = 'locked';
        severity = 'info';
        summary = `SIMULATED: Door contact sensor reported CLOSED and relocked.`;
        break;
      case 'access_granted':
        physicalState = 'unlocked';
        severity = 'info';
        summary = `SIMULATED: Access credential verified (software simulation); lock state unlocked.`;
        break;
      case 'access_denied':
        physicalState = 'locked';
        severity = 'warning';
        summary = `SIMULATED: Access credential denied (invalid PIN, expired pass, or interlock hold).`;
        break;
      case 'tamper_alert':
        maintenanceStatus = 'maintenance_required';
        severity = 'critical';
        summary = `SIMULATED: Tamper enclosure switch triggered on ${device.id}; security alert logged.`;
        break;
      case 'device_fault':
        connectivity = 'degraded_simulated';
        maintenanceStatus = 'faulty';
        severity = 'critical';
        summary = `SIMULATED: Controller fault reported; device flagged for technician maintenance or replacement.`;
        break;
    }

    return {
      devicePatch: {
        connectivity,
        batteryPercent,
        physicalState,
        doorSensorState,
        maintenanceStatus,
        lastCommunication: `${occurredAt} (Simulated)`,
      },
      event: {
        organisationId: device.organisationId,
        deviceId: device.id,
        deviceCode: device.id,
        accessPointId: device.accessPointId,
        accessPointName: device.accessPointName,
        eventType,
        severity,
        summary,
        protocolAdapter: this.protocolId,
        isSimulated: true,
        simulationLabel: 'SIMULATED',
        occurredAt,
      },
    };
  }
}

const protocolAdapters = new Map<string, DeviceTransportProtocol>();
const defaultSimulatedAdapter = new SimulatedDeviceTransportAdapter();
protocolAdapters.set(defaultSimulatedAdapter.protocolId, defaultSimulatedAdapter);

export function registerDeviceTransportAdapter(adapter: DeviceTransportProtocol): void {
  protocolAdapters.set(adapter.protocolId, adapter);
}

export function getDeviceTransportAdapter(protocolId = 'simulated-protocol-v1'): DeviceTransportProtocol {
  return protocolAdapters.get(protocolId) ?? defaultSimulatedAdapter;
}
