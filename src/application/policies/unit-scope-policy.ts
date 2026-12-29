/**
 * Modul: Policy: unit-scope-policy.ts
 * Tanggung jawab: Menghitung lingkup unit yang boleh diakses-tulis/baca oleh aktor.
 *
 * Aturan:
 * - Pegawai biasa / KEPALA Kab/Kota: write & read = [unit sendiri]
 * - KEPALA / Kepala Prov (jenisSatker = PROVINSI atau memiliki turunan):
 *   write = [unit sendiri], read = [unit sendiri, ...semua turunan langsung]
 *
 * - Super Admin: write & read = semua satker aktif
 *
 * Digunakan di route IKU untuk memfilter akses lintas satker.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { isSuperAdmin } from '@/application/policies/role-policy';

export interface UnitScope {
  /** Unit yang boleh di-CRUD (write). */
  writeUnitIds: string[];
  /** Unit yang boleh dibaca termasuk turunan untuk oversight. */
  readUnitIds: string[];
  /** True jika aktor adalah satker provinsi (memiliki turunan). */
  isProvinsi: boolean;
}

/**
 * Menghitung lingkup unit aktor berdasarkan struktur hierarki UnitKerja.
 *
 * @param prisma - instance PrismaClient
 * @param pegawaiUnitKerjaId - unitKerjaId pegawai yang sedang login
 * @returns UnitScope dengan writeUnitIds, readUnitIds, dan isProvinsi
 */
export async function unitScopeOf(
  prisma: PrismaClient,
  pegawaiUnitKerjaId: string | undefined | null,
): Promise<UnitScope> {
  // Jika pegawai tidak memiliki unit kerja, tidak ada akses
  if (!pegawaiUnitKerjaId) {
    return { writeUnitIds: [], readUnitIds: [], isProvinsi: false };
  }

  // Ambil data unit kerja aktor beserta unit turunan langsung
  const unitKerja = await prisma.unitKerja.findUnique({
    where: { id: pegawaiUnitKerjaId },
    include: {
      turunan: {
        where: { deletedAt: null },
        select: { id: true },
      },
    },
  });

  if (!unitKerja) {
    return { writeUnitIds: [], readUnitIds: [], isProvinsi: false };
  }

  const writeUnitIds = [pegawaiUnitKerjaId];
  const isProvinsi =
    unitKerja.jenisSatker === 'PROVINSI' ||
    (unitKerja.turunan && unitKerja.turunan.length > 0);

  if (isProvinsi) {
    // KEPALA Prov dapat membaca semua satker turunan untuk oversight
    const turunanIds = unitKerja.turunan.map((t: { id: string }) => t.id);
    const readUnitIds = [pegawaiUnitKerjaId, ...turunanIds];
    return { writeUnitIds, readUnitIds, isProvinsi: true };
  }

  // Kab/Kota: write = read = unit sendiri
  return { writeUnitIds, readUnitIds: writeUnitIds, isProvinsi: false };
}

/** Shape minimal session yang dibutuhkan oleh helper ini. */
type SessionWithUnitKerja = {
  user?: {
    pegawai?: {
      unitKerja?: { id?: string | null } | null;
    } | null;
  } | null;
} | null | undefined;

/**
 * Helper: ambil unitKerjaId dari session user.
 * Kompatibel dengan shape session yang ada (src/types/next-auth.d.ts).
 */
export function getUnitKerjaIdFromSession(session: SessionWithUnitKerja): string | undefined {
  return session?.user?.pegawai?.unitKerja?.id ?? undefined;
}

/** Lingkup unit untuk aktor session: Super Admin membaca dan menulis semua satker aktif. */
export async function unitScopeForSession(
  prisma: PrismaClient,
  session: SessionWithUnitKerja & Parameters<typeof isSuperAdmin>[0],
): Promise<UnitScope> {
  if (!isSuperAdmin(session)) return unitScopeOf(prisma, getUnitKerjaIdFromSession(session));
  const units = await prisma.unitKerja.findMany({ where: { deletedAt: null }, select: { id: true } });
  const unitIds = units.map((unit) => unit.id);
  return { writeUnitIds: unitIds, readUnitIds: unitIds, isProvinsi: true };
}
