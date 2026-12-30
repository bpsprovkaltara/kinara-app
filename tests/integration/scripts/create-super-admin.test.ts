/**
 * Integrasi: perintah akun pertama `scripts/create-super-admin.ts` (ADR 0013),
 * lewat fungsi intinya dan lewat proses aslinya. Subproses hanya boleh
 * menyentuh DB uji `kinara_*_test`.
 */
import { afterAll, beforeAll, beforeEach, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';
import { createSuperAdmin, tanggalMasukDariNip } from '../../../scripts/create-super-admin';
import { createTestPegawai, createTestUnitKerja, createTestUser } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();
const PASSWORD = 'Rahasia123!';
const aktif = { role: 'SUPER_ADMIN', status: 'AKTIF' } as const;
let seq = 0;
const nipBaru = () => `19000101${'2015031'}${String(++seq).padStart(3, '0')}`;
const emailBaru = () => `test-sa-${Date.now()}-${++seq}@example.com`;
let semula: string[] = [];
const nonaktifkanSemua = () => prisma.pegawai.updateMany({ where: { role: 'SUPER_ADMIN' }, data: { status: 'NON_AKTIF' } });

beforeAll(async () => {
  expect(new URL(process.env.DATABASE_URL ?? 'postgresql://invalid/none').pathname.slice(1)).toMatch(/^kinara_[a-z0-9_]+_test$/);
  semula = (await prisma.pegawai.findMany({ where: aktif, select: { id: true } })).map((row) => row.id);
});
beforeEach(async () => {
  await nonaktifkanSemua();
});
afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test-sa-' } } });
  await prisma.unitKerja.deleteMany({ where: { name: { startsWith: 'Test Satker Perintah' } } });
  await prisma.pegawai.updateMany({ where: { id: { in: semula } }, data: { status: 'AKTIF' } });
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

const jalankan = async (jawaban: string[]) => {
  const proc = Bun.spawn(['bun', '--no-env-file', 'scripts/create-super-admin.ts'], {
    env: { PATH: process.env.PATH, DATABASE_URL: process.env.DATABASE_URL },
    stdin: new Blob([jawaban.map((baris) => `${baris}\n`).join('')]),
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { out, err, code };
};

it('perintah membuat satker dan akun baru, lalu menolak saat dijalankan lagi', async () => {
  const [nip, email] = [nipBaru(), emailBaru()];
  // Pilihan satker hanya muncul bila sudah ada satker; angka 0 berarti buat baru.
  await createTestUnitKerja(prisma);
  const res = await jalankan([nip, 'Test Super Admin', email, '0', 'Test Satker Perintah', '9900', PASSWORD, PASSWORD]);
  expect(res.err).toBe('');
  expect(res.code).toBe(0);
  expect(res.out).toContain(email);
  expect(res.out).not.toContain(PASSWORD);

  const pegawai = await prisma.pegawai.findUniqueOrThrow({ where: { nip }, include: { user: true, unitKerja: true } });
  expect(pegawai).toMatchObject({ ...aktif, email, user: { email, isActive: true }, unitKerja: { code: '9900', jenisSatker: 'PROVINSI' } });
  expect(await new BunPasswordHasher().verify(PASSWORD, pegawai.user.password)).toBe(true);

  const lagi = await jalankan([nipBaru()]);
  expect(lagi.code).toBe(1);
  expect(lagi.err).toContain('Sudah ada Super Admin aktif');

  await prisma.pegawai.update({ where: { nip }, data: { status: 'CUTI' } });
  expect((await jalankan([nipBaru()])).err).toContain('Sudah ada Super Admin aktif');
});

it('perintah menunjuk pegawai yang NIP-nya sudah ada tanpa mengubah profilnya', async () => {
  const user = await createTestUser(prisma, { email: emailBaru(), isActive: false });
  const nip = nipBaru();
  const semulaPegawai = await createTestPegawai(prisma, user.id, { nip, role: 'PEGAWAI', status: 'NON_AKTIF' });

  const batal = await jalankan([nip, 'tidak']);
  expect(batal.code).toBe(1);
  expect((await prisma.pegawai.findUniqueOrThrow({ where: { nip } })).role).toBe('PEGAWAI');

  const res = await jalankan([nip, 'ya', PASSWORD, PASSWORD]);
  expect(res.err).toBe('');
  expect(res.code).toBe(0);
  const pegawai = await prisma.pegawai.findUniqueOrThrow({ where: { nip }, include: { user: true } });
  expect(pegawai).toMatchObject({ ...aktif, namaLengkap: semulaPegawai.namaLengkap, unitKerjaId: semulaPegawai.unitKerjaId, user: { email: user.email, isActive: true } });
  expect(await new BunPasswordHasher().verify(PASSWORD, pegawai.user.password)).toBe(true);
});

it('menolak isian tidak valid tanpa meninggalkan data', async () => {
  const unit = await createTestUnitKerja(prisma);
  const valid = { nip: nipBaru(), password: PASSWORD, nama: 'Test', email: emailBaru(), satker: { id: unit.id } };
  const dipakai = await createTestUser(prisma, { email: emailBaru() });
  const kasus: Array<[object, string]> = [
    [{ nip: '123' }, 'NIP harus 18 digit'],
    [{ password: 'lemah' }, 'Password minimal'],
    [{ email: 'bukan-email' }, 'Format email'],
    [{ email: dipakai.email.toUpperCase() }, 'Email sudah dipakai'],
    [{ nama: ' ' }, 'Nama wajib'],
    [{ satker: { nama: 'Test Satker Perintah', kodeBps: '65' } }, 'kode BPS'],
  ];
  for (const [ubah, pesan] of kasus) {
    await expect(createSuperAdmin(prisma, { ...valid, ...ubah })).rejects.toThrow(pesan);
  }
  expect(await prisma.pegawai.count({ where: { nip: valid.nip } })).toBe(0);
  const beda = await jalankan([valid.nip, 'Test', valid.email, '1', PASSWORD, 'Berbeda123!']);
  expect(beda.err).toContain('Kedua password tidak sama');
  expect(await prisma.pegawai.count({ where: { nip: valid.nip } })).toBe(0);
});

it('dua perintah bersamaan hanya membuat satu Super Admin', async () => {
  const unit = await createTestUnitKerja(prisma);
  const buat = () => createSuperAdmin(prisma, { nip: nipBaru(), password: PASSWORD, nama: 'Test', email: emailBaru(), satker: { id: unit.id } });
  const hasil = await Promise.allSettled([buat(), buat()]);
  expect(hasil.map((row) => row.status).sort()).toEqual(['fulfilled', 'rejected']);
  expect(await prisma.pegawai.count({ where: aktif })).toBe(1);
});

it('tanggal masuk dibaca dari NIP', () => {
  expect(tanggalMasukDariNip('199001012015031001').toISOString()).toBe('2015-03-01T00:00:00.000Z');
  expect(tanggalMasukDariNip('199001012023211001').toISOString()).toBe('2023-01-01T00:00:00.000Z');
});
