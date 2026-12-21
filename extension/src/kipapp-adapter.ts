/**
 * Modul: Adapter HTTP KIPAPP terisolasi di sisi ekstensi.
 * Tanggung jawab: Mengurung seluruh endpoint internal KIPAPP, penggunaan sesi SSO
 * peramban (`credentials: 'include'`), dan pemetaan field JSON KIPAPP di satu tempat.
 * Adapter tidak pernah menyentuh kredensial atau API Kinara.
 */

import {
  DEFAULT_KIPAPP_BASE_URL,
  KIPAPP_IMPORT_SCOPES,
  type FetchImportScopeParams,
  type FetchImportScopeResponseData,
  type KipappActiveProfile,
  type KipappBridgeResponse,
  type KipappImportScope,
  type PushPelaksanaanSegmentPayload,
  type PushPelaksanaanSegmentResponseData,
} from '../../src/shared/kipapp-bridge/protocol';

export const DEFAULT_KIPAPP_PROFILE_PATH = '/api/v1/user/profile';
export const DEFAULT_KIPAPP_PELAKSANAAN_PATH = '/api/v1/kegiatan-per-hari';

export const DEFAULT_KIPAPP_IMPORT_PATHS: Record<KipappImportScope, string> = {
  tim_matriks: '/api/v1/tim/matriks',
  proyek: '/api/v1/proyek',
  rk_proyek: '/api/v1/rk/proyek',
};

export interface KipappAdapter {
  getActiveProfile(): Promise<KipappBridgeResponse<KipappActiveProfile>>;
  fetchImportScope(
    params: FetchImportScopeParams,
  ): Promise<KipappBridgeResponse<FetchImportScopeResponseData>>;
  pushPelaksanaanSegment(
    payload: PushPelaksanaanSegmentPayload,
  ): Promise<KipappBridgeResponse<PushPelaksanaanSegmentResponseData>>;
}

export interface KipappAdapterOptions {
  baseUrl?: string;
  profilePath?: string;
  pelaksanaanPath?: string;
  importPaths?: Partial<Record<KipappImportScope, string>>;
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

const VALID_IMPORT_SCOPES = new Set<string>(KIPAPP_IMPORT_SCOPES);

function extractImportEntries(payload: unknown): unknown[] | null {
  if (Array.isArray(payload)) {
    return payload;
  }

  const root = asRecord(payload);
  if (!root) return null;

  if (
    root.authenticated === false ||
    root.logged_in === false ||
    root.loggedIn === false
  ) {
    return null;
  }

  for (const key of ['data', 'rows', 'items'] as const) {
    if (Array.isArray(root[key])) {
      return root[key] as unknown[];
    }
  }

  return null;
}

/** Buat adapter HTTP KIPAPP untuk dijalankan di service worker ekstensi. */
export function createKipappAdapter(options: KipappAdapterOptions = {}): KipappAdapter {
  const baseUrl = (options.baseUrl ?? DEFAULT_KIPAPP_BASE_URL).replace(/\/+$/, '');
  const profilePath = options.profilePath ?? DEFAULT_KIPAPP_PROFILE_PATH;
  const pelaksanaanPath = options.pelaksanaanPath ?? DEFAULT_KIPAPP_PELAKSANAAN_PATH;
  const importPaths: Record<KipappImportScope, string> = {
    ...DEFAULT_KIPAPP_IMPORT_PATHS,
    ...(options.importPaths ?? {}),
  };
  const fetchFn = options.fetchFn ?? globalThis.fetch;

  const normalizeEndpoint = (path: string) =>
    `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const mapHttpError = <T>(
    response: Response,
    contextLabel: string,
    clientErrorCode: 'INVALID_REQUEST' | 'NETWORK_ERROR' = 'INVALID_REQUEST',
  ): KipappBridgeResponse<T> | null => {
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
          code:
            response.status >= 400 && response.status < 500 ? clientErrorCode : 'NETWORK_ERROR',
          message: `${contextLabel} gagal (HTTP ${response.status}).`,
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

    return null;
  };

  async function fetchKipappJson(
    endpoint: string,
    contextLabel: string,
  ): Promise<KipappBridgeResponse<unknown>> {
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

    const httpError = mapHttpError<unknown>(response, `Permintaan ${contextLabel} KIPAPP`, 'NETWORK_ERROR');
    if (httpError) return httpError;

    try {
      const payload: unknown = await response.json();
      return { ok: true, data: payload };
    } catch {
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: `Respons ${contextLabel} dari KIPAPP tidak berformat JSON yang valid.`,
        },
      };
    }
  }

  const extractKegiatanId = (record: Record<string, unknown>): string | null =>
    pickString(record, [
      'kegiatanperhariid',
      'kegiatan_per_hari_id',
      'kegiatanPerHariId',
      'pelaksanaanid',
      'id',
    ]);

  const extractKegiatanList = (payload: unknown): Record<string, unknown>[] => {
    if (Array.isArray(payload)) {
      return payload.map(asRecord).filter((r): r is Record<string, unknown> => r !== null);
    }
    const root = asRecord(payload);
    if (!root) return [];
    const listCandidate = root.data ?? root.items ?? root.kegiatan ?? root.rows;
    if (Array.isArray(listCandidate)) {
      return listCandidate.map(asRecord).filter((r): r is Record<string, unknown> => r !== null);
    }
    const nested = asRecord(root.data);
    if (nested && Array.isArray(nested.data)) {
      return nested.data.map(asRecord).filter((r): r is Record<string, unknown> => r !== null);
    }
    return [];
  };

  const findCreatedExternalId = (
    rows: readonly Record<string, unknown>[],
    payload: PushPelaksanaanSegmentPayload,
  ): string | null => {
    const targetTitle = payload.title.trim().toLowerCase();
    const exactMatch = rows.find((row) => {
      const rowRk = pickString(row, ['rkproyekid', 'rk_proyek_id', 'rkProyekId']);
      const rowStart = pickString(row, ['tanggalmulai', 'tanggal_mulai', 'startDate']);
      const rowEnd = pickString(row, ['tanggalselesai', 'tanggal_selesai', 'endDate']);
      const rowTitle = pickString(row, ['uraian', 'nama', 'title'])?.toLowerCase() ?? '';
      return (
        (!rowRk || rowRk === payload.kipappRkId) &&
        (!rowStart || rowStart.slice(0, 10) === payload.segmentStart) &&
        (!rowEnd || rowEnd.slice(0, 10) === payload.segmentEnd) &&
        rowTitle === targetTitle
      );
    });
    if (exactMatch) {
      return extractKegiatanId(exactMatch);
    }
    for (let i = rows.length - 1; i >= 0; i--) {
      const id = extractKegiatanId(rows[i]);
      if (id) return id;
    }
    return null;
  };

  return {
    async getActiveProfile(): Promise<KipappBridgeResponse<KipappActiveProfile>> {
      const endpoint = normalizeEndpoint(profilePath);
      const jsonResult = await fetchKipappJson(endpoint, 'profil');
      if (!jsonResult.ok) return jsonResult;

      const profileRecord = extractProfileRecord(jsonResult.data);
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

    async fetchImportScope(
      params: FetchImportScopeParams,
    ): Promise<KipappBridgeResponse<FetchImportScopeResponseData>> {
      if (
        !VALID_IMPORT_SCOPES.has(params.scope) ||
        !Number.isInteger(params.tahun) ||
        params.tahun < 2000
      ) {
        return {
          ok: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'Parameter scope atau tahun impor KIPAPP tidak valid.',
          },
        };
      }

      const rawPath = importPaths[params.scope];
      const url = new URL(normalizeEndpoint(rawPath));
      url.searchParams.set('tahun', String(params.tahun));
      if (params.timkerjaid && params.timkerjaid.trim().length > 0) {
        url.searchParams.set('timkerjaid', params.timkerjaid.trim());
      }
      if (params.periodeid !== undefined && String(params.periodeid).trim().length > 0) {
        url.searchParams.set('periodeid', String(params.periodeid).trim());
      }

      const jsonResult = await fetchKipappJson(url.toString(), `impor ${params.scope}`);
      if (!jsonResult.ok) return jsonResult;

      const entries = extractImportEntries(jsonResult.data);
      if (!entries) {
        return {
          ok: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: `Format data impor ${params.scope} dari KIPAPP tidak berupa daftar entri yang valid.`,
          },
        };
      }

      const timSuffix =
        params.timkerjaid && params.timkerjaid.trim().length > 0
          ? `:${params.timkerjaid.trim()}`
          : '';

      return {
        ok: true,
        data: {
          scope: params.scope,
          tahun: params.tahun,
          payload: entries,
          externalKey: `kipapp:${params.scope}:${params.tahun}${timSuffix}`,
        },
      };
    },

    async pushPelaksanaanSegment(
      payload: PushPelaksanaanSegmentPayload,
    ): Promise<KipappBridgeResponse<PushPelaksanaanSegmentResponseData>> {
      const baseEndpoint = normalizeEndpoint(pelaksanaanPath);
      const isUpdate = Boolean(payload.externalId && payload.externalId.trim().length > 0);
      const externalId = isUpdate ? payload.externalId!.trim() : null;

      const bodyPayload: Record<string, unknown> = {
        rkproyekid: payload.kipappRkId,
        uraian: payload.title,
        keterangan: payload.description ?? '',
        tanggalmulai: payload.segmentStart,
        tanggalselesai: payload.segmentEnd,
        buktidukung: payload.buktiDukungUrl ?? '',
        ...(externalId ? { kegiatanperhariid: externalId } : {}),
      };

      const targetUrl = isUpdate
        ? `${baseEndpoint}/${encodeURIComponent(externalId!)}`
        : baseEndpoint;

      let writeResponse: Response;
      try {
        writeResponse = await fetchFn(targetUrl, {
          method: isUpdate ? 'PUT' : 'POST',
          credentials: 'include',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify(bodyPayload),
        });
      } catch (err) {
        return {
          ok: false,
          error: {
            code: 'NETWORK_ERROR',
            message:
              err instanceof Error && err.message
                ? `Gagal mengirim pelaksanaan ke KIPAPP: ${err.message}`
                : 'Gagal mengirim pelaksanaan ke KIPAPP.',
          },
        };
      }

      const writeErr = mapHttpError<PushPelaksanaanSegmentResponseData>(
        writeResponse,
        isUpdate ? 'Pembaruan pelaksanaan KIPAPP' : 'Pengiriman pelaksanaan KIPAPP',
      );
      if (writeErr) return writeErr;

      if (isUpdate && externalId) {
        return {
          ok: true,
          data: {
            externalId,
            operation: 'update',
          },
        };
      }

      // Cek apakah respons POST langsung mengembalikan kegiatanperhariid.
      let postJson: unknown = null;
      try {
        postJson = await writeResponse.json();
      } catch {
        postJson = null;
      }

      const postRoot = asRecord(postJson);
      const postData = asRecord(postRoot?.data) ?? postRoot;
      const directId = postData ? extractKegiatanId(postData) : null;
      if (directId) {
        return {
          ok: true,
          data: {
            externalId: directId,
            operation: 'create',
          },
        };
      }

      // KIPAPP POST umumnya tidak mengembalikan ID baris baru; lakukan re-GET daftar kegiatan.
      const query = new URLSearchParams({
        rkproyekid: payload.kipappRkId,
        tanggalmulai: payload.segmentStart,
        tanggalselesai: payload.segmentEnd,
      });

      let listResponse: Response;
      try {
        listResponse = await fetchFn(`${baseEndpoint}?${query.toString()}`, {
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
                ? `Gagal membaca ulang daftar pelaksanaan KIPAPP: ${err.message}`
                : 'Gagal membaca ulang daftar pelaksanaan KIPAPP.',
          },
        };
      }

      const listErr = mapHttpError<PushPelaksanaanSegmentResponseData>(
        listResponse,
        'Pembacaan ulang pelaksanaan KIPAPP',
      );
      if (listErr) return listErr;

      let listJson: unknown;
      try {
        listJson = await listResponse.json();
      } catch {
        return {
          ok: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Respons daftar pelaksanaan dari KIPAPP tidak berformat JSON yang valid.',
          },
        };
      }

      const rows = extractKegiatanList(listJson);
      const capturedId = findCreatedExternalId(rows, payload);
      if (!capturedId) {
        return {
          ok: false,
          error: {
            code: 'INTERNAL_ERROR',
            message:
              'Pelaksanaan terkirim namun ID kegiatan KIPAPP (kegiatanperhariid) tidak ditemukan saat pembacaan ulang.',
          },
        };
      }

      return {
        ok: true,
        data: {
          externalId: capturedId,
          operation: 'create',
        },
      };
    },
  };
}
