/**
 * Modul: Kontrak protokol jembatan ekstensi KIPAPP.
 * Tanggung jawab: Konstanta perintah allowlist, versi protokol, tipe pesan,
 * serta validasi origin yang dipakai bersama oleh Web Kinara dan paket ekstensi.
 */

export const KIPAPP_BRIDGE_PROTOCOL_VERSION = 1 as const;
export const KIPAPP_EXTENSION_VERSION = '0.2.0';
export const DEFAULT_KIPAPP_BASE_URL = 'https://kipapp.bps.go.id';

export const KIPAPP_BRIDGE_COMMANDS = [
  'PING',
  'GET_ACTIVE_PROFILE',
  'FETCH_IMPORT_SCOPE',
  'PUSH_PELAKSANAAN_SEGMENT',
] as const;

export type KipappBridgeCommand = (typeof KIPAPP_BRIDGE_COMMANDS)[number];
export type KipappCapability = KipappBridgeCommand;

export const KIPAPP_IMPORT_SCOPES = ['tim_matriks', 'proyek', 'rk_proyek'] as const;
export type KipappImportScope = (typeof KIPAPP_IMPORT_SCOPES)[number];

export type KipappBridgeErrorCode =
  | 'UNKNOWN_COMMAND'
  | 'UNSUPPORTED_COMMAND'
  | 'UNAUTHORIZED_ORIGIN'
  | 'INVALID_REQUEST'
  | 'EXTENSION_UNAVAILABLE'
  | 'TIMEOUT'
  | 'UNAUTHENTICATED_KIPAPP'
  | 'NETWORK_ERROR'
  | 'INTERNAL_ERROR';

export interface KipappBridgeError {
  code: KipappBridgeErrorCode;
  message: string;
}

export type KipappBridgeResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: KipappBridgeError };

export interface PingRequest {
  type: 'PING';
}

export interface PingResponseData {
  version: string;
  protocolVersion: number;
  capabilities: KipappCapability[];
}

export interface GetActiveProfileRequest {
  type: 'GET_ACTIVE_PROFILE';
}

export interface FetchImportScopeParams {
  scope: KipappImportScope;
  tahun: number;
  timkerjaid?: string;
  periodeid?: number | string;
}

export interface FetchImportScopeRequest {
  type: 'FETCH_IMPORT_SCOPE';
  payload: FetchImportScopeParams;
}

export interface FetchImportScopeResponseData {
  scope: KipappImportScope;
  tahun: number;
  payload: unknown[];
  externalKey?: string;
}

/** Ringkasan profil pegawai yang sedang aktif pada sesi peramban KIPAPP. */
export interface KipappActiveProfile {
  kipappPegawaiId: string | null;
  nip: string | null;
  nipBps: string | null;
  nama: string | null;
  jabatan: string | null;
  unitKerja: string | null;
}

/** Payload satu segmen pelaksanaan yang dikirim dari Web Kinara ke ekstensi. */
export interface PushPelaksanaanSegmentPayload {
  kipappRkId: string;
  segmentStart: string;
  segmentEnd: string;
  title: string;
  description: string | null;
  buktiDukungUrl: string | null;
  externalId: string | null;
}

export interface PushPelaksanaanSegmentRequest {
  type: 'PUSH_PELAKSANAAN_SEGMENT';
  payload: PushPelaksanaanSegmentPayload;
}

export interface PushPelaksanaanSegmentResponseData {
  externalId: string;
  operation: 'create' | 'update';
}

export type KipappBridgeRequest =
  | PingRequest
  | GetActiveProfileRequest
  | FetchImportScopeRequest
  | PushPelaksanaanSegmentRequest;

export const DEFAULT_ALLOWED_KINARA_ORIGINS: readonly string[] = [
  'http://localhost:3000',
  'https://kinara.kaltarastats.id',
  'https://kinara.bps.go.id',
  'https://*.kinara.bps.go.id',
];

function normalizeOrigin(raw: string): string | null {
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

/**
 * Validasi origin pengirim pesan terhadap pola allowlist (exact atau wildcard subdomain `https://*.domain`).
 * Berlaku sebagai lapis pertahanan tambahan di luar `externally_connectable` manifest.
 */
export function isAllowedOrigin(
  origin: string | undefined,
  allowedPatterns: readonly string[],
): boolean {
  if (!origin) return false;
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;

  const parsedOrigin = new URL(normalized);

  for (const pattern of allowedPatterns) {
    const trimmed = pattern.replace(/\/\*$/, '').replace(/\/$/, '');
    if (trimmed.includes('://*.')) {
      const [scheme, hostSuffix] = trimmed.split('://*.');
      if (!scheme || !hostSuffix) continue;
      if (parsedOrigin.protocol !== `${scheme}:`) continue;
      // Hanya izinkan subdomain valid, bukan domain yang sekadar berakhiran sama.
      if (parsedOrigin.hostname.endsWith(`.${hostSuffix}`)) {
        return true;
      }
      continue;
    }

    const normalizedPattern = normalizeOrigin(trimmed);
    if (normalizedPattern && normalizedPattern === normalized) {
      return true;
    }
  }

  return false;
}
