import type { PrismaClient } from "@/infrastructure/database/prisma/generated-client";

/**
 * Modul: Policy helper keanggotaan tim.
 * Tanggung jawab: Query kecil lintas resource yang dibutuhkan route untuk
 *   mengecek peran ketua tim dan menemukan tim induk sebuah resource.
 */

export async function isKetuaTim(
  prisma: PrismaClient,
  pegawaiId: string,
  timId: string,
): Promise<boolean> {
  const membership = await prisma.anggotaTim.findFirst({
    where: { timId, pegawaiId, isKetua: true, deletedAt: null },
  });

  return membership !== null;
}

/**
 * Mengembalikan daftar timId tempat pegawai menjadi anggota (aktif).
 * Dipakai route untuk memaksa scope keamanan dari server (cegah IDOR);
 * pemanggil tidak boleh meng-override daftar ini lewat query param.
 */
export async function getMemberTimIds(
  prisma: PrismaClient,
  pegawaiId: string,
): Promise<string[]> {
  const memberships = await prisma.anggotaTim.findMany({
    where: { pegawaiId, deletedAt: null },
    select: { timId: true },
  });

  return memberships.map((m) => m.timId);
}

export async function getTimIdFromRKAnggota(
  prisma: PrismaClient,
  rkAnggotaId: string,
): Promise<string | null> {
  const rkAnggota = await prisma.rKAnggota.findUnique({
    where: { id: rkAnggotaId },
    select: {
      proyek: {
        select: {
          rkKetua: { select: { timId: true } },
        },
      },
    },
  });

  return rkAnggota?.proyek?.rkKetua?.timId ?? null;
}

export async function getTimIdFromAktivitas(
  prisma: PrismaClient,
  aktivitasId: string,
): Promise<string | null> {
  const aktivitas = await prisma.aktivitas.findUnique({
    where: { id: aktivitasId },
    select: {
      rkAnggota: {
        select: {
          proyek: {
            select: {
              rkKetua: { select: { timId: true } },
            },
          },
        },
      },
    },
  });

  return aktivitas?.rkAnggota?.proyek?.rkKetua?.timId ?? null;
}

/**
 * Mengembalikan daftar timId tempat pegawai menjadi KETUA tim (aktif).
 * Dipakai route laporan-bulanan untuk menentukan cakupan akses ketua:
 * jika daftar kosong maka pegawai bukan ketua manapun, filter dibatasi ke dirinya sendiri.
 */
export async function getKetuaTimIds(
  prisma: PrismaClient,
  pegawaiId: string,
): Promise<string[]> {
  const rows = await prisma.anggotaTim.findMany({
    where: { pegawaiId, isKetua: true, deletedAt: null },
    select: { timId: true },
  });

  return rows.map((r) => r.timId);
}

/**
 * True bila pegawai menjadi ketua di tim mana pun yang masih aktif (tim.isActive & belum dihapus).
 * Dipakai route check-ketua untuk gating UI ketua.
 */
export async function isKetuaOfAnyActiveTim(
  prisma: PrismaClient,
  pegawaiId: string,
): Promise<boolean> {
  const membership = await prisma.anggotaTim.findFirst({
    where: { pegawaiId, isKetua: true, deletedAt: null, tim: { deletedAt: null, isActive: true } },
    select: { id: true },
  });
  return membership !== null;
}

export interface ActiveKetuaKipappTim {
  timId: string;
  kipappTimId: string;
}

/**
 * Mengembalikan daftar tim aktif bertaut KIPAPP (`kipappTimId != null`) tempat pegawai
 * menjadi Ketua Tim aktif (`isKetua = true`, `deletedAt = null`, `tanggalSelesai = null`).
 * Dipakai policy impor KIPAPP agar Ketua Tim hanya dapat mengimpor tim yang aktif diketuainya.
 */
export async function getActiveKetuaKipappTims(
  prisma: PrismaClient,
  pegawaiId: string,
): Promise<ActiveKetuaKipappTim[]> {
  const rows = await prisma.anggotaTim.findMany({
    where: {
      pegawaiId,
      isKetua: true,
      deletedAt: null,
      tanggalSelesai: null,
      tim: {
        deletedAt: null,
        isActive: true,
        kipappTimId: { not: null },
      },
    },
    select: {
      timId: true,
      tim: { select: { kipappTimId: true } },
    },
  });

  const result: ActiveKetuaKipappTim[] = [];
  for (const row of rows) {
    const kipappTimId = row.tim?.kipappTimId?.trim();
    if (kipappTimId) {
      result.push({ timId: row.timId, kipappTimId });
    }
  }
  return result;
}

/**
 * Mengembalikan true bila `ketuaPegawaiId` adalah ketua dari tim yang
 * beranggotakan `targetPegawaiId` (aktif di kedua sisi).
 * Dipakai route laporan-bulanan scope=PEGAWAI (ketua boleh generate laporan
 * bagi anggotanya) dan policy akses Aktivitas (ketua boleh membaca/mengubah
 * aktivitas belum tertaut milik anggotanya). Tim dan keanggotaan yang
 * di-soft-delete tidak dihitung.
 */
export async function isKetuaOfPegawai(
  prisma: PrismaClient,
  ketuaPegawaiId: string,
  targetPegawaiId: string,
): Promise<boolean> {
  const membership = await prisma.anggotaTim.findFirst({
    where: {
      pegawaiId: targetPegawaiId,
      deletedAt: null,
      // Tim yang di-soft-delete tidak boleh memberi hak ketua (M2: dipakai juga
      // oleh policy aktivitas belum tertaut).
      tim: {
        deletedAt: null,
        anggota: { some: { pegawaiId: ketuaPegawaiId, isKetua: true, deletedAt: null } },
      },
    },
    select: { id: true },
  });

  return membership !== null;
}
