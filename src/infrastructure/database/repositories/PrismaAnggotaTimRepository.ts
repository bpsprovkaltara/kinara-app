/**
 * Prisma Implementation: AnggotaTimRepository
 *
 * Implements the IAnggotaTimRepository interface using Prisma.
 */

import { PrismaClient, type Prisma } from '@/infrastructure/database/prisma/generated-client';
import {
  IAnggotaTimRepository,
  CreateAnggotaTimDTO,
  UpdateAnggotaTimDTO,
  UpdateAnggotaTimStatusDTO,
  AnggotaTimFilters,
  AnggotaTimWithPegawaiView,
} from "@/core/repositories/IAnggotaTimRepository";
import { AnggotaTim } from "@/core/entities/AnggotaTim";
import {
  addTeamMembership,
  changeTeamMembershipRole,
  changeTeamMembershipStatus,
  removeTeamMembership,
} from "@/application/services/team-membership-writer";
import { recordTimMembershipChange } from "@/application/services/sync-api/tim-membership-change-writer";
import { lockTimRow } from "@/application/services/sync-api/tim-row-lock";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";

/**
 * Kunci baris tim `timId` (mode `share`) dan tolak bila tim terhapus/tidak ada
 * (issue #58). Langkah PERTAMA setiap penulis keanggotaan (tambah, ubah peran,
 * ubah status, keluarkan) supaya urutan lock global tim → anggota_tim → kursor
 * konsisten dengan hapus/ubah tim dan impor: hapus tim yang sedang berjalan
 * membuat penulis menunggu lalu ditolak (tidak ada entri keanggotaan SESUDAH
 * TIM_DIHAPUS), dan penulis yang lebih dulu membuat hapus tim menunggu sehingga
 * TIM_DIHAPUS membawa keadaan hasil mutasinya.
 */
async function lockActiveTim(tx: Prisma.TransactionClient, timId: string): Promise<void> {
  const tim = await lockTimRow(tx, timId, 'share');
  if (!tim || tim.deletedAt) throw new NotFoundError('Tim tidak ditemukan');
}

/**
 * Pegawai tidak boleh menerima keanggotaan baru karena sudah tidak AKTIF atau
 * sudah dihapus pada saat transaksi menguncinya. `pegawaiStatus` memakai nilai
 * `StatusPegawai`, `DIHAPUS` (soft-delete), atau `TIDAK_DITEMUKAN`.
 */
export class PegawaiTidakTersediaError extends ConflictError {
  constructor(readonly pegawaiStatus: string) {
    super(`Pegawai berstatus ${pegawaiStatus}; keanggotaan baru tidak dibuat`);
    this.name = 'PegawaiTidakTersediaError';
  }
}

/**
 * Kunci baris pegawai (`FOR NO KEY UPDATE`) lalu periksa ULANG status dan
 * `deletedAt` keadaan TERKINI — dipanggil SESUDAH `lockActiveTim` dan SEBELUM
 * baris keanggotaan ditulis (urutan lock: tim → pegawai → anggota_tim →
 * kursor, sama dengan impor KIPAPP dan `promoteToKetua`). Mode `NO KEY UPDATE`
 * bentrok dengan UPDATE status/`deleted_at` (deaktivasi, soft-delete, sync
 * Menara) tetapi tidak dengan FOR KEY SHARE dari FK INSERT anggota_tim; dan
 * dipilih ketimbang `FOR SHARE` agar tidak ada kunci-naik (deadlock dua
 * transaksi yang sama-sama memegang SHARE lalu `promoteToKetua` meng-UPDATE
 * baris pegawai). Tanpa kunci ini, deaktivasi yang commit di antara
 * pemeriksaan pemanggil dan INSERT tetap menghasilkan keanggotaan + entri
 * TAMBAH untuk pegawai tidak aktif.
 */
async function lockActivePegawai(tx: Prisma.TransactionClient, pegawaiId: string): Promise<void> {
  const rows = await tx.$queryRaw<{ status: string; deletedAt: Date | null }[]>`
    SELECT "status"::text AS "status", "deleted_at" AS "deletedAt" FROM "pegawai" WHERE "id" = ${pegawaiId} FOR NO KEY UPDATE
  `;
  const pegawai = rows[0];
  if (!pegawai) throw new PegawaiTidakTersediaError('TIDAK_DITEMUKAN');
  if (pegawai.deletedAt) throw new PegawaiTidakTersediaError('DIHAPUS');
  if (pegawai.status !== 'AKTIF') throw new PegawaiTidakTersediaError(pegawai.status);
}

/**
 * `timId` sebuah keanggotaan tidak pernah berubah (tidak ada jalur tulis yang
 * memindahkan keanggotaan antar-tim), jadi dibaca SEBELUM kunci tim aman.
 * Mengembalikan baris yang dibaca agar pemanggil tidak membaca ulang di luar
 * kunci tim: `pegawaiId` (promosi ketua) dan `deletedAt` (keanggotaan sudah
 * berakhir). Tim terhapus SELALU ditolak lebih dulu dari keadaan keanggotaan.
 */
async function lockActiveTimOfMembership(
  tx: Prisma.TransactionClient,
  anggotaId: string,
): Promise<{ timId: string; pegawaiId: string; deletedAt: Date | null }> {
  const membership = await tx.anggotaTim.findUniqueOrThrow({
    where: { id: anggotaId },
    select: { timId: true, pegawaiId: true, deletedAt: true },
  });
  await lockActiveTim(tx, membership.timId);
  return membership;
}

/**
 * Efek samping menjadikan `pegawaiId` ketua tim (peran ATASAN + ketua lama
 * diturunkan), dijalankan DI DALAM transaksi penulis keanggotaan SETELAH
 * `lockActiveTim` (issue #58, review independen): bila penulisan keanggotaan
 * ditolak (tim terhapus/sedang dihapus) atau gagal, perubahan role dan
 * penurunan ketua lama ikut rollback — tidak ada ATASAN "bocor" dari
 * permintaan yang ditolak. Urutan lock: tim → pegawai → anggota_tim → kursor;
 * baris pegawai diambil lebih dulu dari kursor supaya dua promosi pegawai yang
 * sama tidak saling menunggu kursor dan baris pegawai.
 *
 * Mengembalikan keanggotaan ketua lama yang diturunkan; PEMANGGIL mencatat
 * UBAH_PERAN-nya (`recordTimMembershipChange`) SESUDAH semua tulisan baris
 * selesai, supaya kunci kursor tetap langkah terakhir sebelum commit.
 */
async function promoteToKetua(
  tx: Prisma.TransactionClient,
  timId: string,
  pegawaiId: string,
  exceptAnggotaId?: string,
) {
  await tx.pegawai.update({ where: { id: pegawaiId }, data: { role: 'ATASAN' } });
  const ketuaLama = await tx.anggotaTim.findMany({
    where: { timId, isKetua: true, deletedAt: null, ...(exceptAnggotaId ? { id: { not: exceptAnggotaId } } : {}) },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  const diturunkan = [];
  for (const { id } of ketuaLama) {
    diturunkan.push(await changeTeamMembershipRole(tx, id, false));
  }
  return diturunkan;
}

export class PrismaAnggotaTimRepository implements IAnggotaTimRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Convert Prisma model to Domain Entity
   */
  private toDomain(data: any): AnggotaTim {
    return new AnggotaTim({
      id: data.id,
      timId: data.timId,
      pegawaiId: data.pegawaiId,
      isKetua: data.isKetua,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt || undefined, // Convert null to undefined
      tanggalMulai: data.tanggalMulai,
      tanggalSelesai: data.tanggalSelesai || undefined,
      sumber: data.sumber,
      status: data.status,
      catatan: data.catatan || undefined,
      statusDiubahOlehId: data.statusDiubahOlehId || undefined,
      statusDiubahPada: data.statusDiubahPada || undefined,
    });
  }

  /**
   * Create a new anggota tim. Atomik dengan satu entri feed changes Sync
   * API TAMBAH (issue #56, jalur manual) — bila salah satu gagal, keduanya
   * rollback.
   *
   * Tim harus ada dan belum dihapus (issue #58): snapshot menyembunyikan tim
   * terhapus dan TIM_DIHAPUS hanya ditulis untuk keanggotaan yang sudah ada
   * saat tim dihapus, jadi anggota baru di tim terhapus akan muncul sebagai
   * TAMBAH tanpa penanda hapus. Baris tim dikunci `FOR SHARE` SEBELUM tulis
   * (urutan lock: tim → anggota_tim → kursor, sama dengan hapus/ubah tim dan
   * impor KIPAPP): hapus tim yang belum commit membuat tambah anggota menunggu
   * lalu ditolak; tambah anggota yang lebih dulu membuat hapus tim menunggu
   * dan TIM_DIHAPUS-nya ikut mencakup anggota baru itu.
   *
   * `isKetua: true` juga menjalankan efek sampingnya DI TRANSAKSI YANG SAMA
   * (`promoteToKetua`): role pegawai → ATASAN dan ketua lama turun (satu entri
   * UBAH_PERAN per ketua lama), sehingga penolakan karena tim terhapus tidak
   * meninggalkan role ATASAN atau ketua lama yang sudah diturunkan.
   *
   * `options.requireActivePegawai` (opt-in; BUKAN bagian kontrak core, dipakai skrip
   * ops rejoin) mengunci baris pegawai dan memeriksa ulang AKTIF + belum dihapus
   * DI DALAM transaksi ini, setelah kunci tim (`lockActivePegawai`) — menolak dengan
   * `PegawaiTidakTersediaError`. Tambah anggota web tidak memakainya sehingga
   * perilakunya tidak berubah.
   */
  async create(data: CreateAnggotaTimDTO, options: { requireActivePegawai?: boolean } = {}): Promise<AnggotaTim> {
    const result = await this.prisma.$transaction(async (tx) => {
      await lockActiveTim(tx, data.timId);
      if (options.requireActivePegawai) await lockActivePegawai(tx, data.pegawaiId);
      const diturunkan = data.isKetua ? await promoteToKetua(tx, data.timId, data.pegawaiId) : [];
      const created = await addTeamMembership(tx, data);
      for (const membership of diturunkan) {
        await recordTimMembershipChange(tx, { changeType: 'UBAH_PERAN', membership });
      }
      await recordTimMembershipChange(tx, { changeType: 'TAMBAH', membership: created });
      return created;
    });

    return this.toDomain(result);
  }

  async findById(id: string): Promise<AnggotaTim | null> {
    const result = await this.prisma.anggotaTim.findFirst({
      where: {
        id,
        deletedAt: null, // Only find non-deleted records
      },
    });

    return result ? this.toDomain(result) : null;
  }

  /**
   * Termasuk baris yang sudah berakhir/dihapus (issue #54) — dipakai use case
   * ubah status agar bisa membedakan "tidak ditemukan" dari "sudah berakhir".
   */
  async findByIdIncludingDeleted(id: string): Promise<AnggotaTim | null> {
    const result = await this.prisma.anggotaTim.findUnique({ where: { id } });

    return result ? this.toDomain(result) : null;
  }

  async findByTimAndPegawai(
    timId: string,
    pegawaiId: string,
  ): Promise<AnggotaTim | null> {
    const result = await this.prisma.anggotaTim.findFirst({
      where: {
        timId,
        pegawaiId,
        deletedAt: null,
      },
    });

    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: AnggotaTimFilters): Promise<AnggotaTim[]> {
    const where: any = {};

    if (filters.timId) {
      where.timId = filters.timId;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.anggotaTim.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      skip: (page - 1) * limit,
      take: limit,
    });

    return results.map((r) => this.toDomain(r));
  }

  /**
   * Update anggota tim (ubah peran/isKetua). Atomik dengan satu entri feed
   * changes Sync API UBAH_PERAN (issue #56, jalur manual). Menolak NotFound bila
   * tim sudah/sedang dihapus (`lockActiveTim`, issue #58).
   *
   * `isKetua: true` juga menjalankan efek sampingnya DI TRANSAKSI YANG SAMA
   * (`promoteToKetua`): role pegawai → ATASAN dan ketua lama turun (satu entri
   * UBAH_PERAN per ketua lama) — rollback bersama bila penulisan ditolak.
   */
  async update(id: string, data: UpdateAnggotaTimDTO): Promise<AnggotaTim> {
    const result = await this.prisma.$transaction(async (tx) => {
      const { timId, pegawaiId } = await lockActiveTimOfMembership(tx, id);
      const diturunkan = data.isKetua ? await promoteToKetua(tx, timId, pegawaiId, id) : [];
      const updated = await changeTeamMembershipRole(tx, id, data.isKetua ?? false);
      for (const membership of diturunkan) {
        await recordTimMembershipChange(tx, { changeType: 'UBAH_PERAN', membership });
      }
      await recordTimMembershipChange(tx, { changeType: 'UBAH_PERAN', membership: updated });
      return updated;
    });

    return this.toDomain(result);
  }

  /**
   * Ubah status lapangan + catatan, dan tulis ActivityLog, atomik (issue #54).
   * Atomik juga dengan satu entri feed changes Sync API UBAH_STATUS (issue #56).
   * Menolak NotFound bila tim sudah/sedang dihapus (`lockActiveTim`, issue #58),
   * lalu Conflict bila keanggotaan sudah berakhir — urutan itu disengaja.
   */
  async updateStatus(id: string, data: UpdateAnggotaTimStatusDTO): Promise<AnggotaTim> {
    const result = await this.prisma.$transaction(async (tx) => {
      const { deletedAt } = await lockActiveTimOfMembership(tx, id);
      // Keanggotaan yang sudah berakhir tidak boleh diubah statusnya — riwayat tetap seperti saat
      // berakhir. Diperiksa SESUDAH kunci tim: tim terhapus → 404 lebih dulu dari 409 ini.
      if (deletedAt) throw new ConflictError('Keanggotaan sudah berakhir, status tidak dapat diubah');
      const updated = await changeTeamMembershipStatus(tx, id, data);
      await recordTimMembershipChange(tx, { changeType: 'UBAH_STATUS', membership: updated });
      return updated;
    });

    return this.toDomain(result);
  }

  /**
   * Soft delete anggota tim. Atomik dengan satu entri feed changes Sync API
   * KELUAR (issue #56, jalur manual). Menolak NotFound bila tim sudah/sedang
   * dihapus (`lockActiveTim`, issue #58).
   */
  async softDelete(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockActiveTimOfMembership(tx, id);
      const removed = await removeTeamMembership(tx, id);
      await recordTimMembershipChange(tx, { changeType: 'KELUAR', membership: removed });
    });
  }

  async count(filters: AnggotaTimFilters): Promise<number> {
    const where: any = {};

    if (filters.timId) {
      where.timId = filters.timId;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    return this.prisma.anggotaTim.count({
      where,
    });
  }

  /**
   * Ambil daftar anggota aktif pada tim beserta detail pegawai ringkas.
   * Query persis seperti query raw di route GET /tim/:id/anggota sebelum refactor.
   */
  async listByTimWithPegawai(timId: string): Promise<AnggotaTimWithPegawaiView[]> {
    const rows = await this.prisma.anggotaTim.findMany({
      where: {
        timId,
        deletedAt: null,
        pegawai: { status: 'AKTIF' },
      },
      include: {
        pegawai: {
          select: {
            id: true,
            nip: true,
            namaLengkap: true,
            jabatan: true,
          },
        },
      },
      orderBy: [{ isKetua: 'desc' }, { createdAt: 'asc' }],
    });

    return rows as AnggotaTimWithPegawaiView[];
  }

  /**
   * Riwayat anggota yang sudah keluar dari tim (issue #52): `deletedAt`
   * terisi. Tidak memfilter status pegawai — baris riwayat tetap tampil
   * walau pegawainya kemudian NON_AKTIF.
   */
  async listHistoryByTimWithPegawai(timId: string): Promise<AnggotaTimWithPegawaiView[]> {
    const rows = await this.prisma.anggotaTim.findMany({
      where: {
        timId,
        deletedAt: { not: null },
      },
      include: {
        pegawai: {
          select: {
            id: true,
            nip: true,
            namaLengkap: true,
            jabatan: true,
          },
        },
      },
      orderBy: [{ tanggalSelesai: 'desc' }],
    });

    return rows as AnggotaTimWithPegawaiView[];
  }
}
