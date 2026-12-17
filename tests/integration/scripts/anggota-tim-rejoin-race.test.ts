/**
 * Integrasi: balapan `applyRejoin` vs deaktivasi/hapus pegawai (review
 * independen issue #58). `planRejoin` membaca pegawai AKTIF SEBELUM transaksi
 * keanggotaan; tanpa kunci pegawai di DALAM transaksi, deaktivasi/soft-delete
 * yang commit di antara keduanya tetap menghasilkan keanggotaan + entri TAMBAH
 * untuk pegawai yang tidak aktif — melanggar keputusan pengguna.
 *
 * Dua koneksi nyata (`PrismaClient` terpisah) dan gerbang deterministik. Bukti
 * "pernyataan menunggu kunci" diambil dari state `pg_stat_activity`
 * (`settledOrBlocked`), bukan dari tidur dengan durasi tetap.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaAnggotaTimRepository } from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { applyRejoin } from '../../../scripts/lib/anggota-tim-cli';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { settledOrBlocked } from '../../utils/pg-lock-wait';

const prisma = new PrismaClient();
const repo = new PrismaAnggotaTimRepository(prisma);

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

const gate = () => {
  let open: () => void = () => {};
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
};

/** Cara pegawai menjadi tidak tersedia; keduanya harus ditolak rejoin. */
const SCENARIOS = [
  {
    name: 'status → NON_AKTIF',
    mutate: (client: PrismaClient | Parameters<Parameters<PrismaClient['$transaction']>[0]>[0], id: string) =>
      client.pegawai.update({ where: { id }, data: { status: 'NON_AKTIF' } }),
    expected: { status: 'PEGAWAI_TIDAK_TERSEDIA', pegawaiStatus: 'NON_AKTIF' },
  },
  {
    name: 'soft-delete (deletedAt terisi)',
    mutate: (client: PrismaClient | Parameters<Parameters<PrismaClient['$transaction']>[0]>[0], id: string) =>
      client.pegawai.update({ where: { id }, data: { deletedAt: new Date() } }),
    expected: { status: 'PEGAWAI_TIDAK_TERSEDIA', pegawaiStatus: 'DIHAPUS' },
  },
] as const;

let seq = 0;
async function seedHistorical() {
  seq += 1;
  const unit = await createTestUnitKerja(prisma, { timezone: 'Asia/Makassar' });
  const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
  const pegawai = await createTestPegawai(prisma, undefined, {
    unitKerjaId: unit.id,
    nip: `77${Date.now()}${seq}${Math.floor(Math.random() * 1000)}`,
    email: `rejoin-race-${Date.now()}-${seq}-${Math.floor(Math.random() * 1_000_000)}@example.com`,
  });
  const created = await repo.create({ timId: tim.id, pegawaiId: pegawai.id });
  await repo.softDelete(created.id);
  return { tim, pegawai, historical: created };
}

const countMemberships = (timId: string, pegawaiId: string) => prisma.anggotaTim.count({ where: { timId, pegawaiId } });
const countEvents = (timId: string, pegawaiId: string) =>
  prisma.syncTimMembershipChange.count({ where: { timId, pegawaiId } });

/**
 * Klien yang menjalankan `hook` TEPAT sebelum `$transaction` dimulai — yaitu
 * setelah `planRejoin` membaca pegawai AKTIF. Menempatkan komit koneksi lain
 * deterministik di celah baca-lalu-transaksi.
 */
function withHookBeforeTransaction(client: PrismaClient, hook: () => Promise<void>): PrismaClient {
  return new Proxy(client, {
    get(target, prop) {
      if (prop === '$transaction') {
        return async (...args: unknown[]) => {
          await hook();
          return (target.$transaction as (...a: unknown[]) => unknown).apply(target, args);
        };
      }
      const value = Reflect.get(target, prop, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  }) as PrismaClient;
}

describe.each(SCENARIOS)('applyRejoin vs pegawai $name', ({ mutate, expected }) => {
  it('komit TEPAT setelah preflight (sebelum transaksi) → ditolak, tidak ada keanggotaan atau entri baru', async () => {
    const { tim, pegawai, historical } = await seedHistorical();
    const rows = await countMemberships(tim.id, pegawai.id);
    const events = await countEvents(tim.id, pegawai.id);
    const other = new PrismaClient();
    try {
      const racing = withHookBeforeTransaction(prisma, async () => {
        await mutate(other, pegawai.id);
      });

      const result = await applyRejoin(racing, historical.id);

      expect(result).toEqual(expected);
      expect(await countMemberships(tim.id, pegawai.id)).toBe(rows);
      expect(await countEvents(tim.id, pegawai.id)).toBe(events);
    } finally {
      await other.$disconnect();
    }
  }, 30_000);

  it('perubahan pegawai belum commit saat transaksi rejoin berjalan → rejoin MENUNGGU, lalu ditolak setelah commit', async () => {
    const { tim, pegawai, historical } = await seedHistorical();
    const rows = await countMemberships(tim.id, pegawai.id);
    const events = await countEvents(tim.id, pegawai.id);
    const other = new PrismaClient();
    const mutated = gate();
    const release = gate();
    let holder: Promise<void> = Promise.resolve();
    try {
      // Koneksi lain memegang perubahan pegawai yang BELUM commit.
      holder = other.$transaction(
        async (tx) => {
          await mutate(tx, pegawai.id);
          mutated.open();
          await release.promise;
        },
        { timeout: 15_000, maxWait: 15_000 },
      );
      await mutated.promise;

      // Rejoin harus tertahan kunci pegawai: dibuktikan lewat state `pg_stat_activity`
      // (ada backend menunggu lock sementara promise belum selesai), bukan waktu tunggu.
      const rejoin = applyRejoin(prisma, historical.id);
      expect(
        await settledOrBlocked(prisma, rejoin),
        'rejoin harus menunggu kunci pegawai, bukan lolos dengan keadaan basi',
      ).toBe('blocked');

      release.open();
      await holder;
      const result = await rejoin;

      expect(result).toEqual(expected);
      expect(await countMemberships(tim.id, pegawai.id)).toBe(rows);
      expect(await countEvents(tim.id, pegawai.id)).toBe(events);
    } finally {
      // Lepas penahan agar kegagalan asersi tidak meninggalkan transaksi menggantung.
      release.open();
      await holder.catch(() => undefined);
      await other.$disconnect();
    }
  }, 30_000);

  it('rejoin lebih memegang transaksi → deaktivasi MENUNGGU sampai rejoin commit (tidak ada celah)', async () => {
    const { tim, pegawai, historical } = await seedHistorical();
    const other = new PrismaClient();
    const atFeed = gate();
    const release = gate();
    let rejoin: Promise<unknown> = Promise.resolve();
    try {
      // Tahan transaksi rejoin tepat di penulisan entri feed (setelah kunci dan baris keanggotaan).
      const holding = new Proxy(prisma, {
        get(target, prop) {
          if (prop !== '$transaction') {
            const value = Reflect.get(target, prop, target);
            return typeof value === 'function' ? value.bind(target) : value;
          }
          return (fn: (tx: unknown) => Promise<unknown>, options?: unknown) =>
            target.$transaction(
              (tx) =>
                fn(
                  new Proxy(tx, {
                    get(txTarget, txProp) {
                      const value = Reflect.get(txTarget, txProp, txTarget);
                      if (txProp !== 'syncTimMembershipChange') return typeof value === 'function' ? value.bind(txTarget) : value;
                      return {
                        create: async (args: unknown) => {
                          atFeed.open();
                          await release.promise;
                          return (value as { create: (a: unknown) => unknown }).create(args);
                        },
                      };
                    },
                  }),
                ),
              { ...(options as object), timeout: 15_000, maxWait: 15_000 } as never,
            );
        },
      }) as PrismaClient;

      rejoin = applyRejoin(holding, historical.id);
      await atFeed.promise;

      // `.then` memaksa PrismaPromise lazy berjalan dan menjadi Promise biasa.
      const deactivation = mutate(other, pegawai.id).then(() => undefined);
      expect(
        await settledOrBlocked(prisma, deactivation),
        'deaktivasi harus menunggu kunci pegawai yang dipegang transaksi rejoin',
      ).toBe('blocked');

      release.open();
      expect(await rejoin).toMatchObject({ status: 'DIBUAT' });
      await deactivation;
      expect(await prisma.anggotaTim.count({ where: { timId: tim.id, pegawaiId: pegawai.id, deletedAt: null } })).toBe(1);
    } finally {
      release.open();
      await rejoin.catch(() => undefined);
      await other.$disconnect();
    }
  }, 30_000);
});

describe('PrismaAnggotaTimRepository.create — jaminan pegawai aktif hanya bila diminta', () => {
  it('tambah anggota web biasa (tanpa opsi) TIDAK berubah: pegawai non-aktif tetap bisa ditambahkan', async () => {
    const { tim, pegawai } = await seedHistorical();
    await prisma.pegawai.update({ where: { id: pegawai.id }, data: { status: 'NON_AKTIF' } });

    const created = await repo.create({ timId: tim.id, pegawaiId: pegawai.id });

    expect(created.pegawaiId).toBe(pegawai.id);
    expect(await prisma.anggotaTim.count({ where: { timId: tim.id, pegawaiId: pegawai.id, deletedAt: null } })).toBe(1);
  });

  it('dengan requireActivePegawai: pegawai aktif lolos; tidak ada pegawai → ditolak tanpa tulis', async () => {
    const { tim, pegawai } = await seedHistorical();

    const created = await repo.create({ timId: tim.id, pegawaiId: pegawai.id }, { requireActivePegawai: true });
    expect(created.pegawaiId).toBe(pegawai.id);

    const eventsBefore = await prisma.syncTimMembershipChange.count();
    await expect(
      repo.create({ timId: tim.id, pegawaiId: '00000000-0000-4000-8000-000000000000' }, { requireActivePegawai: true }),
    ).rejects.toThrow(/Pegawai/);
    expect(await prisma.syncTimMembershipChange.count()).toBe(eventsBefore);
  });
});

describe('urutan lock tim → pegawai → anggota_tim → kursor: tidak ada deadlock antar-jalur', () => {
  it('rejoin vs tambah-ketua web (promoteToKetua meng-UPDATE pegawai yang sama) di dua tim berulang kali: semua selesai tanpa 40P01', async () => {
    const clients = [new PrismaClient(), new PrismaClient()];
    try {
      for (let round = 0; round < 4; round += 1) {
        const { tim, pegawai, historical } = await seedHistorical();
        const timLain = await createTestTim(prisma, { unitKerjaId: tim.unitKerjaId });

        const [rejoin, promosi] = await Promise.allSettled([
          applyRejoin(clients[0]!, historical.id),
          new PrismaAnggotaTimRepository(clients[1]!).create({ timId: timLain.id, pegawaiId: pegawai.id, isKetua: true }),
        ]);

        expect(rejoin.status, `ronde ${round}: rejoin`).toBe('fulfilled');
        expect(promosi.status, `ronde ${round}: promosi`).toBe('fulfilled');
      }
    } finally {
      await Promise.all(clients.map((client) => client.$disconnect()));
    }
  }, 60_000);

  it('rejoin vs hapus tim yang sama: hasil konsisten (DIBUAT sebelum TIM_DIHAPUS, atau TIM_TIDAK_TERSEDIA), tanpa deadlock', async () => {
    const clients = [new PrismaClient(), new PrismaClient()];
    try {
      for (let round = 0; round < 4; round += 1) {
        const { tim, historical } = await seedHistorical();

        const [rejoin, hapus] = await Promise.allSettled([
          applyRejoin(clients[0]!, historical.id),
          new PrismaTimRepository(clients[1]!).softDelete(tim.id),
        ]);

        expect(hapus.status, `ronde ${round}: hapus tim`).toBe('fulfilled');
        expect(rejoin.status, `ronde ${round}: rejoin`).toBe('fulfilled');
        expect(['DIBUAT', 'TIM_TIDAK_TERSEDIA']).toContain((rejoin as PromiseFulfilledResult<{ status: string }>).value.status);
      }
    } finally {
      await Promise.all(clients.map((client) => client.$disconnect()));
    }
  }, 60_000);
});
