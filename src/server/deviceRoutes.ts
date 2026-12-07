import express from 'express';
import { z } from 'zod';
import {
  assertOrgPermission,
  requireSupabaseAuth,
  writeAuditLog,
} from './authMiddleware.ts';
import type { AuthedRequest } from './authMiddleware.ts';
import { getSupabaseAdmin } from './supabaseAdmin.ts';
import { getDeviceTransportAdapter } from '../services/deviceProtocol.ts';
import type {
  AppRole,
  CommissioningStatus,
  ConnectivityStatus,
  DeviceMaintenanceStatus,
  DeviceType,
  DoorSensorState,
  LockPhysicalState,
  SimulatedDeviceEventType,
  SmartLockDevice,
} from '../types/portal.ts';

const DEVICE_READ_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'property_manager',
  'caretaker',
  'security_officer',
  'maintenance_technician',
];

const DEVICE_WRITE_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'maintenance_technician',
];

const DEVICE_SIMULATE_ROLES: readonly AppRole[] = [
  'org_owner',
  'estate_manager',
  'security_officer',
  'maintenance_technician',
];

const DEVICE_TYPES = [
  'apartment_door',
  'office_door',
  'estate_gate',
  'pedestrian_gate',
  'shared_entrance',
  'common_area',
] as const;

const SIMULATED_EVENTS = [
  'online',
  'offline',
  'low_battery',
  'door_opened',
  'door_closed',
  'access_granted',
  'access_denied',
  'tamper_alert',
  'device_fault',
] as const;

const registerDeviceSchema = z.object({
  organisationId: z.string().uuid(),
  estateId: z.string().uuid().nullable().optional(),
  accessPointId: z.string().uuid().nullable().optional(),
  deviceCode: z.string().min(3).max(40),
  serialNumber: z.string().min(4).max(80),
  deviceType: z.enum(DEVICE_TYPES),
  modelName: z.string().min(2).max(120).default('Mavada SL-Series (Simulated)'),
  transportMode: z
    .enum([
      '4G LTE eSIM (Planned — Simulated)',
      'Wi-Fi Bridge (Simulated)',
      'Gate Controller (Simulated)',
    ])
    .default('Wi-Fi Bridge (Simulated)'),
  supportsBattery: z.boolean().default(true),
  batteryPercent: z.number().int().min(0).max(100).nullable().optional(),
  firmwareVersion: z.string().min(2).max(40).default('SIM-FW-1.4.2'),
  installerName: z.string().max(120).optional(),
  installedAt: z.string().max(30).optional(),
  installationNotes: z.string().max(400).optional(),
  supportsBiometricLocalOnly: z.boolean().default(false),
  hasDoorSensor: z.boolean().default(true),
  hasTamperSensor: z.boolean().default(true),
  supportsSafetyInterlock: z.boolean().default(false),
});

const updateDeviceSchema = z.object({
  organisationId: z.string().uuid().optional(),
  firmwareVersion: z.string().min(2).max(40).optional(),
  maintenanceStatus: z
    .enum(['operational', 'maintenance_required', 'under_maintenance', 'faulty', 'retired'])
    .optional(),
  commissioningStatus: z
    .enum(['pending_install', 'commissioned', 'decommissioned'])
    .optional(),
  installerName: z.string().max(120).optional(),
  installedAt: z.string().max(30).optional(),
  installationNotes: z.string().max(400).optional(),
});

const assignDeviceSchema = z.object({
  organisationId: z.string().uuid(),
  estateId: z.string().uuid().nullable().optional(),
  accessPointId: z.string().uuid().nullable(),
});

const replaceDeviceSchema = z.object({
  replacementDeviceId: z.string().uuid().optional(),
  newDevice: registerDeviceSchema.omit({ organisationId: true, estateId: true, accessPointId: true }).optional(),
  reason: z.string().max(300).optional(),
});

const simulateEventSchema = z.object({
  eventType: z.enum(SIMULATED_EVENTS),
});

function formatTimestamp(ts?: string | null): string {
  if (!ts) return '—';
  return String(ts).slice(0, 19).replace('T', ' ') + ' (Simulated)';
}

function mapDeviceRow(
  row: Record<string, unknown>,
  apMap: Map<string, { name: string }>,
  estateMap: Map<string, { name: string }>
): SmartLockDevice {
  const apId = row.access_point_id ? String(row.access_point_id) : null;
  const estateId = row.estate_id ? String(row.estate_id) : null;
  const ap = apId ? apMap.get(apId) : undefined;
  const est = estateId ? estateMap.get(estateId) : undefined;
  return {
    id: String(row.device_code),
    serialNumber: String(row.serial_number),
    accessPointId: apId,
    accessPointName: ap?.name ?? 'Unassigned Stock Device',
    organisationId: String(row.organisation_id),
    estateId,
    estateName: est?.name ?? 'Organisation Inventory',
    locationLabel: ap?.name ?? est?.name ?? 'Pending Physical Assignment',
    deviceType: row.device_type as DeviceType,
    modelName: row.model_name ? String(row.model_name) : undefined,
    connectivity: row.connectivity_status as ConnectivityStatus,
    transportMode: row.transport_mode as SmartLockDevice['transportMode'],
    supportsBattery: Boolean(row.supports_battery),
    batteryPercent:
      row.battery_percent === null || row.battery_percent === undefined
        ? null
        : Number(row.battery_percent),
    firmwareVersion: String(row.firmware_version),
    installedAt: row.installed_at ? String(row.installed_at) : 'Pending',
    installerName: row.installer_name ? String(row.installer_name) : undefined,
    installationNotes: row.installation_notes ? String(row.installation_notes) : undefined,
    lastCommunication: formatTimestamp(
      row.last_communication_at ? String(row.last_communication_at) : null
    ),
    physicalState: row.physical_state as LockPhysicalState,
    doorSensorState: (row.door_sensor_state as DoorSensorState) ?? 'closed',
    maintenanceStatus: (row.maintenance_status as DeviceMaintenanceStatus) ?? 'operational',
    commissioningStatus: (row.commissioning_status as CommissioningStatus) ?? 'commissioned',
    replacedByDeviceId: row.replaced_by_device_id ? String(row.replaced_by_device_id) : null,
    supportsBiometricLocalOnly: Boolean(row.supports_biometric_local_only),
    hasDoorSensor: Boolean(row.has_door_sensor),
    hasTamperSensor: Boolean(row.has_tamper_sensor),
    supportsSafetyInterlock: Boolean(row.supports_safety_interlock),
    isSimulated: true,
    simulationTag: 'SIMULATED',
  };
}

async function resolveDeviceByKey(deviceKey: string) {
  const admin = getSupabaseAdmin()!;
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(deviceKey);
  const { data } = await admin
    .from('smartlock_devices')
    .select('*')
    .eq(isUuid ? 'id' : 'device_code', deviceKey)
    .maybeSingle();
  return data;
}

export function createDeviceRouter() {
  const router = express.Router();
  router.use(requireSupabaseAuth);

  // Scoped Device Registry, Access Points & Simulated Events Workspace
  router.get('/workspace', async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const requestedOrgId =
      typeof req.query.organisationId === 'string' && req.query.organisationId
        ? req.query.organisationId
        : undefined;

    if (!caller.isSuperAdmin) {
      const targetOrgId = requestedOrgId ?? caller.memberships[0]?.organisationId ?? '';
      if (!targetOrgId) {
        return res.status(403).json({ error: 'No active organisation membership.' });
      }
      const check = assertOrgPermission(caller, targetOrgId, DEVICE_READ_ROLES);
      if (!check.ok) return res.status(check.status).json({ error: check.error });
    }

    const admin = getSupabaseAdmin()!;
    const filterOrgId = caller.isSuperAdmin
      ? requestedOrgId
      : requestedOrgId ?? caller.memberships[0]?.organisationId;

    let devQuery = admin
      .from('smartlock_devices')
      .select('*')
      .order('created_at', { ascending: false });
    let evtQuery = admin
      .from('device_events')
      .select('*')
      .order('occurred_at', { ascending: false })
      .limit(100);
    let apQuery = admin.from('access_points').select('*').order('name');
    let estQuery = admin.from('estates').select('*').order('name');
    let orgQuery = admin.from('organisations').select('*').order('name');

    if (filterOrgId) {
      devQuery = devQuery.eq('organisation_id', filterOrgId);
      evtQuery = evtQuery.eq('organisation_id', filterOrgId);
      apQuery = apQuery.eq('organisation_id', filterOrgId);
      estQuery = estQuery.eq('organisation_id', filterOrgId);
      orgQuery = orgQuery.eq('id', filterOrgId);
    }

    const [devRes, evtRes, apRes, estRes, orgRes] = await Promise.all([
      devQuery,
      evtQuery,
      apQuery,
      estQuery,
      orgQuery,
    ]);

    if (devRes.error || evtRes.error) {
      return res.status(500).json({ error: 'Unable to load SmartLock device workspace.' });
    }

    const apMap = new Map<string, { name: string }>();
    for (const ap of apRes.data ?? []) {
      apMap.set(String(ap.id), { name: String(ap.name) });
    }
    const estateMap = new Map<string, { name: string }>();
    for (const est of estRes.data ?? []) {
      estateMap.set(String(est.id), { name: String(est.name) });
    }

    return res.json({
      devices: (devRes.data ?? []).map((row) =>
        mapDeviceRow(row as Record<string, unknown>, apMap, estateMap)
      ),
      events: (evtRes.data ?? []).map((e) => ({
        id: String(e.id),
        organisationId: String(e.organisation_id),
        deviceId: String(e.device_code),
        deviceCode: String(e.device_code),
        accessPointId: e.access_point_id ? String(e.access_point_id) : null,
        accessPointName: e.access_point_id
          ? apMap.get(String(e.access_point_id))?.name ?? 'Access Point'
          : 'Unassigned',
        eventType: e.event_type,
        severity: e.severity,
        summary: String(e.summary),
        protocolAdapter: String(e.protocol_adapter),
        isSimulated: true,
        simulationLabel: 'SIMULATED',
        occurredAt: String(e.occurred_at),
      })),
      accessPoints: (apRes.data ?? []).map((ap) => ({
        id: String(ap.id),
        organisationId: String(ap.organisation_id),
        estateId: String(ap.estate_id),
        buildingId: ap.building_id ? String(ap.building_id) : undefined,
        floorId: ap.floor_id ? String(ap.floor_id) : undefined,
        unitId: ap.unit_id ? String(ap.unit_id) : undefined,
        name: String(ap.name),
        deviceType: ap.device_type as DeviceType,
        requiresSafetyInterlock: Boolean(ap.requires_safety_interlock),
      })),
      estates: (estRes.data ?? []).map((e) => ({
        id: String(e.id),
        organisationId: String(e.organisation_id),
        name: String(e.name),
        location: String(e.location ?? ''),
        buildingCount: 0,
        unitCount: 0,
        occupiedUnits: 0,
      })),
      organisations: (orgRes.data ?? []).map((o) => ({
        id: String(o.id),
        name: String(o.name),
        slug: String(o.slug),
        planTier: String(o.plan_tier ?? 'Standard'),
        estateCount: 0,
        unitCount: 0,
        deviceCount: 0,
        status: String(o.status ?? 'active'),
        primaryContact: String(o.primary_contact_name ?? '—'),
      })),
    });
  });

  // Register a New Simulated SmartLock Device
  router.post('/', async (req: AuthedRequest, res) => {
    const parsed = registerDeviceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid device registration payload.' });
    }

    const check = assertOrgPermission(req.caller!, parsed.data.organisationId, DEVICE_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    let resolvedEstateId = parsed.data.estateId ?? null;

    if (parsed.data.accessPointId) {
      const { data: ap } = await admin
        .from('access_points')
        .select('id, estate_id, organisation_id')
        .eq('id', parsed.data.accessPointId)
        .eq('organisation_id', parsed.data.organisationId)
        .maybeSingle();
      if (!ap) {
        return res.status(403).json({
          error: 'Target access point does not belong to this organisation.',
        });
      }
      resolvedEstateId = String(ap.estate_id);
    }

    const batteryVal = parsed.data.supportsBattery
      ? parsed.data.batteryPercent ?? 100
      : null;

    const { data, error } = await admin
      .from('smartlock_devices')
      .insert({
        device_code: parsed.data.deviceCode.trim().toUpperCase(),
        serial_number: parsed.data.serialNumber.trim().toUpperCase(),
        organisation_id: parsed.data.organisationId,
        estate_id: resolvedEstateId,
        access_point_id: parsed.data.accessPointId ?? null,
        device_type: parsed.data.deviceType,
        model_name: parsed.data.modelName,
        transport_mode: parsed.data.transportMode,
        supports_battery: parsed.data.supportsBattery,
        battery_percent: batteryVal,
        firmware_version: parsed.data.firmwareVersion,
        installer_name: parsed.data.installerName ?? null,
        installed_at: parsed.data.installedAt || null,
        installation_notes: parsed.data.installationNotes ?? null,
        supports_biometric_local_only: parsed.data.supportsBiometricLocalOnly,
        has_door_sensor: parsed.data.hasDoorSensor,
        has_tamper_sensor: parsed.data.hasTamperSensor,
        supports_safety_interlock:
          parsed.data.deviceType === 'estate_gate' || parsed.data.supportsSafetyInterlock,
        commissioning_status: parsed.data.accessPointId ? 'commissioned' : 'pending_install',
        is_simulated: true,
      })
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({
        error: 'Could not register device. Verify Device ID and Serial Number are unique.',
      });
    }

    await admin.from('device_events').insert({
      organisation_id: parsed.data.organisationId,
      device_id: data.id,
      device_code: data.device_code,
      access_point_id: data.access_point_id,
      event_type: 'device_registered',
      severity: 'info',
      summary: `SIMULATED: Device ${data.device_code} (${data.serial_number}) registered.`,
      protocol_adapter: 'simulated-protocol-v1',
      is_simulated: true,
      simulation_label: 'SIMULATED',
      actor_user_id: req.caller!.userId,
    });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'device.registered',
      targetType: 'smartlock_device',
      targetId: String(data.id),
      metadata: { deviceCode: data.device_code, serialNumber: data.serial_number },
      ipAddress: req.ip,
    });

    return res.status(201).json(data);
  });

  // Update Firmware, Installation Record & Maintenance Status
  router.patch('/:id', async (req: AuthedRequest, res) => {
    const existing = await resolveDeviceByKey(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Device not found.' });

    const check = assertOrgPermission(
      req.caller!,
      String(existing.organisation_id),
      DEVICE_WRITE_ROLES
    );
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const parsed = updateDeviceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid device update payload.' });

    const patch: Record<string, unknown> = {};
    if (parsed.data.firmwareVersion !== undefined)
      patch.firmware_version = parsed.data.firmwareVersion;
    if (parsed.data.maintenanceStatus !== undefined)
      patch.maintenance_status = parsed.data.maintenanceStatus;
    if (parsed.data.commissioningStatus !== undefined)
      patch.commissioning_status = parsed.data.commissioningStatus;
    if (parsed.data.installerName !== undefined)
      patch.installer_name = parsed.data.installerName;
    if (parsed.data.installedAt !== undefined)
      patch.installed_at = parsed.data.installedAt || null;
    if (parsed.data.installationNotes !== undefined)
      patch.installation_notes = parsed.data.installationNotes;

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('smartlock_devices')
      .update(patch)
      .eq('id', existing.id)
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Unable to update device.' });

    const eventType =
      parsed.data.firmwareVersion && parsed.data.firmwareVersion !== existing.firmware_version
        ? 'firmware_updated'
        : 'maintenance_updated';

    await admin.from('device_events').insert({
      organisation_id: existing.organisation_id,
      device_id: existing.id,
      device_code: existing.device_code,
      access_point_id: existing.access_point_id,
      event_type: eventType,
      severity: data.maintenance_status === 'faulty' ? 'warning' : 'info',
      summary: `SIMULATED: Updated ${data.device_code} (firmware ${data.firmware_version}, maintenance ${data.maintenance_status}).`,
      protocol_adapter: 'simulated-protocol-v1',
      is_simulated: true,
      simulation_label: 'SIMULATED',
      actor_user_id: req.caller!.userId,
    });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: String(existing.organisation_id),
      action: 'device.updated',
      targetType: 'smartlock_device',
      targetId: String(existing.id),
      metadata: patch,
      ipAddress: req.ip,
    });

    return res.json(data);
  });

  // Assign or Reassign Device to Property & Access Point
  router.post('/:id/assign', async (req: AuthedRequest, res) => {
    const existing = await resolveDeviceByKey(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Device not found.' });

    const parsed = assignDeviceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid assignment payload.' });

    if (
      !req.caller!.isSuperAdmin &&
      parsed.data.organisationId !== String(existing.organisation_id)
    ) {
      return res.status(403).json({
        error: 'Organisation isolation violation: cannot reassign devices across organisations.',
      });
    }

    const check = assertOrgPermission(
      req.caller!,
      parsed.data.organisationId,
      DEVICE_WRITE_ROLES
    );
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const admin = getSupabaseAdmin()!;
    let targetEstateId = parsed.data.estateId ?? null;

    if (parsed.data.accessPointId) {
      const { data: ap } = await admin
        .from('access_points')
        .select('id, estate_id, name')
        .eq('id', parsed.data.accessPointId)
        .eq('organisation_id', parsed.data.organisationId)
        .maybeSingle();
      if (!ap) {
        return res.status(403).json({
          error: 'Target access point does not belong to target organisation.',
        });
      }
      targetEstateId = String(ap.estate_id);
    }

    const { data, error } = await admin
      .from('smartlock_devices')
      .update({
        organisation_id: parsed.data.organisationId,
        estate_id: targetEstateId,
        access_point_id: parsed.data.accessPointId,
        commissioning_status: parsed.data.accessPointId ? 'commissioned' : 'pending_install',
      })
      .eq('id', existing.id)
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Failed to assign device.' });

    await admin.from('device_events').insert({
      organisation_id: parsed.data.organisationId,
      device_id: existing.id,
      device_code: existing.device_code,
      access_point_id: parsed.data.accessPointId,
      event_type: 'device_assigned',
      severity: 'info',
      summary: parsed.data.accessPointId
        ? `SIMULATED: ${existing.device_code} assigned to access point ${parsed.data.accessPointId}.`
        : `SIMULATED: ${existing.device_code} unassigned to organisation inventory.`,
      protocol_adapter: 'simulated-protocol-v1',
      is_simulated: true,
      simulation_label: 'SIMULATED',
      actor_user_id: req.caller!.userId,
    });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: parsed.data.organisationId,
      action: 'device.assigned',
      targetType: 'smartlock_device',
      targetId: String(existing.id),
      metadata: {
        accessPointId: parsed.data.accessPointId,
        estateId: targetEstateId,
      },
      ipAddress: req.ip,
    });

    return res.json(data);
  });

  // Replace Faulty/Retired Device Workflow
  router.post('/:id/replace', async (req: AuthedRequest, res) => {
    const oldDevice = await resolveDeviceByKey(req.params.id);
    if (!oldDevice) return res.status(404).json({ error: 'Target device not found.' });

    const orgId = String(oldDevice.organisation_id);
    const check = assertOrgPermission(req.caller!, orgId, DEVICE_WRITE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const parsed = replaceDeviceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid replacement request.' });

    const admin = getSupabaseAdmin()!;
    let replacementRow: Record<string, unknown> | null = null;

    if (parsed.data.replacementDeviceId) {
      const { data: existingSpare } = await admin
        .from('smartlock_devices')
        .select('*')
        .eq('id', parsed.data.replacementDeviceId)
        .eq('organisation_id', orgId)
        .maybeSingle();
      if (!existingSpare) {
        return res.status(404).json({
          error: 'Replacement device not found in this organisation.',
        });
      }
      const { data: updatedSpare, error: spareErr } = await admin
        .from('smartlock_devices')
        .update({
          estate_id: oldDevice.estate_id,
          access_point_id: oldDevice.access_point_id,
          commissioning_status: oldDevice.access_point_id ? 'commissioned' : 'pending_install',
          maintenance_status: 'operational',
        })
        .eq('id', existingSpare.id)
        .select('*')
        .single();
      if (spareErr || !updatedSpare) {
        return res.status(400).json({ error: 'Unable to activate replacement device.' });
      }
      replacementRow = updatedSpare as Record<string, unknown>;
    } else if (parsed.data.newDevice) {
      const nd = parsed.data.newDevice;
      const { data: createdSpare, error: createErr } = await admin
        .from('smartlock_devices')
        .insert({
          device_code: nd.deviceCode.trim().toUpperCase(),
          serial_number: nd.serialNumber.trim().toUpperCase(),
          organisation_id: orgId,
          estate_id: oldDevice.estate_id,
          access_point_id: oldDevice.access_point_id,
          device_type: nd.deviceType,
          model_name: nd.modelName,
          transport_mode: nd.transportMode,
          supports_battery: nd.supportsBattery,
          battery_percent: nd.supportsBattery ? nd.batteryPercent ?? 100 : null,
          firmware_version: nd.firmwareVersion,
          installer_name: nd.installerName ?? null,
          installed_at: nd.installedAt || null,
          installation_notes: nd.installationNotes ?? `Replaced ${oldDevice.device_code}`,
          supports_biometric_local_only: nd.supportsBiometricLocalOnly,
          has_door_sensor: nd.hasDoorSensor,
          has_tamper_sensor: nd.hasTamperSensor,
          supports_safety_interlock:
            nd.deviceType === 'estate_gate' || nd.supportsSafetyInterlock,
          commissioning_status: oldDevice.access_point_id ? 'commissioned' : 'pending_install',
          is_simulated: true,
        })
        .select('*')
        .single();
      if (createErr || !createdSpare) {
        return res.status(400).json({
          error: 'Could not register replacement device. Verify ID and Serial Number are unique.',
        });
      }
      replacementRow = createdSpare as Record<string, unknown>;
    } else {
      return res.status(400).json({
        error: 'Provide either replacementDeviceId or newDevice details.',
      });
    }

    await admin
      .from('smartlock_devices')
      .update({
        access_point_id: null,
        maintenance_status: 'retired',
        commissioning_status: 'decommissioned',
        replaced_by_device_id: replacementRow.id,
      })
      .eq('id', oldDevice.id);

    await admin.from('device_events').insert({
      organisation_id: orgId,
      device_id: replacementRow.id,
      device_code: String(replacementRow.device_code),
      access_point_id: oldDevice.access_point_id,
      event_type: 'device_replaced',
      severity: 'info',
      summary: `SIMULATED: ${String(replacementRow.device_code)} replaced retired unit ${String(oldDevice.device_code)}.`,
      protocol_adapter: 'simulated-protocol-v1',
      is_simulated: true,
      simulation_label: 'SIMULATED',
      actor_user_id: req.caller!.userId,
    });

    await writeAuditLog({
      actorUserId: req.caller!.userId,
      actorEmail: req.caller!.email,
      actorRole: check.actorRole,
      organisationId: orgId,
      action: 'device.replaced',
      targetType: 'smartlock_device',
      targetId: String(oldDevice.id),
      metadata: {
        oldDeviceCode: oldDevice.device_code,
        replacementDeviceCode: replacementRow.device_code,
        reason: parsed.data.reason ?? '',
      },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, replacedId: oldDevice.id, replacement: replacementRow });
  });

  // Trigger Simulated Telemetry / Device Event via Protocol Abstraction
  router.post('/:id/simulate', async (req: AuthedRequest, res) => {
    const existing = await resolveDeviceByKey(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Device not found.' });

    const orgId = String(existing.organisation_id);
    const check = assertOrgPermission(req.caller!, orgId, DEVICE_SIMULATE_ROLES);
    if (!check.ok) return res.status(check.status).json({ error: check.error });

    const parsed = simulateEventSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Unsupported simulated event type.' });

    const mapped = mapDeviceRow(existing as Record<string, unknown>, new Map(), new Map());
    const adapter = getDeviceTransportAdapter();
    const outcome = adapter.simulateTelemetryEvent(
      mapped,
      parsed.data.eventType as SimulatedDeviceEventType
    );

    const admin = getSupabaseAdmin()!;
    await admin
      .from('smartlock_devices')
      .update({
        connectivity_status: outcome.devicePatch.connectivity ?? mapped.connectivity,
        battery_percent:
          outcome.devicePatch.batteryPercent !== undefined
            ? outcome.devicePatch.batteryPercent
            : mapped.batteryPercent,
        physical_state: outcome.devicePatch.physicalState ?? mapped.physicalState,
        door_sensor_state: outcome.devicePatch.doorSensorState ?? mapped.doorSensorState,
        maintenance_status: outcome.devicePatch.maintenanceStatus ?? mapped.maintenanceStatus,
        last_communication_at: new Date().toISOString(),
      })
      .eq('id', existing.id);

    const { data: evtRow, error: evtErr } = await admin
      .from('device_events')
      .insert({
        organisation_id: orgId,
        device_id: existing.id,
        device_code: existing.device_code,
        access_point_id: existing.access_point_id,
        event_type: outcome.event.eventType,
        severity: outcome.event.severity,
        summary: outcome.event.summary,
        protocol_adapter: adapter.protocolId,
        is_simulated: true,
        simulation_label: 'SIMULATED',
        actor_user_id: req.caller!.userId,
      })
      .select('*')
      .single();

    if (evtErr) {
      return res.status(500).json({ error: 'Failed to record simulated device event.' });
    }

    return res.status(201).json({
      simulated: true,
      simulationLabel: 'SIMULATED',
      event: evtRow,
      patch: outcome.devicePatch,
    });
  });

  return router;
}
