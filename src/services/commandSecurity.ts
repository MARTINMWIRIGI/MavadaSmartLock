import type {
  AccessSecurityWorkspaceData,
  RemoteAccessCommandRecord,
  RemoteCommandLifecycleState,
  SmartLockDevice,
} from '../types/portal';

/**
 * Cryptographic Command Envelope & Hardware Security Architecture
 * ---------------------------------------------------------------
 * Designed around:
 * 1. Device Identity (deviceId, serialNumber, deviceKeyId public key fingerprint)
 * 2. Signed short-lived commands (TTL window, canonical payload, HMAC-SHA256 / Ed25519 envelope)
 * 3. Strict command expiry verification
 * 4. One-time nonce / replay protection
 * 5. Physical state confirmation decoupled from transport acknowledgement
 *
 * Notice: No production physical hardware keys or unlock actuators are connected.
 * Sent or Acknowledged commands must NEVER be rendered as physically verified unlocks.
 */

export const REMOTE_COMMAND_TTL_SECONDS = 45;

export interface SignedCommandEnvelope {
  commandId: string;
  organisationId: string;
  deviceId: string;
  deviceSerial: string;
  deviceKeyId: string;
  action: 'unlock' | 'lock' | 'emergency_unlock' | 'status_probe';
  nonce: string;
  issuedAt: string;
  expiresAt: string;
  signatureAlgorithm: string;
  commandSignature: string;
}

export interface NonceVerificationResult {
  valid: boolean;
  reason?: string;
}

export function deriveDeviceKeyId(device: SmartLockDevice): string {
  const cleanSerial = device.serialNumber.replace(/[^A-Z0-9]/gi, '').slice(-8) || '00000000';
  return `DEV-KEY-${device.id}-${cleanSerial}`;
}

export function generateCommandNonce(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return `nce-${globalThis.crypto.randomUUID().slice(0, 16)}`;
  }
  return `nce-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Computes a deterministic canonical digest tag for software-simulated envelopes in preview
 * mode without hardcoding any server secret in client code. Real server-side commands are
 * signed exclusively by the backend API using a server-only HMAC signing key.
 */
export function buildSimulatedCommandSignature(payload: {
  commandId: string;
  deviceId: string;
  deviceSerial: string;
  deviceKeyId: string;
  action: string;
  nonce: string;
  issuedAt: string;
  expiresAt: string;
}): string {
  const canonical = [
    payload.commandId,
    payload.deviceId,
    payload.deviceSerial,
    payload.deviceKeyId,
    payload.action,
    payload.nonce,
    payload.issuedAt,
    payload.expiresAt,
  ].join('|');

  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < canonical.length; i += 1) {
    const code = canonical.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `simsig.${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function isCommandExpired(expiresAt: string, nowMs = Date.now()): boolean {
  const expMs = new Date(expiresAt).getTime();
  if (Number.isNaN(expMs)) return true;
  return nowMs > expMs;
}

export function verifyEnvelopeBeforeDispatch(
  envelope: Pick<RemoteAccessCommandRecord, 'nonce' | 'expiresAt' | 'deviceKeyId' | 'commandSignature'>,
  consumedNonces: Set<string>,
  nowMs = Date.now()
): NonceVerificationResult {
  if (!envelope.deviceKeyId || !envelope.commandSignature) {
    return { valid: false, reason: 'Missing device identity or command signature.' };
  }
  if (consumedNonces.has(envelope.nonce)) {
    return {
      valid: false,
      reason: `Replay protection triggered: nonce ${envelope.nonce} was already consumed.`,
    };
  }
  if (isCommandExpired(envelope.expiresAt, nowMs)) {
    return {
      valid: false,
      reason: 'Short-lived command TTL expired before physical confirmation.',
    };
  }
  return { valid: true };
}

export const COMMAND_STAGE_LABELS: Record<
  RemoteCommandLifecycleState,
  { label: string; isPhysicallyUnlocked: boolean; explanation: string }
> = {
  requested: {
    label: 'Requested',
    isPhysicallyUnlocked: false,
    explanation: 'Command request logged. Not authorised, sent, or physically confirmed.',
  },
  authorised: {
    label: 'Authorised',
    isPhysicallyUnlocked: false,
    explanation: 'RBAC & device assignment verified. Signed short-lived envelope minted.',
  },
  sent: {
    label: 'Sent (Unconfirmed)',
    isPhysicallyUnlocked: false,
    explanation: 'Envelope dispatched to transport queue. Lock state has NOT changed.',
  },
  acknowledged: {
    label: 'Acknowledged (Not Physically Confirmed)',
    isPhysicallyUnlocked: false,
    explanation:
      'Gateway/device receipt acknowledged signature & nonce, NOT a physically verified unlock.',
  },
  physically_confirmed: {
    label: 'Physically Confirmed (Simulated)',
    isPhysicallyUnlocked: true,
    explanation: 'Simulated physical bolt sensor confirmed state transition.',
  },
  failed: {
    label: 'Failed',
    isPhysicallyUnlocked: false,
    explanation: 'Command rejected due to offline link, interlock hold, or replay/signature check.',
  },
  expired: {
    label: 'Expired',
    isPhysicallyUnlocked: false,
    explanation: 'Short-lived command TTL elapsed before physical confirmation; nonce invalidated.',
  },
};

export type UnusedStage6TypeCheck = AccessSecurityWorkspaceData;
