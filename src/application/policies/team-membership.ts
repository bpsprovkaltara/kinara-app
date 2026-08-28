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

/**
 * Menelusuri tim induk dari RK Anggota.
 * Rantai relasi (rkAnggota → proyek → rkKetua → tim) wajib aktif penuh:
 * node yang di-soft-delete membuat query tidak match, sehingga mengembalikan null.
 */
export async function getTimIdFromRKAnggota(
  prisma: PrismaClient,
  rkAnggotaId: string,
): Promise<string | null> {
  const rkAnggota = await prisma.rKAnggota.findFirst({
    where: {
      id: rkAnggotaId,
      deletedAt: null,
      proyek: { deletedAt: null, rkKetua: { deletedAt: null, tim: { deletedAt: null } } },
    },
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

/**
 * Menelusuri tim induk dari Aktivitas.
 * Rantai relasi (aktivitas → rkAnggota → proyek → rkKetua → tim) wajib aktif
 * penuh; node yang di-soft-delete membuat query tidak match, sehingga null.
 */
export async function getTimIdFromAktivitas(
  prisma: PrismaClient,
  aktivitasId: string,
): Promise<string | null> {
  const aktivitas = await prisma.aktivitas.findFirst({
    where: {
      id: aktivitasId,
      deletedAt: null,
      rkAnggota: {
        deletedAt: null,
        proyek: { deletedAt: null, rkKetua: { deletedAt: null, tim: { deletedAt: null } } },
      },
    },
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

/**
 * Mengembalikan true bila `ketuaPegawaiId` adalah ketua dari tim yang
 * beranggotakan `targetPegawaiId` (aktif di kedua sisi).
 * Dipakai route laporan-bulanan scope=PEGAWAI untuk memverifikasi bahwa
 * ketua boleh generate laporan bagi anggotanya.
 */
export async function isKetuaOfPegawai(
  prisma: PrismaClient,
  ketuaPegawaiId: string,
  targetPegawaiId: string,
): Promise<boolean> {
  const membership = await prisma.anggotaTim.findFirst({
    where: {
      pegawaiId: ketuaPegawaiId,
      isKetua: true,
      deletedAt: null,
      tim: {
        anggota: { some: { pegawaiId: targetPegawaiId, deletedAt: null } },
      },
    },
  });

  return membership !== null;
}
