/**
 * Integrasi: perintah baca-saja `scripts/list-inactive-accounts.ts` lewat proses
 * aslinya. Subproses hanya boleh menyentuh DB uji `kinara_*_test`.
 */
import { afterAll, beforeAll, beforeEach, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createTestPegawai, createTestUnitKerja, createTestUser } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();
let unitKerjaId: string;

beforeAll(() => {
  expect(new URL(process.env.DATABASE_URL ?? 'postgresql://invalid/none').pathname.slice(1)).toMatch(/^kinara_[a-z0-9_]+_test$/);
});
beforeEach(async () => {
  await deleteAllTestData(prisma);
  unitKerjaId = (await createTestUnitKerja(prisma)).id;
});
afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

async function akun(nama: string, pegawai = {}, user = {}) {
  const { id } = await createTestUser(prisma, { email: `${nama}@test.id`, isActive: false, ...user });
  await createTestPegawai(prisma, id, { unitKerjaId, namaLengkap: nama, menaraPegawaiId: `m-${nama}`, ...pegawai });
}

const jalankan = async () => {
  const proc = Bun.spawn(['bun', '--no-env-file', 'scripts/list-inactive-accounts.ts'], {
    env: { PATH: process.env.PATH, DATABASE_URL: process.env.DATABASE_URL },
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { out, err, code };
};

it('menampilkan hanya akun nonaktif pegawai AKTIF/CUTI yang tertaut Menara, tanpa mengubah data', async () => {
  await akun('nonaktif-aktif');
  await akun('nonaktif-cuti', { status: 'CUTI' });
  await akun('akun-menyala', {}, { isActive: true });
  await akun('sudah-pensiun', { status: 'PENSIUN' });
  await akun('tanpa-menara', { menaraPegawaiId: null });
  await akun('pegawai-dihapus', { deletedAt: new Date() });
  await akun('akun-dihapus', {}, { deletedAt: new Date() });
  const isi = () => prisma.user.findMany({ include: { pegawai: true }, orderBy: { id: 'asc' } });
  const semula = await isi();

  const { out, err, code } = await jalankan();

  expect(err).toBe('');
  expect(code).toBe(0);
  const tampil = semula.map((user) => user.pegawai!.namaLengkap).filter((nama) => out.includes(nama)).sort();
  expect(tampil).toEqual(['nonaktif-aktif', 'nonaktif-cuti']);
  expect(await isi()).toEqual(semula);
});

it('menyebut dengan jelas bila tidak ada yang perlu ditinjau', async () => {
  expect(await jalankan()).toMatchObject({ err: '', code: 0, out: expect.stringContaining('Tidak ada akun nonaktif') });
});
