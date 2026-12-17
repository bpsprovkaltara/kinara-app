/**
 * Perintah satu kali pengisian catatan perubahan keanggotaan tim bagi baris
 * AnggotaTim yang belum punya entri di feed changes Sync API (issue #57,
 * AC4). Terbukti lewat titik masuk yang dipakai skrip CLI
 * (`scripts/backfill-tim-membership-changes.ts`):
 * `backfillTimMembershipChanges()`.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { addTeamMembership, removeTeamMembership } from '@/application/services/team-membership-writer';
import { recordTimMembershipChange } from '@/application/services/sync-api/tim-membership-change-writer';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { backfillTimMembershipChanges } from '@/application/services/sync-api/tim-membership-change-backfill';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { spyOnProxy } from '../../utils/bun-compat';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('backfillTimMembershipChanges (issue #57 AC4)', () => {
  it('mengisi entri bagi keanggotaan aktif dan yang sudah berakhir tanpa entri, dan tidak menyentuh yang sudah punya', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawaiTanpaEntri = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const pegawaiBerakhirTanpaEntri = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const pegawaiSudahPunyaEntri = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    // Baris lama tanpa entri changes (seperti sebelum issue #56/#57 ada).
    const aktifTanpaEntri = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawaiTanpaEntri.id, sumber: 'KIPAPP' });
    const calonBerakhir = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawaiBerakhirTanpaEntri.id, sumber: 'KIPAPP' });
    const berakhirTanpaEntri = await removeTeamMembership(prisma, calonBerakhir.id);

    // Baris yang SUDAH punya entri (jalur manual issue #56) — tidak boleh digandakan.
    const sudahPunyaEntri = await prisma.$transaction(async (tx) => {
      const created = await addTeamMembership(tx, { timId: tim.id, pegawaiId: pegawaiSudahPunyaEntri.id, sumber: 'MANUAL' });
      await recordTimMembershipChange(tx, { changeType: 'TAMBAH', membership: created });
      return created;
    });

    // Database uji dipakai lintas file integration (tidak direset antar run), jadi baris lama
    // tanpa entri dari file lain mungkin ikut terbackfill — hanya baris milik uji ini yang
    // diperiksa persis di bawah; total di sini cukup "setidaknya" ketiga baris yang disiapkan.
    const result = await backfillTimMembershipChanges(prisma);
    expect(result.inserted).toBeGreaterThanOrEqual(2);
    expect(result.skipped).toBeGreaterThanOrEqual(1);

    const entriesAktif = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: aktifTanpaEntri.id } });
    expect(entriesAktif).toHaveLength(1);
    expect(entriesAktif[0].changeType).toBe('TAMBAH');
    expect(entriesAktif[0].state).toMatchObject({ deletedAt: null });

    const entriesBerakhir = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: berakhirTanpaEntri.id } });
    expect(entriesBerakhir).toHaveLength(1);
    expect(entriesBerakhir[0].changeType).toBe('KELUAR');
    expect(entriesBerakhir[0].state).toMatchObject({ deletedAt: expect.any(String) });

    const entriesSudahAda = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: sudahPunyaEntri.id } });
    expect(entriesSudahAda).toHaveLength(1); // tidak digandakan oleh backfill
  });

  it('aman dijalankan ulang: run kedua tidak menambah entri baru', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'KIPAPP' });

    const first = await backfillTimMembershipChanges(prisma);
    expect(first.inserted).toBeGreaterThanOrEqual(1);

    const second = await backfillTimMembershipChanges(prisma);
    expect(second.inserted).toBe(0);

    const entries = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: membership.id } });
    expect(entries).toHaveLength(1);
  });

  it('tidak menulis entri basi: baris yang KELUAR setelah scan awal (sebelum transaksi per-baris berjalan) dicatat sesuai keadaan TERKINI (review P1)', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'KIPAPP' });

    // Simulasikan balapan nyata: scan awal (`anggotaTim.findMany`) melihat baris masih AKTIF,
    // tapi SETELAH scan itu kembali (sebelum transaksi per-baris backfill berjalan untuk baris
    // ini), proses normal lain meng-KELUARkan anggota ini dan COMMIT. Backfill yang benar harus
    // membaca ULANG keadaan TERKINI di dalam transaksi per-baris (bukan memakai hasil scan yang
    // sudah basi) sehingga entri yang ditulis adalah KELUAR, bukan TAMBAH basi.
    const original = prisma.anggotaTim.findMany.bind(prisma.anggotaTim);
    // spyOnProxy: vi.spyOn Bun 1.4 tidak terpasang pada delegate model Prisma (tests/utils/bun-compat.ts).
    const spy = spyOnProxy(prisma.anggotaTim, 'findMany')
      .mockImplementationOnce(async (...args: unknown[]) => {
        const rows = await (original as (...a: unknown[]) => Promise<unknown>)(...args);
        await removeTeamMembership(prisma, membership.id);
        return rows;
      });

    const result = await backfillTimMembershipChanges(prisma);
    spy.mockRestore();
    expect(result.inserted).toBeGreaterThanOrEqual(1);

    const entries = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: membership.id } });
    expect(entries).toHaveLength(1);
    expect(entries[0].changeType).toBe('KELUAR');
    expect(entries[0].state).toMatchObject({ deletedAt: expect.any(String) });
  });

  it('tidak menggandakan entri saat dua proses backfill konkuren memproses baris yang sama (review P1)', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'KIPAPP' });

    // Dua koneksi database terpisah (dua proses backfill konkuren nyata, bukan simulasi) —
    // `anggotaTimId` BUKAN unique di `sync_tim_membership_change`, jadi pengecekan "sudah
    // punya entri" tanpa row lock membership bisa dilewati bersamaan oleh keduanya.
    const prismaA = new PrismaClient();
    const prismaB = new PrismaClient();
    try {
      const [resultA, resultB] = await Promise.all([
        backfillTimMembershipChanges(prismaA),
        backfillTimMembershipChanges(prismaB),
      ]);
      expect(resultA.inserted + resultB.inserted).toBeGreaterThanOrEqual(1);

      const entries = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: membership.id } });
      expect(entries).toHaveLength(1);
    } finally {
      await prismaA.$disconnect();
      await prismaB.$disconnect();
    }
  });
});

describe('backfillTimMembershipChanges: tim yang sudah terhapus sebelum feed mencatatnya (issue #58)', () => {
  /** Tim terhapus LAMA: dihapus langsung lewat Prisma (sebelum TIM_DIHAPUS ada), keanggotaan tanpa entri changes. */
  async function setupLegacyDeletedTim() {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawaiAktif1 = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const pegawaiAktif2 = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const pegawaiKeluar = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const aktif1 = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawaiAktif1.id, sumber: 'KIPAPP' });
    const aktif2 = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawaiAktif2.id, sumber: 'KIPAPP' });
    const calonKeluar = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawaiKeluar.id, sumber: 'KIPAPP' });
    const keluar = await removeTeamMembership(prisma, calonKeluar.id);
    await prisma.tim.update({ where: { id: tim.id }, data: { deletedAt: new Date() } });
    return { tim, aktif1, aktif2, keluar };
  }

  const typesFor = async (anggotaTimId: string) =>
    (await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId }, orderBy: { cursor: 'asc' } })).map((e) => e.changeType);

  it('preflight menghitung tanpa menulis; apply menulis TAMBAH/KELUAR lalu TIM_DIHAPUS untuk SEMUA keanggotaan (aktif dan berakhir)', async () => {
    const { tim, aktif1, aktif2, keluar } = await setupLegacyDeletedTim();

    const preflight = await backfillTimMembershipChanges(prisma, { dryRun: true });
    expect(preflight.timDihapus).toBeGreaterThanOrEqual(3);
    expect(await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } })).toBe(0);

    await backfillTimMembershipChanges(prisma);

    expect(await typesFor(aktif1.id)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
    expect(await typesFor(aktif2.id)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
    expect(await typesFor(keluar.id)).toEqual(['KELUAR', 'TIM_DIHAPUS']);
    const last = (await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: aktif1.id }, orderBy: { cursor: 'desc' }, take: 1 }))[0]!;
    expect(last.state).toMatchObject({ tim: { id: tim.id, deletedAt: expect.any(String) } });
  });

  it('aman dijalankan ulang: run kedua tidak menambah TIM_DIHAPUS', async () => {
    const { aktif1, aktif2 } = await setupLegacyDeletedTim();

    await backfillTimMembershipChanges(prisma);
    const again = await backfillTimMembershipChanges(prisma);

    expect(again.timDihapus).toBe(0);
    expect(await typesFor(aktif1.id)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
    expect(await typesFor(aktif2.id)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
  });

  it('tim yang tidak terhapus tidak mendapat TIM_DIHAPUS', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'KIPAPP' });

    await backfillTimMembershipChanges(prisma);

    expect(await typesFor(membership.id)).toEqual(['TAMBAH']);
  });

  it('keanggotaan berakhir pada tim terhapus: TIM_DIHAPUS membawa keadaan berakhirnya apa adanya, berkursor lebih besar dari KELUAR', async () => {
    const { tim, keluar } = await setupLegacyDeletedTim();

    await backfillTimMembershipChanges(prisma);

    const entries = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: keluar.id }, orderBy: { cursor: 'asc' } });
    expect(entries.map((e) => e.changeType)).toEqual(['KELUAR', 'TIM_DIHAPUS']);
    expect(entries[0]!.cursor < entries[1]!.cursor).toBe(true);
    expect(entries[1]!.state).toMatchObject({
      deletedAt: keluar.deletedAt!.toISOString(),
      tanggalSelesai: keluar.tanggalSelesai!.toISOString(),
      tim: { id: tim.id, deletedAt: expect.any(String) },
    });
  });

  it('tim terhapus yang hanya berisi keanggotaan berakhir tetap diisi, dan dry-run menghitungnya', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const calon = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'KIPAPP' });
    const keluar = await removeTeamMembership(prisma, calon.id);
    await prisma.tim.update({ where: { id: tim.id }, data: { deletedAt: new Date() } });

    const preflight = await backfillTimMembershipChanges(prisma, { dryRun: true });
    expect(preflight.timDihapus).toBeGreaterThanOrEqual(1);
    expect(await typesFor(keluar.id)).toEqual([]);

    await backfillTimMembershipChanges(prisma);
    expect(await typesFor(keluar.id)).toEqual(['KELUAR', 'TIM_DIHAPUS']);
  });

  it('tim terhapus lewat jalur normal dengan penanda SEBAGIAN: hanya keanggotaan yang belum bertanda dilengkapi, yang sudah bertanda tidak digandakan', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawaiAktif = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const pegawaiKeluar = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const aktif = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawaiAktif.id });
    const calon = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawaiKeluar.id });
    const keluar = await removeTeamMembership(prisma, calon.id);
    await backfillTimMembershipChanges(prisma);
    await new PrismaTimRepository(prisma).softDelete(tim.id);
    // Hapus tim normal menandai SEMUA keanggotaan; hilangkan penanda keanggotaan berakhir supaya keadaan
    // awal benar-benar sebagian (aktif bertanda, berakhir belum) — tanpa ini uji tidak menguji backfill.
    await prisma.syncTimMembershipChange.deleteMany({ where: { anggotaTimId: keluar.id, changeType: 'TIM_DIHAPUS' } });
    expect(await typesFor(aktif.id)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
    expect(await typesFor(keluar.id)).toEqual(['KELUAR']);

    const preflight = await backfillTimMembershipChanges(prisma, { dryRun: true });
    expect(preflight.timDihapus).toBeGreaterThanOrEqual(1);
    expect(await typesFor(keluar.id)).toEqual(['KELUAR']);

    const result = await backfillTimMembershipChanges(prisma);

    expect(result.timDihapus).toBeGreaterThanOrEqual(1);
    expect(await typesFor(aktif.id)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
    expect(await typesFor(keluar.id)).toEqual(['KELUAR', 'TIM_DIHAPUS']);

    const again = await backfillTimMembershipChanges(prisma);
    expect(again.timDihapus).toBe(0);
    expect(await typesFor(keluar.id)).toEqual(['KELUAR', 'TIM_DIHAPUS']);
  });

  it('tim terhapus lewat jalur normal dengan SEMUA keanggotaan sudah bertanda: backfill tidak menulis apa pun', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawaiAktif = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const pegawaiKeluar = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const aktif = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawaiAktif.id });
    const calon = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawaiKeluar.id });
    const keluar = await removeTeamMembership(prisma, calon.id);
    await backfillTimMembershipChanges(prisma);
    await new PrismaTimRepository(prisma).softDelete(tim.id);

    const result = await backfillTimMembershipChanges(prisma);

    expect(result.timDihapus).toBe(0);
    expect(await typesFor(aktif.id)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
    expect(await typesFor(keluar.id)).toEqual(['KELUAR', 'TIM_DIHAPUS']);
  });

  it('dua proses backfill konkuren tidak menggandakan TIM_DIHAPUS', async () => {
    const { aktif1 } = await setupLegacyDeletedTim();
    const prismaA = new PrismaClient();
    const prismaB = new PrismaClient();
    try {
      await Promise.all([backfillTimMembershipChanges(prismaA), backfillTimMembershipChanges(prismaB)]);
      expect(await typesFor(aktif1.id)).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
    } finally {
      await prismaA.$disconnect();
      await prismaB.$disconnect();
    }
  });
});
