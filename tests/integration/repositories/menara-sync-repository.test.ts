/** Sinkronisasi Menara terhadap PostgreSQL sungguhan, dengan Menara tiruan. */
import { afterAll, beforeEach, describe, expect, it } from 'bun:test';
import { MenaraSyncService } from '@/application/services/menara-sync-service';
import type { MenaraPegawaiRecord } from '@/core/repositories/IMenaraSyncRepository';
import { CreateUnitKerjaUseCase } from '@/core/use-cases/unit-kerja/CreateUnitKerja';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaMenaraSyncRepository } from '@/infrastructure/database/repositories/PrismaMenaraSyncRepository';
import { PrismaUnitKerjaRepository } from '@/infrastructure/database/repositories/PrismaUnitKerjaRepository';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();
const unit = { id: 'mu-sync-1', code: '9901', kodeBps: '9901', name: 'Satker Uji' };
const unitAsing = { id: 'mu-belum-dipetakan', code: '9902', kodeBps: '9902', name: 'Satker Asing' };
const pegawai = (n: number, over: Partial<MenaraPegawaiRecord> = {}): MenaraPegawaiRecord => ({
  id: `m-sync-${n}`, nip: `19900101202001100${n}`, nipBps: null, namaLengkap: `Pegawai ${n}`, email: `sync-${n}@test.id`,
  unitKerjaId: unit.id, unitKerja: unit, jabatan: 'Statistisi', jenisJabatan: 'FUNGSIONAL', golongan: 'III/a', eselon: null,
  status: 'AKTIF', tanggalMasuk: '2020-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', deleted: false, ...over,
});

let cursor = 100;
const snapshot = (records: MenaraPegawaiRecord[]) => new MenaraSyncService(new PrismaMenaraSyncRepository(prisma), {
  getSnapshotPage: async () => ({ pegawai: records, snapshotCursor: String(cursor), nextAfterId: null, hasMore: false }),
  getChanges: async (since: string) => ({ changes: [], nextCursor: since, hasMore: false }),
} as never).runSnapshot({ dryRun: false });
const changes = (...records: MenaraPegawaiRecord[]) => {
  const events = records.map((record) => ({ cursor: String(++cursor), action: record.deleted ? 'DELETE' : 'UPSERT', pegawai: record }));
  return new MenaraSyncService(new PrismaMenaraSyncRepository(prisma), {
    getSnapshotPage: async () => { throw new Error('tidak dipakai'); },
    getChanges: async () => ({ changes: events, nextCursor: String(cursor), hasMore: false }),
  } as never).runIncremental();
};
const status = async (n: number) => (await prisma.pegawai.findUnique({ where: { menaraPegawaiId: `m-sync-${n}` } }))?.status;
const state = () => prisma.menaraSyncState.findUniqueOrThrow({ where: { id: 'menara' } });

beforeEach(async () => {
  await prisma.menaraSyncState.deleteMany();
  await deleteAllTestData(prisma);
  await prisma.unitKerja.create({ data: { name: unit.name, code: unit.code, menaraUnitKerjaId: unit.id } });
  await snapshot([pegawai(1), pegawai(2)]);
});
afterAll(async () => {
  await prisma.menaraSyncState.deleteMany();
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('sinkronisasi Menara', () => {
  it('snapshot kosong ditolak tanpa menonaktifkan siapa pun', async () => {
    await expect(snapshot([])).rejects.toMatchObject({ code: 'MENARA_EMPTY_SNAPSHOT' });
    expect([await status(1), await status(2)]).toEqual(['AKTIF', 'AKTIF']);
    expect(await state()).toMatchObject({ status: 'FAILED', lastError: 'MENARA_EMPTY_SNAPSHOT', leaseToken: null });
  });

  it('snapshot pertama menolak satker yang belum dipetakan', async () => {
    await prisma.menaraSyncState.deleteMany();
    await expect(snapshot([pegawai(3, { unitKerjaId: unitAsing.id, unitKerja: unitAsing })])).rejects.toMatchObject({ code: 'SNAPSHOT_VALIDATION_FAILED' });
  });

  it('satu pegawai bermasalah tidak menahan yang lain dan tetap tercatat sampai selesai', async () => {
    const asing = pegawai(3, { unitKerjaId: unitAsing.id, unitKerja: unitAsing });
    const result = await changes(asing, pegawai(1, { namaLengkap: 'Nama Baru' }), pegawai(2, { status: 'PENSIUN' }));
    expect(result).toMatchObject({ conflicts: 1, updated: 2, toCursor: String(cursor) });
    expect(await status(2)).toBe('PENSIUN');
    expect((await state()).conflicts).toEqual([{ menaraPegawaiId: asing.id, nip: asing.nip, code: 'MENARA_UNIT_UNMAPPED' }]);

    await changes(pegawai(1));
    expect((await state()).conflicts).toHaveLength(1);

    await prisma.unitKerja.create({ data: { name: unitAsing.name, code: unitAsing.code, menaraUnitKerjaId: unitAsing.id } });
    await snapshot([pegawai(1), pegawai(2), asing]);
    expect((await state()).conflicts).toEqual([]);
    expect(await status(3)).toBe('AKTIF');
  });

  it.each([
    ['satker belum dipetakan', { unitKerjaId: unitAsing.id, unitKerja: unitAsing }],
    ['email milik pegawai lain', { email: 'sync-2@test.id' }],
    ['NIP BPS milik pegawai lain', { nipBps: '340000002' }],
  ])('tetap mencabut akses pegawai pensiun walau %s', async (_nama, over) => {
    await changes(pegawai(2, { nipBps: '340000002' }));
    expect(await changes(pegawai(1, { status: 'PENSIUN', ...over }))).toMatchObject({ conflicts: 1, deactivated: 1 });
    expect(await status(1)).toBe('PENSIUN');
  });

  it.each([
    ['PENSIUN', 'MENARA_UNIT_UNMAPPED', { unitKerjaId: unitAsing.id, unitKerja: unitAsing }],
    ['PINDAH', 'MENARA_EMAIL_CONFLICT', { email: 'sync-2@test.id' }],
    ['NON_AKTIF', 'MENARA_NIP_BPS_CONFLICT', { nipBps: '340000002' }],
  ] as const)('mencabut kelayakan pegawai CUTI yang menjadi %s walau %s', async (statusBaru, code, over) => {
    const cuti = pegawai(1, { status: 'CUTI' });
    await changes(cuti, pegawai(2, { nipBps: '340000002' }));
    expect(await status(1)).toBe('CUTI');

    expect(await changes({ ...cuti, status: statusBaru, ...over })).toMatchObject({ conflicts: 1, deactivated: 1 });
    expect(await status(1)).toBe(statusBaru);
    expect((await state()).conflicts).toEqual([{ menaraPegawaiId: cuti.id, nip: cuti.nip, code }]);
  });

  it('mempertahankan status lokal saat record CUTI masih berkonflik', async () => {
    const cuti = pegawai(1, { status: 'CUTI', email: 'sync-2@test.id' });
    expect(await changes(cuti)).toMatchObject({ conflicts: 1, deactivated: 0 });
    expect(await status(1)).toBe('AKTIF');
  });

  it('tetap mencabut akses pegawai yang dihapus walau payload-nya masih AKTIF dan satkernya belum dipetakan', async () => {
    await changes(pegawai(1, { deleted: true, unitKerjaId: unitAsing.id, unitKerja: unitAsing }));
    expect(await status(1)).toBe('NON_AKTIF');
  });

  it('NIP BPS bekas pegawai yang dihapus menjadi konflik, bukan menghentikan sync', async () => {
    await changes(pegawai(1, { nipBps: '340000001' }));
    await changes(pegawai(1, { nipBps: '340000001', deleted: true }));
    const baru = pegawai(3, { nipBps: '340000001' });
    expect(await changes(baru, pegawai(2, { status: 'PENSIUN' }))).toMatchObject({ conflicts: 1, toCursor: String(cursor) });
    expect(await status(2)).toBe('PENSIUN');
    expect((await state()).conflicts).toEqual([{ menaraPegawaiId: baru.id, nip: baru.nip, code: 'MENARA_NIP_BPS_CONFLICT' }]);
  });

  it.each(['AKTIF', 'CUTI'] as const)('pegawai lokal %s yang belum tertaut kehilangan akses, dan konfliknya bertahan selama ia bisa masuk', async (statusLokal) => {
    const lokal = async (data: { menaraPegawaiId?: null; status?: 'AKTIF' | 'CUTI' }) => prisma.pegawai.update({ where: { nip: pegawai(1).nip }, data });
    const asing = pegawai(1, { unitKerjaId: unitAsing.id, unitKerja: unitAsing });
    await lokal({ menaraPegawaiId: null, status: statusLokal });
    await changes({ ...asing, status: statusLokal });
    await snapshot([pegawai(2)]);
    expect((await state()).conflicts).toHaveLength(1);

    await changes({ ...asing, status: 'PENSIUN' });
    expect((await prisma.pegawai.findUniqueOrThrow({ where: { nip: asing.nip } })).status).toBe('PENSIUN');
    await snapshot([pegawai(2)]);
    expect((await state()).conflicts).toEqual([]);
  });

  it('field absen mempertahankan nilai lokal, null mengosongkannya', async () => {
    const nomorHp = async () => (await prisma.pegawai.findUniqueOrThrow({ where: { menaraPegawaiId: 'm-sync-1' } })).nomorHp;
    await changes(pegawai(1, { nomorHp: '081100000001' }));
    await changes(pegawai(1, { namaLengkap: 'Nama Baru' }));
    expect(await nomorHp()).toBe('081100000001');
    await changes(pegawai(1, { nomorHp: null }));
    expect(await nomorHp()).toBeNull();
  });

  it('membuat akun aktif berperan PEGAWAI dan mempertahankan deaktivasi oleh admin', async () => {
    const akun = () => prisma.user.findUniqueOrThrow({
      where: { email: 'sync-1@test.id' },
      select: { isActive: true, pegawai: { select: { role: true, status: true } } },
    });
    expect(await akun()).toMatchObject({ isActive: true, pegawai: { role: 'PEGAWAI', status: 'AKTIF' } });
    await prisma.user.update({ where: { email: 'sync-1@test.id' }, data: { isActive: false } });
    await changes(pegawai(1, { status: 'PENSIUN' }));
    await changes(pegawai(1, { status: 'CUTI' }));
    expect(await akun()).toMatchObject({ isActive: false, pegawai: { role: 'PEGAWAI', status: 'CUTI' } });
  });

  it('menolak sync kedua selama yang pertama masih berjalan', async () => {
    const kedua: unknown[] = [];
    await new MenaraSyncService(new PrismaMenaraSyncRepository(prisma), {
      getSnapshotPage: async () => { throw new Error('tidak dipakai'); },
      getChanges: async (since: string) => {
        kedua.push(await changes(pegawai(1, { status: 'PENSIUN' })).catch((error: unknown) => error));
        return { changes: [], nextCursor: since, hasMore: false };
      },
    } as never).runIncremental();
    expect(kedua).toMatchObject([{ code: 'SYNC_ALREADY_RUNNING' }]);
    expect(await status(1)).toBe('AKTIF');
  });

  it('pegawai yang hilang dari snapshot dinonaktifkan dan konfliknya dibuang', async () => {
    await changes(pegawai(3, { unitKerjaId: unitAsing.id, unitKerja: unitAsing }));
    expect(await snapshot([pegawai(1)])).toMatchObject({ deactivated: 1 });
    expect(await status(2)).toBe('NON_AKTIF');
    expect((await state()).conflicts).toEqual([]);
  });
});

describe('satker induk', () => {
  it('menyimpan jenis dan induk, dan menolak induk yang bukan provinsi', async () => {
    const useCase = new CreateUnitKerjaUseCase(new PrismaUnitKerjaRepository(prisma));
    const provinsi = (await useCase.execute({ name: 'Prov Uji', code: '9900', jenisSatker: 'PROVINSI' })).value.unitKerja!;
    const kabkota = (await useCase.execute({ name: 'Kab Uji', code: '9911', jenisSatker: 'KABKOTA', indukId: provinsi.id })).value.unitKerja!;
    expect([kabkota.jenisSatker, kabkota.indukId]).toEqual(['KABKOTA', provinsi.id]);
    const ditolak = await useCase.execute({ name: 'Cucu', code: '9912', jenisSatker: 'KABKOTA', indukId: kabkota.id });
    expect(ditolak.ok).toBe(false);
    expect((await useCase.execute({ name: 'Prov Dua', code: '9913', jenisSatker: 'PROVINSI', indukId: provinsi.id })).ok).toBe(false);
  });
});
