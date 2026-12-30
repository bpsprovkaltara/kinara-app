/**
 * Modul: Adapter HTTP KIPAPP terisolasi di sisi ekstensi.
 * Tanggung jawab: Mengurung seluruh endpoint internal KIPAPP, penggunaan sesi KIPAPP
 * (header `X-Auth`), dan pemetaan field JSON KIPAPP di satu tempat.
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
import { readNipFromAuthHeader, type KipappSession } from './kipapp-session';

export const DEFAULT_KIPAPP_PELAKSANAAN_PATH = '/api/v1/kegiatan-per-hari';

const KIPAPP_IMPORT_PATHS: Record<KipappImportScope, string> = {
  tim_matriks: '/api/v1/timkerja/matriks',
  proyek: '/api/v1/proyek',
  rk_proyek: '/api/v1/rk/proyek',
};

/** KIPAPP hanya melayani matriks dan RK per tim, jadi impor satker memanggilnya berkali-kali. */
const TEAM_FETCH_CONCURRENCY = 4;

const NO_SESSION_MESSAGE =
  'Sesi KIPAPP belum terbaca atau sudah kedaluwarsa. Login ke KIPAPP lalu muat ulang tab KIPAPP.';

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
  pelaksanaanPath?: string;
  fetchFn?: typeof fetch;
  session?: KipappSession;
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

const VALID_IMPORT_SCOPES = new Set<string>(KIPAPP_IMPORT_SCOPES);

type KipappFailure = Extract<KipappBridgeResponse<never>, { ok: false }>;

function fail(code: KipappFailure['error']['code'], message: string): KipappFailure {
  return { ok: false, error: { code, message } };
}

interface OrgContext {
  periodeid: string;
  wilayahid: string;
  kodewilayah: string | null;
  unitkerjaid: string;
}

/** Ambil satu unit kerja definitif pegawai; `null` bila tidak ada atau ambigu. */
function pickOrgContext(payload: unknown, periodeid: string): OrgContext | null {
  const wilayahRows = asRecord(payload)?.wilayah;
  if (!Array.isArray(wilayahRows)) return null;
  const candidates = wilayahRows.flatMap((rawWilayah) => {
    const wilayah = asRecord(rawWilayah);
    const wilayahid = wilayah && pickString(wilayah, ['id']);
    if (!wilayah || !wilayahid || !Array.isArray(wilayah.unitkerja)) return [];
    return wilayah.unitkerja.flatMap((rawUnit) => {
      const unit = asRecord(rawUnit);
      const unitkerjaid = unit && pickString(unit, ['id']);
      if (!unit || !unitkerjaid || Number(unit.isplt) === 1) return [];
      return [{ periodeid, wilayahid, kodewilayah: pickString(wilayah, ['kode']), unitkerjaid }];
    });
  });
  return candidates.length === 1 ? candidates[0] : null;
}

/** Buat adapter HTTP KIPAPP untuk dijalankan di service worker ekstensi. */
export function createKipappAdapter(options: KipappAdapterOptions = {}): KipappAdapter {
  const baseUrl = (options.baseUrl ?? DEFAULT_KIPAPP_BASE_URL).replace(/\/+$/, '');
  const pelaksanaanPath = options.pelaksanaanPath ?? DEFAULT_KIPAPP_PELAKSANAAN_PATH;
  const fetchFn = options.fetchFn ?? globalThis.fetch;
  const session = options.session;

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
    const authHeader = (await session?.getAuthHeader()) ?? null;
    if (!authHeader) return fail('UNAUTHENTICATED_KIPAPP', NO_SESSION_MESSAGE);

    let response: Response;
    try {
      response = await fetchFn(endpoint, {
        method: 'GET',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          'X-Auth': authHeader,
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
    if (httpError) {
      // Token yang ditolak harus dilupakan; kalau tidak, Kinara tetap menganggap akun sudah login dan pengguna buntu.
      if (!httpError.ok && httpError.error.code === 'UNAUTHENTICATED_KIPAPP') await session?.clear();
      return httpError;
    }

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

  async function fetchList(
    path: string,
    params: Record<string, string>,
    contextLabel: string,
  ): Promise<KipappBridgeResponse<Record<string, unknown>[]>> {
    const result = await fetchKipappJson(
      `${normalizeEndpoint(path)}?${new URLSearchParams(params)}`,
      contextLabel,
    );
    if (!result.ok) return result;
    const rows = Array.isArray(result.data) ? result.data.map(asRecord) : null;
    if (!rows || rows.includes(null)) {
      return fail('INTERNAL_ERROR', `Format data ${contextLabel} dari KIPAPP tidak berupa daftar yang valid.`);
    }
    return { ok: true, data: rows as Record<string, unknown>[] };
  }

  async function resolveOrgContext(
    tahun: number,
    periodeOverride: string | null,
  ): Promise<KipappBridgeResponse<OrgContext>> {
    const nip = readNipFromAuthHeader((await session?.getAuthHeader()) ?? null);
    if (!nip) return fail('UNAUTHENTICATED_KIPAPP', NO_SESSION_MESSAGE);

    let periodeid = periodeOverride;
    if (!periodeid) {
      const tahunResult = await fetchList('/api/v1/tahun', { jenis: '2' }, 'daftar tahun');
      if (!tahunResult.ok) return tahunResult;
      const row = tahunResult.data.find((item) => Number(item.tahunawal) === tahun);
      periodeid = row ? pickString(row, ['id']) : null;
      if (!periodeid) return fail('INVALID_REQUEST', `Tahun ${tahun} tidak tersedia di KIPAPP.`);
    }

    const query = new URLSearchParams({ periodeid, niplama: nip, isjpt: '0', istimkerja: '1' });
    const lokasiResult = await fetchKipappJson(
      `${normalizeEndpoint('/api/v1/pegawai/lokasi')}?${query}`,
      'lokasi pegawai',
    );
    if (!lokasiResult.ok) return lokasiResult;
    const context = pickOrgContext(lokasiResult.data, periodeid);
    return context
      ? { ok: true, data: context }
      : fail('INVALID_REQUEST', `KIPAPP tidak menunjukkan tepat satu unit kerja definitif Anda untuk tahun ${tahun}.`);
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
    return null;
  };

  return {
    async getActiveProfile(): Promise<KipappBridgeResponse<KipappActiveProfile>> {
      const nip = readNipFromAuthHeader((await session?.getAuthHeader()) ?? null);
      if (!nip) return fail('UNAUTHENTICATED_KIPAPP', NO_SESSION_MESSAGE);

      return {
        ok: true,
        data: {
          kipappPegawaiId: null,
          nip: nip.length === 18 ? nip : null,
          nipBps: nip.length === 9 ? nip : null,
          nama: null,
          jabatan: null,
          unitKerja: null,
        },
      };
    },

    async fetchImportScope(
      params: FetchImportScopeParams,
    ): Promise<KipappBridgeResponse<FetchImportScopeResponseData>> {
      const { scope, tahun } = params;
      if (!VALID_IMPORT_SCOPES.has(scope) || !Number.isInteger(tahun) || tahun < 2000) {
        return fail('INVALID_REQUEST', 'Parameter scope atau tahun impor KIPAPP tidak valid.');
      }

      const contextResult = await resolveOrgContext(tahun, normalizeString(params.periodeid));
      if (!contextResult.ok) return contextResult;
      const { periodeid, wilayahid, kodewilayah, unitkerjaid } = contextResult.data;
      const orgParams = { periodeid, wilayahid, unitkerjaid };

      const teamsResult = await fetchList('/api/v1/timkerja/light', orgParams, 'daftar tim');
      if (!teamsResult.ok) return teamsResult;
      const timkerjaid = normalizeString(params.timkerjaid);
      const teams = teamsResult.data
        .map((row) => ({ id: pickString(row, ['id']), leveltim: pickString(row, ['leveltim']) }))
        .filter((team) => team.id !== null && (!timkerjaid || team.id === timkerjaid));
      if (timkerjaid && teams.length === 0) {
        return fail('INVALID_REQUEST', `Tim KIPAPP ${timkerjaid} tidak ditemukan pada tahun ${tahun}.`);
      }

      const entries: Record<string, unknown>[] = [];
      for (let i = 0; i < teams.length; i += TEAM_FETCH_CONCURRENCY) {
        const results = await Promise.all(
          teams.slice(i, i + TEAM_FETCH_CONCURRENCY).map((team) =>
            fetchList(
              KIPAPP_IMPORT_PATHS[scope],
              { ...orgParams, timkerjaid: team.id!, ...(team.leveltim ? { leveltim: team.leveltim } : {}) },
              `impor ${scope}`,
            ),
          ),
        );
        // Impor sebagian akan terbaca sebagai lengkap di Kinara, jadi satu kegagalan menggagalkan scope.
        for (const result of results) {
          if (!result.ok) return result;
          entries.push(...result.data);
        }
      }

      // Respons matriks tidak membawa periode dan unit; tanpa ini server Kinara menebak periode 8.
      const payload =
        scope === 'tim_matriks'
          ? entries.map((entry) => ({ ...entry, periodeid, tahun, unitkerjaid, ...(kodewilayah ? { kodewilayah } : {}) }))
          : entries;

      return {
        ok: true,
        data: {
          scope,
          tahun,
          payload,
          externalKey: `kipapp:${scope}:${tahun}${timkerjaid ? `:${timkerjaid}` : ''}`,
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
