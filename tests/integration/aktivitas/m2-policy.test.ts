/**
 * Integration M2: policy akses aktivitas belum tertaut terhadap keanggotaan tim nyata.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  evaluateAktivitasAccessPolicy,
  evaluateAktivitasQuickStatusAccess,
} from '@/application/policies/access-aktivitas-policy';
import { cleanupTestData } from '../../utils/test-helpers';
import { createM2Base, createM2Pegawai, createM2Tim, type M2Pegawai } from './m2-fixture';

const prisma = new PrismaClient();
let owner: M2Pegawai;
let ketua: M2Pegawai;
let ketuaLain: M2Pegawai;
let ketuaTimDihapus: M2Pegawai;
let ketuaKeanggotaanPemilikDihapus: M2Pegawai;
let ketuaDicopot: M2Pegawai;
let pegawaiLain: M2Pegawai;
let admin: M2Pegawai;
let aktivitasId: string;

beforeAll(async () => {
  await cleanupTestData(prisma);
  const { unitKerja, periode } = await createM2Base(prisma);
  [owner, ketua, ketuaLain, ketuaTimDihapus, ketuaKeanggotaanPemilikDihapus, ketuaDicopot, pegawaiLain] =
    await Promise.all(Array.from({ length: 7 }, () => createM2Pegawai(prisma, unitKerja)));
  admin = await createM2Pegawai(prisma, unitKerja, 'KEPALA');

  // Tim aktif: pemilik anggota, ketua aktif.
  await createM2Tim(prisma, unitKerja.id, periode.id, [{ pegawaiId: owner.id }, { pegawaiId: ketua.id, isKetua: true }]);
  // Tim lain tanpa pemilik.
  await createM2Tim(prisma, unitKerja.id, periode.id, [{ pegawaiId: ketuaLain.id, isKetua: true }]);
  // Tim yang di-soft-delete.
  const timDihapus = await createM2Tim(prisma, unitKerja.id, periode.id, [
    { pegawaiId: owner.id },
    { pegawaiId: ketuaTimDihapus.id, isKetua: true },
  ]);
  await prisma.tim.update({ where: { id: timDihapus.id }, data: { deletedAt: new Date() } });
  // Keanggotaan pemilik di-soft-delete.
  const timKeanggotaan = await createM2Tim(prisma, unitKerja.id, periode.id, [
    { pegawaiId: owner.id },
    { pegawaiId: ketuaKeanggotaanPemilikDihapus.id, isKetua: true },
  ]);
  await prisma.anggotaTim.updateMany({
    where: { timId: timKeanggotaan.id, pegawaiId: owner.id },
    data: { tanggalSelesai: new Date(), deletedAt: new Date() },
  });
  // Keanggotaan ketua di-soft-delete.
  const timKetuaDicopot = await createM2Tim(prisma, unitKerja.id, periode.id, [
    { pegawaiId: owner.id },
    { pegawaiId: ketuaDicopot.id, isKetua: true },
  ]);
  await prisma.anggotaTim.updateMany({
    where: { timId: timKetuaDicopot.id, pegawaiId: ketuaDicopot.id },
    data: { tanggalSelesai: new Date(), deletedAt: new Date() },
  });

  aktivitasId = (
    await prisma.aktivitas.create({ data: { pegawaiId: owner.id, code: 'CTT-0001', name: 'Catatan Test M2 policy' } })
  ).id;
});

afterAll(async () => {
  await cleanupTestData(prisma);
  await prisma.$disconnect();
});

describe('Policy aktivitas belum tertaut (kinara_test)', () => {
  it.each([
    ['pemilik', () => owner, true],
    ['ketua tim pemilik', () => ketua, true],
    ['admin', () => admin, true],
    ['ketua tim lain', () => ketuaLain, false],
    ['ketua tim yang di-soft-delete', () => ketuaTimDihapus, false],
    ['ketua tim tempat keanggotaan pemilik di-soft-delete', () => ketuaKeanggotaanPemilikDihapus, false],
    ['ketua yang keanggotaannya di-soft-delete', () => ketuaDicopot, false],
    ['pegawai lain', () => pegawaiLain, false],
  ])('%s → allowed=%s', async (_label, actor, expected) => {
    const decision = await evaluateAktivitasAccessPolicy(prisma, actor().id, aktivitasId);
    expect(decision.allowed).toBe(expected);
  });

  it('quick status hanya pemilik yang AKTIF atau CUTI', async () => {
    expect((await evaluateAktivitasQuickStatusAccess(prisma, owner.id, aktivitasId)).allowed).toBe(true);
    expect((await evaluateAktivitasQuickStatusAccess(prisma, ketua.id, aktivitasId)).allowed).toBe(false);
    expect((await evaluateAktivitasQuickStatusAccess(prisma, admin.id, aktivitasId)).allowed).toBe(false);

    await prisma.pegawai.update({ where: { id: owner.id }, data: { status: 'CUTI' } });
    expect((await evaluateAktivitasQuickStatusAccess(prisma, owner.id, aktivitasId)).allowed).toBe(true);

    await prisma.pegawai.update({ where: { id: owner.id }, data: { status: 'NON_AKTIF' } });
    expect((await evaluateAktivitasQuickStatusAccess(prisma, owner.id, aktivitasId)).allowed).toBe(false);
    await prisma.pegawai.update({ where: { id: owner.id }, data: { status: 'AKTIF' } });
  });
});
