/**
 * Modul: Kontrak protokol jembatan ekstensi KIPAPP.
 * Tanggung jawab: Konstanta perintah allowlist, versi protokol, tipe pesan,
 * serta validasi origin yang dipakai bersama oleh Web Kinara dan paket ekstensi.
 */

export const KIPAPP_BRIDGE_PROTOCOL_VERSION = 2 as const;
export const KIPAPP_EXTENSION_VERSION = '0.3.0';
export const DEFAULT_KIPAPP_BASE_URL = 'https://kipapp.bps.go.id';

/** Satu-satunya status SKP yang terbukti masih menerima perubahan; status lain diperlakukan terkunci. */
export const KIPAPP_SKP_STATUS_TERBUKA = 'Sedang dibuat';

export function isSkpTerbuka(status: string): boolean {
  return status.trim().toLowerCase() === KIPAPP_SKP_STATUS_TERBUKA.toLowerCase();
}

/** Nama dianggap sama bila hanya berbeda spasi atau huruf besar. */
export function normalizeNama(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export const KIPAPP_BRIDGE_COMMANDS = [
  'PING',
  'GET_ACTIVE_PROFILE',
  'FETCH_IMPORT_SCOPE',
  'FETCH_OWN_SKP',
  'LIST_PELAKSANAAN',
  'SAVE_PELAKSANAAN',
  'DELETE_PELAKSANAAN',
  'CREATE_RK_TAMBAHAN',
  'CREATE_IKI',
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
  /** Data yang dituju sudah tidak ada di KIPAPP. */
  | 'NOT_FOUND'
  /** SKP atau Pelaksanaan itu sudah dikirim untuk dinilai, jadi tidak boleh diubah dari Kinara. */
  | 'LOCKED'
  /** KIPAPP mungkin sudah menyimpan. Jangan diulang sebelum diperiksa, karena bisa menggandakan data. */
  | 'UNKNOWN_OUTCOME'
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

export interface FetchOwnSkpParams {
  tahun: number;
}

export interface FetchOwnSkpRequest {
  type: 'FETCH_OWN_SKP';
  payload: FetchOwnSkpParams;
}

/** NIP pada baris KIPAPP; server Kinara memakainya untuk menolak SKP milik orang lain. */
interface KipappRowOwner {
  nip: string | null;
  nipBps: string | null;
}

export interface KipappOwnIki {
  ikiId: string;
  teks: string;
}

export interface KipappOwnRk extends KipappRowOwner {
  rkId: string;
  jenis: 'UTAMA' | 'TAMBAHAN';
  nama: string;
  rkAtasan: string | null;
  kipappTimId: string | null;
  namaTim: string | null;
  /** `null` bila KIPAPP tidak memberi jumlahnya; tidak sama dengan 0. */
  jumlahCapaian: number | null;
  /** Jumlah Pelaksanaan pada RK ini yang punya bukti dukung. */
  jumlahBuktiDukung: number;
  iki: KipappOwnIki[];
}

/** Satu SKP triwulan milik akun KIPAPP yang sedang login. */
export interface KipappOwnSkp extends KipappRowOwner {
  skpId: string;
  triwulan: number;
  status: string;
  /** ID Pelaksanaan yang sudah ikut "Kirim untuk dinilai" di KIPAPP. */
  pelaksanaanDikirim: string[];
  rk: KipappOwnRk[];
}

export interface FetchOwnSkpResponseData {
  tahun: number;
  skp: KipappOwnSkp[];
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

/** Satu SKP triwulan; ekstensi memastikan SKP itu milik akun yang login sebelum memakainya. */
export interface KipappSkpRef {
  tahun: number;
  skpId: string;
}

export interface KipappPelaksanaan {
  id: string;
  rkId: string;
  kegiatan: string;
  /** `YYYY-MM-DD`; kosong bila KIPAPP tidak memberinya. */
  tanggal: string;
  tanggalSelesai: string;
  /** Sudah ikut "Kirim untuk dinilai" di KIPAPP. */
  sudahDikirim: boolean;
}

export interface ListPelaksanaanResponseData {
  status: string;
  bisaDiubah: boolean;
  pelaksanaan: KipappPelaksanaan[];
}

export interface SavePelaksanaanPayload extends KipappSkpRef {
  rkId: string;
  kegiatan: string;
  tanggal: string;
  tanggalSelesai: string;
  progres: number;
  capaian: string;
  dataDukung: string | null;
  masukCapaianSkp: boolean;
  /** Terisi berarti mengubah Pelaksanaan itu; `null` berarti membuat yang baru. */
  externalId: string | null;
}

export interface SavePelaksanaanResponseData {
  externalId: string;
  operation: 'create' | 'update';
}

export interface DeletePelaksanaanPayload extends KipappSkpRef {
  externalId: string;
}

export interface CreateRkTambahanPayload extends KipappSkpRef {
  nama: string;
}

export interface CreateIkiPayload extends KipappSkpRef {
  rkId: string;
  teks: string;
}

export type KipappBridgeRequest =
  | PingRequest
  | GetActiveProfileRequest
  | FetchImportScopeRequest
  | FetchOwnSkpRequest
  | { type: 'LIST_PELAKSANAAN'; payload: KipappSkpRef }
  | { type: 'SAVE_PELAKSANAAN'; payload: SavePelaksanaanPayload }
  | { type: 'DELETE_PELAKSANAAN'; payload: DeletePelaksanaanPayload }
  | { type: 'CREATE_RK_TAMBAHAN'; payload: CreateRkTambahanPayload }
  | { type: 'CREATE_IKI'; payload: CreateIkiPayload };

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
