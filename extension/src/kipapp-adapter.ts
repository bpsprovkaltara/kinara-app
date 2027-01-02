/**
 * Modul: Adapter HTTP KIPAPP terisolasi di sisi ekstensi.
 * Tanggung jawab: Mengurung seluruh endpoint internal KIPAPP, penggunaan sesi KIPAPP
 * (header `X-Auth`), dan pemetaan field JSON KIPAPP di satu tempat.
 * Adapter tidak pernah menyentuh kredensial atau API Kinara.
 */

import {
  DEFAULT_KIPAPP_BASE_URL,
  KIPAPP_IMPORT_SCOPES,
  isSkpTerbuka,
  normalizeNama,
  type FetchImportScopeParams,
  type FetchImportScopeResponseData,
  type FetchOwnSkpParams,
  type FetchOwnSkpResponseData,
  type KipappActiveProfile,
  type KipappBridgeResponse,
  type KipappImportScope,
  type KipappOwnRk,
  type KipappOwnSkp,
  type CreateIkiPayload,
  type CreateRkTambahanPayload,
  type DeletePelaksanaanPayload,
  type KipappPelaksanaan,
  type KipappSkpRef,
  type ListPelaksanaanResponseData,
  type SavePelaksanaanPayload,
  type SavePelaksanaanResponseData,
} from '../../src/shared/kipapp-bridge/protocol';
import { readNipFromAuthHeader, type KipappSession } from './kipapp-session';

/**
 * Satu-satunya permintaan tulis yang boleh keluar dari ekstensi (kontrak tulis spec #223).
 * Mengirim SKP untuk dinilai, penetapan, penilaian, dan penyalinan RK sengaja tidak ada di sini.
 */
type KipappWrite =
  | 'POST /api/v1/kegiatan'
  | 'PUT /api/v1/kegiatan'
  | 'DELETE /api/v1/kegiatan'
  | 'POST /api/v1/skp/rk'
  | 'POST /api/v1/skp/iki';

const KIPAPP_WRITE_ALLOWLIST: ReadonlySet<string> = new Set<KipappWrite>([
  'POST /api/v1/kegiatan',
  'PUT /api/v1/kegiatan',
  'DELETE /api/v1/kegiatan',
  'POST /api/v1/skp/rk',
  'POST /api/v1/skp/iki',
]);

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
  fetchOwnSkp(params: FetchOwnSkpParams): Promise<KipappBridgeResponse<FetchOwnSkpResponseData>>;
  listPelaksanaan(ref: KipappSkpRef): Promise<KipappBridgeResponse<ListPelaksanaanResponseData>>;
  savePelaksanaan(
    payload: SavePelaksanaanPayload,
  ): Promise<KipappBridgeResponse<SavePelaksanaanResponseData>>;
  deletePelaksanaan(payload: DeletePelaksanaanPayload): Promise<KipappBridgeResponse<null>>;
  createRkTambahan(payload: CreateRkTambahanPayload): Promise<KipappBridgeResponse<null>>;
  createIki(payload: CreateIkiPayload): Promise<KipappBridgeResponse<null>>;
}

export interface KipappAdapterOptions {
  baseUrl?: string;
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

interface OwnTeam {
  wilayahid: string;
  unitkerjaid: string;
  timkerjaid: string;
}

/** Semua tim tempat pegawai terdaftar, di semua unit kerjanya (termasuk Plt.). */
function pickOwnTeams(payload: unknown): OwnTeam[] {
  const rows = (value: unknown) =>
    (Array.isArray(value) ? value : []).map(asRecord).filter((row) => row !== null);
  return rows(asRecord(payload)?.wilayah).flatMap((wilayah) =>
    rows(wilayah.unitkerja).flatMap((unit) =>
      rows(unit.timkerja).flatMap((tim) => {
        const wilayahid = pickString(wilayah, ['id']);
        const unitkerjaid = pickString(unit, ['id']);
        const timkerjaid = pickString(tim, ['id']);
        return wilayahid && unitkerjaid && timkerjaid ? [{ wilayahid, unitkerjaid, timkerjaid }] : [];
      }),
    ),
  );
}

/** NIP baris KIPAPP: `nipbaru` 18 digit dan `niplama` 9 digit. */
function rowOwner(row: Record<string, unknown>) {
  return {
    nip: pickString(row, ['nipbaru'])?.replace(/\s+/g, '') ?? null,
    nipBps: pickString(row, ['niplama']),
  };
}

function isOwnedBy(row: Record<string, unknown>, nip: string): boolean {
  const owner = rowOwner(row);
  return owner.nip === nip || owner.nipBps === nip;
}

const UNKNOWN_SKP_MESSAGE = 'Format SKP dari KIPAPP tidak dikenali. Kinara belum menyimpan apa pun.';

const JENIS_RK: Record<string, KipappOwnRk['jenis']> = { '1': 'UTAMA', '2': 'TAMBAHAN' };

/** Susun satu SKP dari baris KIPAPP; `null` bila ada baris tanpa ID atau dengan jenis yang tidak dikenal. */
function toOwnSkp(
  skp: Record<string, unknown>,
  rkRows: Record<string, unknown>[],
  ikiRows: Record<string, unknown>[],
  kegiatanRows: Record<string, unknown>[],
): KipappOwnSkp | null {
  const skpId = pickString(skp, ['id']);
  const status = pickString(skp, ['statusskp']);
  if (!skpId || !status) return null;

  const rk: KipappOwnRk[] = [];
  for (const row of rkRows) {
    const rkId = pickString(row, ['rkid']);
    const jenis = JENIS_RK[pickString(row, ['jeniskinerja']) ?? ''];
    const nama = pickString(row, ['rencanakinerja']);
    if (!rkId || !jenis || !nama) return null;
    rk.push({
      rkId,
      jenis,
      nama,
      rkAtasan: pickString(row, ['rencanakinerjaatasan']),
      kipappTimId: pickString(row, ['timkerjaid']),
      namaTim: pickString(row, ['namatim']),
      jumlahCapaian: Number.isInteger(row.jmlcapaian) ? (row.jmlcapaian as number) : null,
      jumlahBuktiDukung: kegiatanRows.filter(
        (item) => pickString(item, ['rkid']) === rkId && pickString(item, ['datadukung']),
      ).length,
      ...rowOwner(row),
      iki: [],
    });
  }

  const byId = new Map(rk.map((item) => [item.rkId, item]));
  for (const row of ikiRows) {
    const ikiId = pickString(row, ['ikiid']);
    const rkId = pickString(row, ['rkid']);
    const teks = pickString(row, ['iki']);
    if (!ikiId || !rkId || !teks) return null;
    byId.get(rkId)?.iki.push({ ikiId, teks });
  }

  const pelaksanaanDikirim = kegiatanRows.flatMap((row) =>
    pickString(row, ['tanggalkirim']) ? (pickString(row, ['kegiatanperhariid']) ?? []) : [],
  );
  return { skpId, triwulan: Number(skp.namaperiodepenilaian), status, pelaksanaanDikirim, ...rowOwner(skp), rk };
}

/** Sama dengan `qs.stringify` yang dipakai halaman KIPAPP: spasi menjadi `%20`, bukan `+`. */
function encodeForm(fields: Record<string, string>): string {
  return new URLSearchParams(fields).toString().replace(/\+/g, '%20');
}

function sameText(value: unknown, expected: string): boolean {
  const text = normalizeString(value);
  return text !== null && normalizeNama(text) === normalizeNama(expected);
}

/** KIPAPP tidak memberi ID baris baru, jadi keberhasilan dipastikan dengan membaca ulang daftarnya. */
async function confirmCreated(
  written: KipappBridgeResponse<null>,
  exists: () => Promise<KipappBridgeResponse<boolean>>,
  label: string,
): Promise<KipappBridgeResponse<null>> {
  if (!written.ok && written.error.code !== 'UNKNOWN_OUTCOME') return written;
  const after = await exists();
  return after.ok && after.data
    ? { ok: true, data: null }
    : fail('UNKNOWN_OUTCOME', `${label} belum pasti tersimpan di KIPAPP. Sinkronkan SKP dulu sebelum mencoba lagi.`);
}

function isQuarterlySkp(row: Record<string, unknown>): boolean {
  return Number(row.jenisperiodepenilaian) === 2 && [1, 2, 3, 4].includes(Number(row.namaperiodepenilaian));
}

/** Buat adapter HTTP KIPAPP untuk dijalankan di service worker ekstensi. */
export function createKipappAdapter(options: KipappAdapterOptions = {}): KipappAdapter {
  const baseUrl = (options.baseUrl ?? DEFAULT_KIPAPP_BASE_URL).replace(/\/+$/, '');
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

  async function resolvePeriodeId(tahun: number): Promise<KipappBridgeResponse<string>> {
    const tahunResult = await fetchList('/api/v1/tahun', { jenis: '2' }, 'daftar tahun');
    if (!tahunResult.ok) return tahunResult;
    const row = tahunResult.data.find((item) => Number(item.tahunawal) === tahun);
    const periodeid = row ? pickString(row, ['id']) : null;
    return periodeid
      ? { ok: true, data: periodeid }
      : fail('INVALID_REQUEST', `Tahun ${tahun} tidak tersedia di KIPAPP.`);
  }

  const fetchLokasi = (periodeid: string, nip: string) =>
    fetchKipappJson(
      `${normalizeEndpoint('/api/v1/pegawai/lokasi')}?${new URLSearchParams({ periodeid, niplama: nip, isjpt: '0', istimkerja: '1' })}`,
      'lokasi pegawai',
    );

  /**
   * KIPAPP meminta SKP dengan `pegawaiid`, sedangkan token hanya memuat NIP dan `/skp` menolak NIP.
   * Matriks tim memuat keduanya, jadi ID diambil dari baris dengan NIP yang sama persis.
   */
  async function resolveOwnPegawaiId(
    periodeid: string,
    nip: string,
    tahun: number,
  ): Promise<KipappBridgeResponse<string>> {
    const lokasiResult = await fetchLokasi(periodeid, nip);
    if (!lokasiResult.ok) return lokasiResult;

    for (const { wilayahid, unitkerjaid, timkerjaid } of pickOwnTeams(lokasiResult.data)) {
      const org = { periodeid, wilayahid, unitkerjaid };
      const teamsResult = await fetchList('/api/v1/timkerja/light', org, 'daftar tim');
      if (!teamsResult.ok) return teamsResult;
      const team = teamsResult.data.find((row) => pickString(row, ['id']) === timkerjaid);
      const leveltim = team ? pickString(team, ['leveltim']) : null;

      const matriksResult = await fetchList(
        KIPAPP_IMPORT_PATHS.tim_matriks,
        { ...org, timkerjaid, ...(leveltim ? { leveltim } : {}) },
        'anggota tim',
      );
      if (!matriksResult.ok) return matriksResult;
      const own = matriksResult.data
        .flatMap((entry) => (Array.isArray(entry.anggota) ? entry.anggota : []))
        .map(asRecord)
        .find((row) => row !== null && isOwnedBy(row, nip));
      const pegawaiid = own ? pickString(own, ['pegawaiid']) : null;
      if (pegawaiid) return { ok: true, data: pegawaiid };
    }

    return fail(
      'INVALID_REQUEST',
      `KIPAPP belum mencatat Anda sebagai anggota tim pada tahun ${tahun}, jadi SKP Anda belum bisa dibaca.`,
    );
  }

  async function resolveOrgContext(
    tahun: number,
    periodeOverride: string | null,
  ): Promise<KipappBridgeResponse<OrgContext>> {
    const nip = readNipFromAuthHeader((await session?.getAuthHeader()) ?? null);
    if (!nip) return fail('UNAUTHENTICATED_KIPAPP', NO_SESSION_MESSAGE);

    let periodeid = periodeOverride;
    if (!periodeid) {
      const periodeResult = await resolvePeriodeId(tahun);
      if (!periodeResult.ok) return periodeResult;
      periodeid = periodeResult.data;
    }

    const lokasiResult = await fetchLokasi(periodeid, nip);
    if (!lokasiResult.ok) return lokasiResult;
    const context = pickOrgContext(lokasiResult.data, periodeid);
    return context
      ? { ok: true, data: context }
      : fail('INVALID_REQUEST', `KIPAPP tidak menunjukkan tepat satu unit kerja definitif Anda untuk tahun ${tahun}.`);
  }

  /**
   * Kirim satu permintaan tulis. Hasilnya tiga macam: berhasil, gagal bersih (KIPAPP pasti belum
   * menyimpan), atau `UNKNOWN_OUTCOME` (mungkin sudah tersimpan) yang tidak boleh diulang begitu saja.
   */
  async function writeKipapp(
    write: KipappWrite,
    body: { json: Record<string, unknown> } | { form: string },
    contextLabel: string,
  ): Promise<KipappBridgeResponse<null>> {
    if (!KIPAPP_WRITE_ALLOWLIST.has(write)) {
      return fail('INVALID_REQUEST', `Permintaan ${write} tidak diizinkan.`);
    }
    const authHeader = (await session?.getAuthHeader()) ?? null;
    if (!authHeader) return fail('UNAUTHENTICATED_KIPAPP', NO_SESSION_MESSAGE);
    const uncertain = () =>
      fail('UNKNOWN_OUTCOME', `${contextLabel} belum pasti tersimpan di KIPAPP. Periksa dulu sebelum mengulang.`);

    const [method, path] = write.split(' ');
    let response: Response;
    try {
      response = await fetchFn(normalizeEndpoint(path), {
        method,
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          'X-Auth': authHeader,
          'Content-Type': 'json' in body ? 'application/json' : 'application/x-www-form-urlencoded',
        },
        body: 'json' in body ? JSON.stringify(body.json) : body.form,
      });
    } catch {
      return uncertain();
    }

    if (response.status >= 500) return uncertain();
    const httpError = mapHttpError<null>(response, contextLabel);
    if (httpError) {
      if (!httpError.ok && httpError.error.code === 'UNAUTHENTICATED_KIPAPP') await session?.clear();
      return httpError;
    }

    let payload: Record<string, unknown> | null;
    try {
      payload = asRecord(await response.json());
    } catch {
      return uncertain();
    }
    if (payload?.status === true) return { ok: true, data: null };
    const reason = payload ? pickString(payload, ['message'])?.slice(0, 200) : null;
    return fail('INVALID_REQUEST', `${contextLabel} ditolak KIPAPP${reason ? `: ${reason}` : '.'}`);
  }

  // ID pegawai tidak berubah selama sesi; tanpa ingatan ini kirim massal mengulang pencariannya tiap baris.
  const ownIds = new Map<string, { periodeid: string; pegawaiid: string }>();

  /** SKP yang dituju, sesudah dipastikan milik akun yang login. */
  async function findOwnSkp({ tahun, skpId }: KipappSkpRef): Promise<KipappBridgeResponse<{ status: string }>> {
    const nip = readNipFromAuthHeader((await session?.getAuthHeader()) ?? null);
    if (!nip) return fail('UNAUTHENTICATED_KIPAPP', NO_SESSION_MESSAGE);

    const key = `${nip}:${tahun}`;
    let ids = ownIds.get(key);
    if (!ids) {
      const periodeResult = await resolvePeriodeId(tahun);
      if (!periodeResult.ok) return periodeResult;
      const pegawaiResult = await resolveOwnPegawaiId(periodeResult.data, nip, tahun);
      if (!pegawaiResult.ok) return pegawaiResult;
      ids = { periodeid: periodeResult.data, pegawaiid: pegawaiResult.data };
      ownIds.set(key, ids);
    }

    const skpResult = await fetchList('/api/v1/skp', { ...ids }, 'daftar SKP');
    if (!skpResult.ok) return skpResult;
    const row = skpResult.data.find((item) => pickString(item, ['id']) === skpId);
    const status = row ? pickString(row, ['statusskp']) : null;
    if (!row || !status || !isOwnedBy(row, nip)) {
      return fail('NOT_FOUND', 'SKP itu tidak ditemukan pada akun KIPAPP Anda. Sinkronkan SKP lalu coba lagi.');
    }
    return { ok: true, data: { status } };
  }

  async function requireSkpTerbuka(ref: KipappSkpRef): Promise<KipappFailure | null> {
    const skp = await findOwnSkp(ref);
    if (!skp.ok) return skp;
    return isSkpTerbuka(skp.data.status)
      ? null
      : fail('LOCKED', `SKP ini berstatus "${skp.data.status}" di KIPAPP, jadi tidak bisa diubah dari Kinara.`);
  }

  const fetchKegiatan = async (
    skpId: string,
  ): Promise<KipappBridgeResponse<Array<KipappPelaksanaan & { raw: Record<string, unknown> }>>> => {
    const result = await fetchList('/api/v1/kegiatan', { skpid: skpId }, 'daftar Pelaksanaan');
    if (!result.ok) return result;
    const rows = result.data.map((raw) => ({
      raw,
      id: pickString(raw, ['kegiatanperhariid']) ?? '',
      rkId: pickString(raw, ['rkid']) ?? '',
      kegiatan: pickString(raw, ['kegiatan']) ?? '',
      tanggal: pickString(raw, ['tanggal'])?.slice(0, 10) ?? '',
      tanggalSelesai: pickString(raw, ['tanggalselesai'])?.slice(0, 10) ?? '',
      sudahDikirim: pickString(raw, ['tanggalkirim']) !== null,
    }));
    return rows.every((row) => row.id && row.rkId)
      ? { ok: true, data: rows }
      : fail('INTERNAL_ERROR', 'Format daftar Pelaksanaan dari KIPAPP tidak dikenali.');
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

    async fetchOwnSkp({ tahun }: FetchOwnSkpParams): Promise<KipappBridgeResponse<FetchOwnSkpResponseData>> {
      const nip = readNipFromAuthHeader((await session?.getAuthHeader()) ?? null);
      if (!nip) return fail('UNAUTHENTICATED_KIPAPP', NO_SESSION_MESSAGE);

      const periodeResult = await resolvePeriodeId(tahun);
      if (!periodeResult.ok) return periodeResult;
      const periodeid = periodeResult.data;
      const pegawaiResult = await resolveOwnPegawaiId(periodeid, nip, tahun);
      if (!pegawaiResult.ok) return pegawaiResult;

      const skpResult = await fetchList('/api/v1/skp', { periodeid, pegawaiid: pegawaiResult.data }, 'daftar SKP');
      if (!skpResult.ok) return skpResult;

      // Hanya SKP tahunan (periode penilaian `null`) yang boleh dilewati. Baris lain yang tidak dikenal
      // berarti format KIPAPP berubah; melewatinya akan membuat Kinara mengarsipkan SKP yang masih ada.
      const quarterlyRows = skpResult.data.filter((row) => row.jenisperiodepenilaian !== null);
      if (!quarterlyRows.every(isQuarterlySkp)) return fail('INTERNAL_ERROR', UNKNOWN_SKP_MESSAGE);

      const results = await Promise.all(
        quarterlyRows.map(async (row): Promise<KipappBridgeResponse<KipappOwnSkp>> => {
          const params = { skpid: pickString(row, ['id']) ?? '', direct: '1' };
          const rkResult = await fetchList('/api/v1/skp/rk', params, 'RK pada SKP');
          if (!rkResult.ok) return rkResult;
          const ikiResult = await fetchList('/api/v1/skp/iki', params, 'IKI pada SKP');
          if (!ikiResult.ok) return ikiResult;
          const kegiatanResult = await fetchList('/api/v1/kegiatan', { skpid: params.skpid }, 'daftar Pelaksanaan');
          if (!kegiatanResult.ok) return kegiatanResult;
          if (![row, ...rkResult.data].every((item) => isOwnedBy(item, nip))) {
            return fail('INTERNAL_ERROR', 'KIPAPP mengembalikan SKP yang bukan milik akun ini.');
          }
          const skp = toOwnSkp(row, rkResult.data, ikiResult.data, kegiatanResult.data);
          return skp
            ? { ok: true, data: skp }
            : fail('INTERNAL_ERROR', UNKNOWN_SKP_MESSAGE);
        }),
      );

      // SKP sebagian akan terbaca sebagai lengkap di Kinara dan mengarsipkan sisanya.
      const skp: KipappOwnSkp[] = [];
      for (const result of results) {
        if (!result.ok) return result;
        skp.push(result.data);
      }
      return { ok: true, data: { tahun, skp } };
    },

    async listPelaksanaan(ref) {
      const skp = await findOwnSkp(ref);
      if (!skp.ok) return skp;
      const rows = await fetchKegiatan(ref.skpId);
      if (!rows.ok) return rows;
      return {
        ok: true,
        data: {
          status: skp.data.status,
          bisaDiubah: isSkpTerbuka(skp.data.status),
          pelaksanaan: rows.data.map(({ raw: _raw, ...row }) => row),
        },
      };
    },

    async savePelaksanaan(payload) {
      const locked = await requireSkpTerbuka(payload);
      if (locked) return locked;
      const before = await fetchKegiatan(payload.skpId);
      if (!before.ok) return before;

      const existing = payload.externalId
        ? before.data.find((row) => row.id === payload.externalId)
        : undefined;
      if (payload.externalId && !existing) {
        return fail('NOT_FOUND', 'Pelaksanaan yang pernah dikirim sudah tidak ada di KIPAPP.');
      }
      if (existing?.sudahDikirim) {
        return fail('LOCKED', 'Pelaksanaan ini sudah dikirim untuk dinilai, jadi tidak bisa diubah dari Kinara.');
      }

      // PUT menimpa seluruh baris. Jam dan butir yang diisi pegawai di KIPAPP ikut dikirim lagi supaya tidak hilang.
      const kept = Object.fromEntries(
        ['jammulai', 'jamselesai', 'butirid', 'parentid']
          .map((key) => [key, existing?.raw[key]] as const)
          .filter(([, value]) => value !== null && value !== undefined),
      );
      const written = await writeKipapp(
        existing ? 'PUT /api/v1/kegiatan' : 'POST /api/v1/kegiatan',
        {
          json: {
            ...kept,
            ...(existing ? { id: existing.id } : {}),
            skpid: payload.skpId,
            rkid: payload.rkId,
            kegiatan: payload.kegiatan,
            tanggal: payload.tanggal,
            tanggalselesai: payload.tanggalSelesai,
            progres: payload.progres,
            capaian: payload.capaian,
            datadukung: payload.dataDukung ?? '',
            iscapaianskp: payload.masukCapaianSkp ? 1 : 0,
          },
        },
        existing ? 'Perubahan Pelaksanaan' : 'Pelaksanaan',
      );
      if (existing) {
        return written.ok
          ? { ok: true, data: { externalId: existing.id, operation: 'update' } }
          : written;
      }
      if (!written.ok && written.error.code !== 'UNKNOWN_OUTCOME') return written;

      // KIPAPP tidak memberi ID baris baru. ID hanya diterima bila tepat satu baris muncul dan isinya sama.
      const uncertain = fail(
        'UNKNOWN_OUTCOME',
        'Pelaksanaan belum pasti tersimpan di KIPAPP. Periksa dulu sebelum mengirim ulang.',
      );
      const after = await fetchKegiatan(payload.skpId);
      if (!after.ok) return uncertain;
      const known = new Set(before.data.map((row) => row.id));
      const added = after.data.filter((row) => !known.has(row.id));
      const [row] = added;
      const isSame =
        added.length === 1 &&
        row.rkId === payload.rkId &&
        row.tanggal === payload.tanggal &&
        row.tanggalSelesai === payload.tanggalSelesai &&
        normalizeNama(row.kegiatan) === normalizeNama(payload.kegiatan);
      return isSame ? { ok: true, data: { externalId: row.id, operation: 'create' } } : uncertain;
    },

    async deletePelaksanaan(payload) {
      const locked = await requireSkpTerbuka(payload);
      if (locked) return locked;

      const findRow = async () => {
        const rows = await fetchKegiatan(payload.skpId);
        return rows.ok
          ? { ok: true as const, data: rows.data.find((row) => row.id === payload.externalId) ?? null }
          : rows;
      };
      let current = await findRow();
      if (!current.ok) return current;
      if (!current.data) return { ok: true, data: null };
      if (current.data.sudahDikirim) {
        return fail('LOCKED', 'Pelaksanaan ini sudah dikirim untuk dinilai, jadi tidak bisa dihapus dari Kinara.');
      }

      // Halaman KIPAPP membungkus form RK dan IKI dengan tanda kutip, tetapi untuk DELETE belum tercatat.
      // Menghapus ID yang sama dua kali aman, jadi kedua bentuk dicoba dan hasilnya dibaca ulang.
      // Urutan ini berhasil di KIPAPP asli (2 Jan 2027); bentuk mana yang diterima tidak tercatat.
      const form = encodeForm({ id: payload.externalId });
      for (const body of [JSON.stringify(form), form]) {
        const written = await writeKipapp('DELETE /api/v1/kegiatan', { form: body }, 'Penghapusan Pelaksanaan');
        if (!written.ok && written.error.code === 'UNAUTHENTICATED_KIPAPP') return written;
        current = await findRow();
        if (!current.ok) return current;
        if (!current.data) return { ok: true, data: null };
      }
      return fail('INTERNAL_ERROR', 'KIPAPP belum menghapus Pelaksanaan itu. Hapus lewat KIPAPP, lalu coba lagi.');
    },

    async createRkTambahan({ nama, ...ref }) {
      const locked = await requireSkpTerbuka(ref);
      if (locked) return locked;
      const hasRk = async () => {
        const rows = await fetchList('/api/v1/skp/rk', { skpid: ref.skpId, direct: '1' }, 'RK pada SKP');
        return rows.ok
          ? { ok: true as const, data: rows.data.some((row) => sameText(row.rencanakinerja, nama)) }
          : rows;
      };
      const before = await hasRk();
      if (!before.ok) return before;
      if (before.data) return fail('INVALID_REQUEST', 'RK dengan nama itu sudah ada di SKP ini.');

      const written = await writeKipapp(
        'POST /api/v1/skp/rk',
        { form: JSON.stringify(encodeForm({ skpid: ref.skpId, jenis: '2', rencanakinerja: nama, isselesai: '0' })) },
        'RK Tambahan',
      );
      return confirmCreated(written, hasRk, 'RK Tambahan');
    },

    async createIki({ rkId, teks, ...ref }) {
      const locked = await requireSkpTerbuka(ref);
      if (locked) return locked;
      const nip = readNipFromAuthHeader((await session?.getAuthHeader()) ?? null);
      const params = { skpid: ref.skpId, direct: '1' };
      const rkRows = await fetchList('/api/v1/skp/rk', params, 'RK pada SKP');
      if (!rkRows.ok) return rkRows;
      if (!nip || !rkRows.data.some((row) => pickString(row, ['rkid']) === rkId && isOwnedBy(row, nip))) {
        return fail('NOT_FOUND', 'RK itu tidak ada di SKP Anda. Sinkronkan SKP lalu coba lagi.');
      }
      const hasIki = async () => {
        const rows = await fetchList('/api/v1/skp/iki', params, 'IKI pada SKP');
        return rows.ok
          ? {
              ok: true as const,
              data: rows.data.some((row) => pickString(row, ['rkid']) === rkId && sameText(row.iki, teks)),
            }
          : rows;
      };
      const before = await hasIki();
      if (!before.ok) return before;
      if (before.data) return fail('INVALID_REQUEST', 'IKI yang sama sudah ada pada RK ini.');

      const written = await writeKipapp(
        'POST /api/v1/skp/iki',
        { form: JSON.stringify(encodeForm({ rkid: rkId, iki: teks })) },
        'IKI',
      );
      return confirmCreated(written, hasIki, 'IKI');
    },
  };
}
