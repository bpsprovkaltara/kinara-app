/**
 * Modul: Adapter HTTP KIPAPP terisolasi di sisi ekstensi.
 * Tanggung jawab: Mengurung seluruh endpoint internal KIPAPP, penggunaan sesi SSO
 * peramban (`credentials: 'include'`), dan pemetaan field JSON KIPAPP di satu tempat.
 * Adapter tidak pernah menyentuh kredensial atau API Kinara.
 */

import {
  DEFAULT_KIPAPP_BASE_URL,
  type KipappActiveProfile,
  type KipappBridgeResponse,
} from '../../src/shared/kipapp-bridge/protocol';

export const DEFAULT_KIPAPP_PROFILE_PATH = '/api/v1/user/profile';

export interface KipappAdapter {
  getActiveProfile(): Promise<KipappBridgeResponse<KipappActiveProfile>>;
}

export interface KipappAdapterOptions {
  baseUrl?: string;
  profilePath?: string;
  fetchFn?: typeof fetch;
}

const SSO_REDIRECT_PATTERN = /\/(sso|login|auth|signin|openid-connect|keycloak|cas)\b/i;

function normalizeString(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function pickString(record: Record<string, unknown>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const normalized = normalizeString(record[key]);
    if (normalized) return normalized;
  }
  return null;
}

function isRedirectedToSso(response: Response): boolean {
  if (response.type === 'opaqueredirect') return true;
  if (!response.redirected || !response.url) return false;
  try {
    const parsed = new URL(response.url);
    return (
      parsed.hostname.includes('sso.') ||
      SSO_REDIRECT_PATTERN.test(parsed.pathname)
    );
  } catch {
    return SSO_REDIRECT_PATTERN.test(response.url);
  }
}

function extractProfileRecord(payload: unknown): Record<string, unknown> | null {
  const root = asRecord(payload);
  if (!root) return null;

  if (
    root.authenticated === false ||
    root.logged_in === false ||
    root.loggedIn === false ||
    root.status === false
  ) {
    return null;
  }

  const nested =
    asRecord(root.data) ??
    asRecord(root.user) ??
    asRecord(root.profile) ??
    asRecord(root.pegawai);

  if (nested) return nested;
  if ('data' in root && root.data === null) return null;
  if ('user' in root && root.user === null) return null;
  return root;
}

function mapActiveProfile(record: Record<string, unknown>): KipappActiveProfile | null {
  const kipappPegawaiId = pickString(record, [
    'pegawaiid',
    'pegawai_id',
    'pegawaiId',
    'kipappPegawaiId',
    'id_pegawai',
  ]);
  const nip = pickString(record, ['nipbaru', 'nip_baru', 'nipBaru', 'nip']);
  const nipBps = pickString(record, ['niplama', 'nip_lama', 'nipLama', 'nip_bps', 'nipBps']);

  // Tanpa satu pun identitas pegawai, sesi dianggap kosong/belum login.
  if (!kipappPegawaiId && !nip && !nipBps) {
    return null;
  }

  return {
    kipappPegawaiId,
    nip,
    nipBps,
    nama: pickString(record, ['nama', 'nama_lengkap', 'namaLengkap', 'name']),
    jabatan: pickString(record, ['jabatan', 'nama_jabatan', 'namaJabatan']),
    unitKerja: pickString(record, ['satker', 'unitkerja', 'unit_kerja', 'unitKerja', 'nama_satker']),
  };
}

/** Buat adapter HTTP KIPAPP untuk dijalankan di service worker ekstensi. */
export function createKipappAdapter(options: KipappAdapterOptions = {}): KipappAdapter {
  const baseUrl = (options.baseUrl ?? DEFAULT_KIPAPP_BASE_URL).replace(/\/+$/, '');
  const profilePath = options.profilePath ?? DEFAULT_KIPAPP_PROFILE_PATH;
  const fetchFn = options.fetchFn ?? globalThis.fetch;

  return {
    async getActiveProfile(): Promise<KipappBridgeResponse<KipappActiveProfile>> {
      const endpoint = `${baseUrl}${profilePath.startsWith('/') ? profilePath : `/${profilePath}`}`;

      let response: Response;
      try {
        response = await fetchFn(endpoint, {
          method: 'GET',
          credentials: 'include',
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
        });
      } catch (err) {
        return {
          ok: false,
          error: {
            code: 'NETWORK_ERROR',
            message:
              err instanceof Error && err.message
                ? `Gagal terhubung ke server KIPAPP: ${err.message}`
                : 'Gagal terhubung ke server KIPAPP.',
          },
        };
      }

      if (response.status === 401 || response.status === 403 || isRedirectedToSso(response)) {
        return {
          ok: false,
          error: {
            code: 'UNAUTHENTICATED_KIPAPP',
            message: 'Sesi KIPAPP belum login atau sudah kedaluwarsa.',
          },
        };
      }

      if (response.status >= 500) {
        return {
          ok: false,
          error: {
            code: 'NETWORK_ERROR',
            message: `Server KIPAPP mengalami gangguan (HTTP ${response.status}).`,
          },
        };
      }

      if (!response.ok) {
        return {
          ok: false,
          error: {
            code: 'NETWORK_ERROR',
            message: `Permintaan profil KIPAPP gagal (HTTP ${response.status}).`,
          },
        };
      }

      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('text/html')) {
        return {
          ok: false,
          error: {
            code: 'UNAUTHENTICATED_KIPAPP',
            message: 'Sesi KIPAPP mengarah ke halaman login. Silakan login KIPAPP terlebih dahulu.',
          },
        };
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        return {
          ok: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Respons profil dari KIPAPP tidak berformat JSON yang valid.',
          },
        };
      }

      const profileRecord = extractProfileRecord(payload);
      const profile = profileRecord ? mapActiveProfile(profileRecord) : null;
      if (!profile) {
        return {
          ok: false,
          error: {
            code: 'UNAUTHENTICATED_KIPAPP',
            message: 'Sesi KIPAPP tidak memuat profil pegawai aktif.',
          },
        };
      }

      return {
        ok: true,
        data: profile,
      };
    },
  };
}
