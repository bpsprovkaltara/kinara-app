/**
 * Perubahan level TIM muncul di feed changes Sync API untuk setiap
 * keanggotaan aktifnya (issue #58, AC1/AC2). Jalur manual lewat
 * `PrismaTimRepository.update`/`softDelete` (nama, dan hapus tim); jalur
 * impor KIPAPP `upsertTim` untuk unit kerja/periode diuji terpisah di
 * `tim-team-changes-kipapp.test.ts` (satu-satunya pintu tulis yang memang
 * bisa mengubah field itu hari ini — lihat komentar `upsertTim` di
 * kipapp-resolvers.ts).
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient, type SyncTimMembershipChangeType } from '@/infrastructure/database/prisma/generated-client';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { addTeamMembership, removeTeamMembership } from '@/application/services/team-membership-writer';
import { listTimMembershipChanges } from '@/application/services/sync-api/tim-membership-changes';
import { readCurrentChangeCursor } from '@/application/services/sync-api/tim-membership-change-writer';
import {
  createTestPegawai,
  createTestPeriode,
  createTestTim,
  createTestUnitKerja,
} from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { spyOnProxy } from '../../utils/bun-compat';

const prisma = new PrismaClient();
const repo = new PrismaTimRepository(prisma);

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

async function setupTimWithMembers(memberCount: number) {
  const unit = await createTestUnitKerja(prisma, { name: `Unit Team Changes ${Date.now()}` });
  const periode = await createTestPeriode(prisma);
  const tim = await createTestTim(prisma, { name: 'Tim Asal', unitKerjaId: unit.id, periodeId: periode.id });
  const memberships = [];
  for (let i = 0; i < memberCount; i += 1) {
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    memberships.push(await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id }));
  }
  return { tim, unit, periode, memberships };
}

async function changesFor(timId: string, changeType: SyncTimMembershipChangeType) {
  return prisma.syncTimMembershipChange.findMany({
    where: { timId, changeType },
    orderBy: { cursor: 'asc' },
  });
}

describe('Perubahan tim di feed changes Sync API (issue #58)', () => {
  it('AC1: ubah nama tim menghasilkan satu entri TIM_DIUBAH per keanggotaan aktif', async () => {
    const { tim, memberships } = await setupTimWithMembers(3);

    await repo.update(tim.id, { name: 'Tim Baru Setelah Ubah Nama' });

    const entries = await changesFor(tim.id, 'TIM_DIUBAH');
    expect(entries).toHaveLength(memberships.length);
    const anggotaIds = entries.map((e) => e.anggotaTimId).sort();
    expect(anggotaIds).toEqual(memberships.map((m) => m.id).sort());
    for (const entry of entries) {
      expect(entry.state).toMatchObject({ tim: { name: 'Tim Baru Setelah Ubah Nama' } });
    }
  });

  it('field selain nama/unit kerja/periode (description/isActive) tidak menambah entri', async () => {
    const { tim } = await setupTimWithMembers(2);

    await repo.update(tim.id, { description: 'Deskripsi baru', isActive: false });

    expect(await changesFor(tim.id, 'TIM_DIUBAH')).toHaveLength(0);
  });

  it('ubah nama dengan nilai yang sama (no-op) tidak menambah entri', async () => {
    const { tim } = await setupTimWithMembers(1);

    await repo.update(tim.id, { name: 'Tim Asal' });

    expect(await changesFor(tim.id, 'TIM_DIUBAH')).toHaveLength(0);
  });

  it('ubah nama BERSAMA field lain dalam satu panggilan tetap satu entri per keanggotaan (fan-out exact, bukan dua)', async () => {
    const { tim, memberships } = await setupTimWithMembers(2);

    await repo.update(tim.id, { name: 'Tim Ganda Field', description: 'ikut berubah', isActive: false });

    expect(await changesFor(tim.id, 'TIM_DIUBAH')).toHaveLength(memberships.length);
  });

  it('tim tanpa keanggotaan aktif: ubah nama tidak menambah entri apa pun (fan-out nol)', async () => {
    const { tim } = await setupTimWithMembers(0);

    await expect(repo.update(tim.id, { name: 'Tim Tanpa Anggota' })).resolves.toBeTruthy();

    expect(await changesFor(tim.id, 'TIM_DIUBAH')).toHaveLength(0);
  });

  it('AC2: hapus tim menandai TIM_DIHAPUS untuk setiap keanggotaan aktif, deletedAt tim terisi di state', async () => {
    const { tim, memberships } = await setupTimWithMembers(2);

    await repo.softDelete(tim.id);

    const entries = await changesFor(tim.id, 'TIM_DIHAPUS');
    expect(entries).toHaveLength(memberships.length);
    for (const entry of entries) {
      expect(entry.state).toMatchObject({ tim: { deletedAt: expect.any(String) } });
      const state = entry.state as { tim: { deletedAt: string | null } };
      expect(state.tim.deletedAt).not.toBeNull();
    }
  });

  it('rollback: tim tidak ditemukan menggagalkan transaksi sebelum menulis apa pun — tidak ada entri TIM_DIUBAH', async () => {
    const missingId = '00000000-0000-0000-0000-000000000000';

    await expect(repo.update(missingId, { name: 'Tidak Akan Pernah Tersimpan' })).rejects.toThrow();

    expect(await changesFor(missingId, 'TIM_DIUBAH')).toHaveLength(0);
  });

  it('rollback: tim ditemukan tapi ikuIds tidak valid tidak membuat entri ganda/salah (transaksi tetap konsisten)', async () => {
    const { tim, memberships } = await setupTimWithMembers(2);

    // Prisma `iku: { set: [...] }` untuk id yang tidak ada diam-diam menjadi
    // relasi kosong (bukan error) — dibuktikan di sini supaya perilaku nyata
    // Prisma untuk kasus ini terdokumentasi, bukan diasumsikan. Nama TETAP
    // berubah (bukan skenario gagal), jadi entri TIM_DIUBAH tetap satu per
    // keanggotaan — persis seperti update nama biasa, memastikan jalur
    // ikuIds tidak menduplikasi atau melewatkan entri.
    await repo.update(tim.id, { name: 'Tim Dengan IkuIds Tidak Valid', ikuIds: ['00000000-0000-0000-0000-000000000000'] });

    const refreshed = await prisma.tim.findUniqueOrThrow({ where: { id: tim.id }, include: { iku: true } });
    expect(refreshed.name).toBe('Tim Dengan IkuIds Tidak Valid');
    expect(refreshed.iku).toHaveLength(0);
    expect(await changesFor(tim.id, 'TIM_DIUBAH')).toHaveLength(memberships.length);
  });
});

/**
 * Gagalkan penulisan entri changes KEDUA di dalam transaksi repository:
 * entri pertama sudah tertulis (dan kursor sudah naik) saat gagal, jadi
 * rollback harus membatalkan perubahan tim, entri pertama, DAN kenaikan kursor.
 */
function failSecondChangeInsert() {
  const original = prisma.$transaction.bind(prisma) as (fn: (tx: unknown) => Promise<unknown>, opts?: unknown) => Promise<unknown>;
  // spyOnProxy: vi.spyOn Bun 1.4 tidak terpasang pada proxy PrismaClient (tests/utils/bun-compat.ts).
  return spyOnProxy(prisma, '$transaction').mockImplementation(((fn: (tx: unknown) => Promise<unknown>, opts?: unknown) =>
    original((tx) => {
      let inserts = 0;
      const guarded = new Proxy(tx as object, {
        get(target, prop, receiver) {
          const value = Reflect.get(target, prop, receiver);
          if (prop !== 'syncTimMembershipChange') return value;
          return new Proxy(value as object, {
            get(model, method, modelReceiver) {
              const fnValue = Reflect.get(model, method, modelReceiver);
              if (method !== 'create') return fnValue;
              return (...args: unknown[]) => {
                inserts += 1;
                if (inserts === 2) throw new Error('gagal menulis entri changes kedua');
                return (fnValue as (...a: unknown[]) => unknown).apply(model, args);
              };
            },
          });
        },
      });
      return fn(guarded);
    }, opts)) as never);
}

describe('rollback atomik tim + entri changes (issue #58)', () => {
  it('update: entri kedua gagal → nama tim, entri pertama, dan kursor semuanya kembali', async () => {
    const { tim } = await setupTimWithMembers(2);
    const cursorBefore = await readCurrentChangeCursor(prisma);
    const spy = failSecondChangeInsert();
    try {
      await expect(repo.update(tim.id, { name: 'Tidak Boleh Tersimpan' })).rejects.toThrow('gagal menulis entri changes kedua');
    } finally {
      spy.mockRestore();
    }

    expect((await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } })).name).toBe('Tim Asal');
    expect(await changesFor(tim.id, 'TIM_DIUBAH')).toHaveLength(0);
    expect(await readCurrentChangeCursor(prisma)).toBe(cursorBefore);
  });

  it('softDelete: entri kedua gagal → tim tetap aktif, tanpa TIM_DIHAPUS, kursor kembali', async () => {
    const { tim } = await setupTimWithMembers(2);
    const cursorBefore = await readCurrentChangeCursor(prisma);
    const spy = failSecondChangeInsert();
    try {
      await expect(repo.softDelete(tim.id)).rejects.toThrow('gagal menulis entri changes kedua');
    } finally {
      spy.mockRestore();
    }

    expect((await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } })).deletedAt).toBeNull();
    expect(await changesFor(tim.id, 'TIM_DIHAPUS')).toHaveLength(0);
    expect(await readCurrentChangeCursor(prisma)).toBe(cursorBefore);
  });
});

/**
 * Keputusan pengguna (issue #58): SEMUA keanggotaan tim — aktif DAN yang sudah
 * berakhir — mendapat entri TIM_DIUBAH/TIM_DIHAPUS, dengan keadaan keanggotaan
 * apa adanya (tanggalSelesai/deletedAt tetap terisi untuk yang berakhir).
 */
describe('fan-out ke SEMUA keanggotaan termasuk yang sudah berakhir (issue #58)', () => {
  async function setupWithEnded() {
    const base = await setupTimWithMembers(2);
    const pegawaiKeluar = await createTestPegawai(prisma, undefined, { unitKerjaId: base.unit.id });
    const calon = await addTeamMembership(prisma, { timId: base.tim.id, pegawaiId: pegawaiKeluar.id });
    const ended = await removeTeamMembership(prisma, calon.id);
    return { ...base, ended };
  }

  it('rename: keanggotaan berakhir ikut mendapat TIM_DIUBAH dengan keadaan berakhirnya dipertahankan', async () => {
    const { tim, memberships, ended } = await setupWithEnded();

    await repo.update(tim.id, { name: 'Tim Rename Dengan Riwayat' });

    const entries = await changesFor(tim.id, 'TIM_DIUBAH');
    expect(entries.map((e) => e.anggotaTimId).sort()).toEqual([...memberships.map((m) => m.id), ended.id].sort());
    const endedEntry = entries.find((e) => e.anggotaTimId === ended.id)!;
    expect(endedEntry.state).toMatchObject({
      deletedAt: ended.deletedAt!.toISOString(),
      tanggalSelesai: ended.tanggalSelesai!.toISOString(),
      tim: { name: 'Tim Rename Dengan Riwayat', deletedAt: null },
    });
    const activeEntry = entries.find((e) => e.anggotaTimId === memberships[0]!.id)!;
    expect(activeEntry.state).toMatchObject({ deletedAt: null, tanggalSelesai: null });
  });

  it('hapus tim: keanggotaan berakhir ikut mendapat TIM_DIHAPUS, deletedAt keanggotaannya tidak ditimpa deletedAt tim', async () => {
    const { tim, memberships, ended } = await setupWithEnded();

    await repo.softDelete(tim.id);

    const entries = await changesFor(tim.id, 'TIM_DIHAPUS');
    expect(entries.map((e) => e.anggotaTimId).sort()).toEqual([...memberships.map((m) => m.id), ended.id].sort());
    const endedEntry = entries.find((e) => e.anggotaTimId === ended.id)!;
    expect(endedEntry.state).toMatchObject({
      deletedAt: ended.deletedAt!.toISOString(),
      tanggalSelesai: ended.tanggalSelesai!.toISOString(),
      tim: { deletedAt: expect.any(String) },
    });
  });

  it('tim yang HANYA berisi keanggotaan berakhir: rename dan hapus tetap menghasilkan satu entri per keanggotaan', async () => {
    const { tim, unit } = await setupTimWithMembers(0);
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const ended = await removeTeamMembership(prisma, (await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id })).id);

    await repo.update(tim.id, { name: 'Tim Hanya Riwayat' });
    await repo.softDelete(tim.id);

    expect((await changesFor(tim.id, 'TIM_DIUBAH')).map((e) => e.anggotaTimId)).toEqual([ended.id]);
    expect((await changesFor(tim.id, 'TIM_DIHAPUS')).map((e) => e.anggotaTimId)).toEqual([ended.id]);
  });

  it('feed changes (pembaca publik) mengirim entri keanggotaan berakhir sebagai TIM_DIUBAH dengan state berakhir', async () => {
    const { tim, ended } = await setupWithEnded();
    const before = await readCurrentChangeCursor(prisma);

    await repo.update(tim.id, { name: 'Tim Lewat Pembaca Feed' });

    const page = await listTimMembershipChanges(prisma, {
      limit: 100,
      cursor: Buffer.from(JSON.stringify({ cursor: before.toString() }), 'utf8').toString('base64url'),
    });
    const item = page.items.find((i) => i.changeType === 'TIM_DIUBAH' && i.membership.id === ended.id);
    expect(item?.membership).toMatchObject({ deletedAt: ended.deletedAt!.toISOString(), tim: { name: 'Tim Lewat Pembaca Feed' } });
  });

  it('idempoten: hapus tim dua kali (balapan dua penghapus) tidak menggandakan TIM_DIHAPUS', async () => {
    const { tim, memberships } = await setupWithEnded();

    await repo.softDelete(tim.id);
    await repo.softDelete(tim.id);

    expect(await changesFor(tim.id, 'TIM_DIHAPUS')).toHaveLength(memberships.length + 1);
    const deletedAt = (await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } })).deletedAt;
    const state = (await changesFor(tim.id, 'TIM_DIHAPUS'))[0]!.state as { tim: { deletedAt: string } };
    expect(state.tim.deletedAt).toBe(deletedAt!.toISOString());
  });
});
