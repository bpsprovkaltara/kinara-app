/**
 * Modul: Policy otorisasi & pembatasan cakupan tim untuk impor KIPAPP.
 * Tanggung jawab:
 * - Mengizinkan KEPALA dan UMUM mengakses impor penuh seluruh tim.
 * - Mengizinkan Ketua Tim aktif mengimpor hanya tim aktif bertaut KIPAPP yang diketuainya.
 * - Menyaring payload `tim_matriks`, `proyek`, dan `rk_proyek` secara ketat berdasarkan
 *   `timkerjaid` yang terotorisasi sebelum menyentuh pipeline DB agar nol mutasi lintas tim.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { getActiveKetuaKipappTims, type ActiveKetuaKipappTim } from '@/application/policies/team-membership';

type SessionForKipappImport = {
  user?: {
    id?: string | null;
    pegawai?: {
      id?: string | null;
      role?: string;
    } | null;
  } | null;
} | null | undefined;

export type KipappImportAccess =
  | { mode: 'full' }
  | {
      mode: 'scoped';
      authorizedKipappTimIds: ReadonlySet<string>;
      chairedTims: ReadonlyArray<ActiveKetuaKipappTim>;
    };

export interface FilteredKipappPayloadResult {
  allowedPayload: unknown[];
  filteredOutCount: number;
}

/** Normalisasi `timkerjaid` (string/number) menjadi string ter-trim; null bila tidak valid. */
export function normalizeKipappTimId(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

/** Ekstrak `timkerjaid` dari satu entri payload impor KIPAPP. */
function extractEntryTimKerjaId(entry: unknown): string | null {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    return null;
  }
  const record = entry as Record<string, unknown>;
  return normalizeKipappTimId(record.timkerjaid);
}

/**
 * Menentukan cakupan akses impor KIPAPP berdasarkan peran sesi dan `timId` opsional.
 * - `KEPALA` / `UMUM`: akses penuh (`mode: 'full'`).
 * - Ketua Tim aktif (memiliki minimal satu tim aktif dengan `kipappTimId`): `mode: 'scoped'`.
 *   Jika `requestedTimId` disertakan, wajib termasuk dalam daftar tim aktif yang diketuainya.
 * - Pegawai biasa / mantan Ketua Tim / tim nonaktif: melempar `AuthorizationError` (403).
 */
export async function resolveKipappImportAccess(
  prisma: PrismaClient,
  session: SessionForKipappImport,
  requestedTimId?: string,
): Promise<KipappImportAccess> {
  if (isKepalaOrUmum(session)) {
    return { mode: 'full' };
  }

  const pegawaiId = session?.user?.pegawai?.id;
  if (!pegawaiId) {
    throw new AuthorizationError('Forbidden');
  }

  const chairedTims = await getActiveKetuaKipappTims(prisma, pegawaiId);
  if (chairedTims.length === 0) {
    throw new AuthorizationError(
      'Hanya Kepala, Bagian Umum, atau Ketua Tim aktif yang dapat mengimpor data KIPAPP.',
    );
  }

  if (requestedTimId) {
    const matched = chairedTims.find((tim) => tim.timId === requestedTimId);
    if (!matched) {
      throw new AuthorizationError(
        'Anda tidak memiliki izin mengimpor data KIPAPP untuk tim tersebut.',
      );
    }
    return {
      mode: 'scoped',
      authorizedKipappTimIds: new Set([matched.kipappTimId]),
      chairedTims: [matched],
    };
  }

  return {
    mode: 'scoped',
    authorizedKipappTimIds: new Set(chairedTims.map((tim) => tim.kipappTimId)),
    chairedTims,
  };
}

/** Mempersempit akses scoped Ketua Tim ke satu `timId` yang diminta; lempar 403 bila tidak diketuai. */
export function narrowKipappImportAccessForTim(
  access: Extract<KipappImportAccess, { mode: 'scoped' }>,
  requestedTimId?: string,
): ReadonlySet<string> {
  if (!requestedTimId) {
    return access.authorizedKipappTimIds;
  }
  const matched = access.chairedTims.find((tim) => tim.timId === requestedTimId);
  if (!matched) {
    throw new AuthorizationError(
      'Anda tidak memiliki izin mengimpor data KIPAPP untuk tim tersebut.',
    );
  }
  return new Set([matched.kipappTimId]);
}

/**
 * Menyaring entri payload impor KIPAPP agar hanya entri dengan `timkerjaid` terotorisasi
 * yang diteruskan ke pipeline. Melempar `AuthorizationError` bila nol entri yang diizinkan.
 */
export function filterKipappPayloadByAuthorizedTeams(
  payload: unknown[],
  authorizedKipappTimIds: ReadonlySet<string>,
): FilteredKipappPayloadResult {
  const allowedPayload: unknown[] = [];

  for (const entry of payload) {
    const timkerjaid = extractEntryTimKerjaId(entry);
    if (timkerjaid !== null && authorizedKipappTimIds.has(timkerjaid)) {
      allowedPayload.push(entry);
    }
  }

  if (allowedPayload.length === 0) {
    throw new AuthorizationError(
      'Payload tidak memuat entri untuk tim yang Anda ketuai.',
    );
  }

  return {
    allowedPayload,
    filteredOutCount: payload.length - allowedPayload.length,
  };
}
