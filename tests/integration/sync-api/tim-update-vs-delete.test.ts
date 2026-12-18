/**
 * Ubah nama tim (`UpdateTimUseCase` → `PrismaTimRepository.update`) vs hapus tim
 * konkuren (issue #58). Dua koneksi database nyata dengan gerbang eksplisit
 * (tanpa `sleep`, TESTING.md §0.4); "B berhenti menunggu lock A" dibuktikan lewat
 * `pg_stat_activity` (`tests/utils/pg-lock-wait.ts`).
 *
 * Aturan lock global: baris `tim` → baris `anggota_tim` → kursor. Setelah baris tim
 * dikunci, `update` harus memakai keadaan TERKINI: tim yang sudah terhapus (commit
 * oleh penghapus konkuren) ditolak NotFound (404) — tidak boleh di-rename dan tidak
 * boleh meninggalkan TIM_DIUBAH SESUDAH TIM_DIHAPUS (snapshot menyembunyikan tim
 * terhapus, konsumen yang membangun dari changes akan menyimpang).
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaAnggotaTimRepository } from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { UpdateTimUseCase } from '@/core/use-cases/tim/UpdateTim';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { assertErr, assertOk } from '../../utils/result-assertions';
import { createGate, settledOrBlocked } from '../../utils/pg-lock-wait';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

/** Tahan operasi `tim.findFirst` (baca pra-cek use case) di klien ini SESUDAH hasilnya didapat, sampai `gate` terbuka. */
function holdAfterPrecheck(client: PrismaClient, onReached: () => void, gate: Promise<void>): PrismaClient {
  return client.$extends({
    query: {
      tim: {
        findFirst: async ({ args, query }: { args: unknown; query: (a: unknown) => Promise<unknown> }) => {
          const result = await query(args);
          onReached();
          await gate;
          return result;
        },
      },
    },
  } as never) as unknown as PrismaClient;
}

/** Tahan `syncTimMembershipChange.create` pertama di klien ini sampai `gate` terbuka. */
function holdAtChangeInsert(client: PrismaClient, onReached: () => void, gate: Promise<void>): PrismaClient {
  return client.$extends({
    query: {
      syncTimMembershipChange: {
        create: async ({ args, query }: { args: unknown; query: (a: unknown) => Promise<unknown> }) => {
          onReached();
          await gate;
          return query(args);
        },
      },
    },
  } as never) as unknown as PrismaClient;
}

async function setup() {
  const unit = await createTestUnitKerja(prisma);
  const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
  const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
  const anggota = await new PrismaAnggotaTimRepository(prisma).create({ timId: tim.id, pegawaiId: pegawai.id });
  return { timId: tim.id, name: tim.name, anggotaId: anggota.id };
}

const eventTypes = async (anggotaTimId: string) =>
  (await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId }, orderBy: { cursor: 'asc' } })).map((e) => e.changeType);

describe('ubah nama tim vs hapus tim konkuren (issue #58)', () => {
  it('hapus tim commit SETELAH pra-cek use case tetapi SEBELUM update: ditolak NotFound, nama tidak berubah, tidak ada TIM_DIUBAH sesudah TIM_DIHAPUS', async () => {
    const f = await setup();
    const prismaUpdate = new PrismaClient();
    const prismaDelete = new PrismaClient();
    try {
      const reached = createGate();
      const release = createGate();
      const update = new UpdateTimUseCase(new PrismaTimRepository(holdAfterPrecheck(prismaUpdate, reached.open, release.opened))).execute({
        id: f.timId,
        data: { name: 'Nama Baru Setelah Hapus' },
      });
      await reached.opened;

      await new PrismaTimRepository(prismaDelete).softDelete(f.timId);
      release.open();
      const result = await update;

      assertErr(result);
      expect(result.error.code).toBe('NOT_FOUND');
      expect((await prisma.tim.findUniqueOrThrow({ where: { id: f.timId } })).name).toBe(f.name);
      expect(await eventTypes(f.anggotaId)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
    } finally {
      await prismaUpdate.$disconnect();
      await prismaDelete.$disconnect();
    }
  }, 30_000);

  it('hapus tim memegang lock lebih dulu: update menunggu lalu ditolak NotFound; tidak ada TIM_DIUBAH sesudah TIM_DIHAPUS', async () => {
    const f = await setup();
    const prismaUpdate = new PrismaClient();
    const prismaDelete = new PrismaClient();
    try {
      const reached = createGate();
      const release = createGate();
      const deleteTim = new PrismaTimRepository(holdAtChangeInsert(prismaDelete, reached.open, release.opened)).softDelete(f.timId);
      await reached.opened;

      // `execute` melewati pra-cek (tim belum commit terhapus), lalu `update` menunggu lock tim.
      const update = new UpdateTimUseCase(new PrismaTimRepository(prismaUpdate)).execute({ id: f.timId, data: { name: 'Nama Baru Saat Hapus' } });
      expect(await settledOrBlocked(prisma, update)).toBe('blocked');
      release.open();
      const [, result] = await Promise.all([deleteTim, update]);

      assertErr(result);
      expect(result.error.code).toBe('NOT_FOUND');
      expect((await prisma.tim.findUniqueOrThrow({ where: { id: f.timId } })).name).toBe(f.name);
      expect(await eventTypes(f.anggotaId)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
    } finally {
      await prismaUpdate.$disconnect();
      await prismaDelete.$disconnect();
    }
  }, 30_000);

  it('tim aktif: ubah nama tetap berhasil dan mencatat TIM_DIUBAH', async () => {
    const f = await setup();

    const result = await new UpdateTimUseCase(new PrismaTimRepository(prisma)).execute({ id: f.timId, data: { name: 'Nama Baru Aktif' } });

    assertOk(result);
    expect(await eventTypes(f.anggotaId)).toEqual(['TAMBAH', 'TIM_DIUBAH']);
  });
});
