/**
 * Penulis keanggotaan tunggal (ubah peran, ubah status, keluarkan) vs hapus tim
 * konkuren (issue #58). Dua koneksi database nyata dengan gerbang eksplisit
 * (tanpa `sleep`, TESTING.md §0.4); "B berhenti menunggu lock A" dibuktikan lewat
 * `pg_stat_activity` (`tests/utils/pg-lock-wait.ts`).
 *
 * Aturan lock global: baris `tim` → baris `anggota_tim` → kursor. Kedua urutan
 * balapan harus berakhir tanpa deadlock dan tanpa entri keanggotaan yang jatuh
 * SESUDAH TIM_DIHAPUS (snapshot menyembunyikan tim terhapus; entri baru untuk
 * keanggotaannya akan membuat konsumen yang membangun dari changes menyimpang
 * dari konsumen yang membangun dari snapshot).
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaAnggotaTimRepository } from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { NotFoundError } from '@/core/errors/domain-error';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { createGate, settledOrBlocked } from '../../utils/pg-lock-wait';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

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

interface Fixture {
  timId: string;
  anggotaId: string;
  aktor: { id: string; userId: string };
}

async function setup(): Promise<Fixture> {
  const unit = await createTestUnitKerja(prisma);
  const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
  const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
  const aktor = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
  const created = await new PrismaAnggotaTimRepository(prisma).create({ timId: tim.id, pegawaiId: pegawai.id });
  return { timId: tim.id, anggotaId: created.id, aktor: { id: aktor.id, userId: aktor.userId! } };
}

type MemberWrite = {
  name: string;
  run: (repo: PrismaAnggotaTimRepository, f: Fixture) => Promise<unknown>;
  changeType: 'UBAH_PERAN' | 'UBAH_STATUS' | 'KELUAR';
  /** Keadaan baris SESUDAH tulis, dibandingkan dengan state di entri TIM_DIHAPUS terakhir. */
  applied: Record<string, unknown>;
};

const writes: MemberWrite[] = [
  { name: 'ubah peran', run: (repo, f) => repo.update(f.anggotaId, { isKetua: true }), changeType: 'UBAH_PERAN', applied: { isKetua: true } },
  {
    name: 'ubah status',
    run: (repo, f) =>
      repo.updateStatus(f.anggotaId, { status: 'TIDAK_AKTIF', catatan: 'uji', statusDiubahOlehId: f.aktor.id, actorUserId: f.aktor.userId }),
    changeType: 'UBAH_STATUS',
    applied: { status: 'TIDAK_AKTIF' },
  },
  { name: 'keluarkan', run: (repo, f) => repo.softDelete(f.anggotaId), changeType: 'KELUAR', applied: { deletedAt: expect.any(Date), tanggalSelesai: expect.any(Date) } },
];

const eventTypes = async (anggotaTimId: string) =>
  (await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId }, orderBy: { cursor: 'asc' } })).map((e) => e.changeType);

describe.each(writes)('$name vs hapus tim konkuren (issue #58)', (write) => {
  it('mutasi anggota lebih dulu (memegang baris anggota/kursor): hapus tim menunggu, tanpa deadlock; TIM_DIHAPUS terakhir membawa keadaan hasil mutasi', async () => {
    const f = await setup();
    const prismaWrite = new PrismaClient();
    const prismaDelete = new PrismaClient();
    try {
      const reached = createGate();
      const release = createGate();
      const memberWrite = write.run(new PrismaAnggotaTimRepository(holdAtChangeInsert(prismaWrite, reached.open, release.opened)), f);
      await reached.opened;

      const deleteTim = new PrismaTimRepository(prismaDelete).softDelete(f.timId);
      expect(await settledOrBlocked(prisma, deleteTim)).toBe('blocked');
      release.open();
      const outcomes = await Promise.allSettled([memberWrite, deleteTim]);

      expect(outcomes.map((o) => (o.status === 'rejected' ? String(o.reason) : 'ok'))).toEqual(['ok', 'ok']);
      expect(await eventTypes(f.anggotaId)).toEqual(['TAMBAH', write.changeType, 'TIM_DIHAPUS']);
      const last = (await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: f.anggotaId }, orderBy: { cursor: 'desc' }, take: 1 }))[0]!;
      const row = await prisma.anggotaTim.findUniqueOrThrow({ where: { id: f.anggotaId } });
      expect(last.state).toMatchObject({
        isKetua: row.isKetua,
        status: row.status,
        deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
        tim: { deletedAt: expect.any(String) },
      });
      expect(row).toMatchObject(write.applied);
    } finally {
      await prismaWrite.$disconnect();
      await prismaDelete.$disconnect();
    }
  }, 30_000);

  it('hapus tim lebih dulu (memegang tim/kursor): mutasi anggota menunggu lalu ditolak NotFound; tidak ada entri SESUDAH TIM_DIHAPUS dan baris tidak berubah', async () => {
    const f = await setup();
    const before = await prisma.anggotaTim.findUniqueOrThrow({ where: { id: f.anggotaId } });
    const prismaWrite = new PrismaClient();
    const prismaDelete = new PrismaClient();
    try {
      const reached = createGate();
      const release = createGate();
      const deleteTim = new PrismaTimRepository(holdAtChangeInsert(prismaDelete, reached.open, release.opened)).softDelete(f.timId);
      await reached.opened;

      const memberWrite = write.run(new PrismaAnggotaTimRepository(prismaWrite), f);
      const memberOutcome = memberWrite.then(
        () => 'ok' as const,
        (error: unknown) => error,
      );
      expect(await settledOrBlocked(prisma, memberWrite.catch(() => undefined))).toBe('blocked');
      release.open();
      await deleteTim;

      expect(await memberOutcome).toBeInstanceOf(NotFoundError);
      expect(await eventTypes(f.anggotaId)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
      const after = await prisma.anggotaTim.findUniqueOrThrow({ where: { id: f.anggotaId } });
      expect(after).toMatchObject({ isKetua: before.isKetua, status: before.status, deletedAt: null, tanggalSelesai: null });
    } finally {
      await prismaWrite.$disconnect();
      await prismaDelete.$disconnect();
    }
  }, 30_000);

  it('tim sudah terhapus (commit): mutasi anggota ditolak NotFound dan tidak menulis entri', async () => {
    const f = await setup();
    await new PrismaTimRepository(prisma).softDelete(f.timId);

    await expect(write.run(new PrismaAnggotaTimRepository(prisma), f)).rejects.toBeInstanceOf(NotFoundError);

    expect(await eventTypes(f.anggotaId)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
  });
});
