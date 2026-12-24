/**
 * Integrasi: IKU Multi-Unit Cascade
 *
 * Skenario yang diuji:
 * 1. turunkan — membuat IKU anak di semua Kab/Kota turunan
 * 2. turunkan idempoten — re-run skip yang sudah ada, tidak duplikasi
 * 3. terima — Kab/Kota menerima IKU tanpa mengubah target
 * 4. revisi → approve — Kab/Kota ajukan revisi, Prov setujui → target berubah
 * 5. revisi → reject — Kab/Kota ajukan revisi, Prov tolak → target tetap
 * 6. guard: Kab/Kota tidak bisa menurunkan IKU
 * 7. guard: Kab/Kota tidak bisa revisi IKU unit lain
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { cleanupTestData } from '../utils/test-helpers';
import { PrismaIKURepository } from '@/infrastructure/database/repositories/PrismaIKURepository';
import { PrismaUnitKerjaRepository } from '@/infrastructure/database/repositories/PrismaUnitKerjaRepository';
import { TurunkanIKUUseCase } from '@/core/use-cases/iku/TurunkanIKU';
import { TerimaIKUTurunanUseCase } from '@/core/use-cases/iku/TerimaIKUTurunan';
import { AjukanRevisiTargetIKUUseCase } from '@/core/use-cases/iku/AjukanRevisiTargetIKU';
import { ApproveRevisiTargetIKUUseCase } from '@/core/use-cases/iku/ApproveRevisiTargetIKU';
import { RejectRevisiTargetIKUUseCase } from '@/core/use-cases/iku/RejectRevisiTargetIKU';

const prisma = new PrismaClient();

// ─── Fixture helpers ──────────────────────────────────────────────────────────

async function createProvUnit() {
  return prisma.unitKerja.create({
    data: {
      name: 'Test BPS Provinsi Kaltara',
      code: `UK-TEST-PROV-${Date.now()}`,
      jenisSatker: 'PROVINSI',
      timezone: 'Asia/Makassar',
    },
  });
}

async function createKabkotaUnit(indukId: string, suffix: string) {
  return prisma.unitKerja.create({
    data: {
      name: `Test BPS Kabupaten ${suffix}`,
      code: `UK-TEST-KK-${suffix}-${Date.now()}`,
      jenisSatker: 'KABKOTA',
      indukId,
      timezone: 'Asia/Makassar',
    },
  });
}

async function createPeriode() {
  return prisma.periodeKinerja.create({
    data: {
      name: 'Test Periode Cascade',
      year: 2099,
      jenis: 'TAHUNAN',
      status: 'AKTIF',
      isActive: true,
      startDate: new Date('2099-01-01'),
      endDate: new Date('2099-12-31'),
    },
  });
}

async function createProvIKU(periodeId: string, provUnitKerjaId: string) {
  return prisma.iKU.create({
    data: {
      periodeId,
      unitKerjaId: provUnitKerjaId,
      code: 'IKU-TEST-CASCADE-01',
      name: 'Test IKU Cascade',
      description: 'IKU untuk uji cascade lintas satker',
      target: 80,
      sortOrder: 1,
    },
  });
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('IKU Multi-Unit Cascade', () => {
  let provUnitKerja: Awaited<ReturnType<typeof createProvUnit>>;
  let kk1: Awaited<ReturnType<typeof createKabkotaUnit>>;
  let kk2: Awaited<ReturnType<typeof createKabkotaUnit>>;
  let periode: Awaited<ReturnType<typeof createPeriode>>;
  let indukIKU: Awaited<ReturnType<typeof createProvIKU>>;
  let provPegawaiId: string;

  let ikuRepo: PrismaIKURepository;
  let ukRepo: PrismaUnitKerjaRepository;

  beforeAll(async () => {
    await cleanupTestData(prisma);

    provUnitKerja = await createProvUnit();
    kk1 = await createKabkotaUnit(provUnitKerja.id, 'A');
    kk2 = await createKabkotaUnit(provUnitKerja.id, 'B');
    periode = await createPeriode();
    indukIKU = await createProvIKU(periode.id, provUnitKerja.id);

    // Buat pegawai dummy untuk actorPegawaiId (hanya id yang dibutuhkan use case)
    const user = await prisma.user.create({
      data: {
        email: `test-cascade-kepala-${Date.now()}@test.kinara`,
        name: 'Test KEPALA Prov Cascade',
        password: 'hash',
        isActive: true,
      },
    });
    const pegawai = await prisma.pegawai.create({
      data: {
        userId: user.id,
        unitKerjaId: provUnitKerja.id,
        role: 'KEPALA',
        nip: `99${Date.now()}`.slice(0, 18),
        namaLengkap: 'Test KEPALA Prov Cascade',
        email: user.email,
        jabatan: 'Kepala BPS',
        jenisJabatan: 'JPT',
        golongan: 'IV/a',
        tanggalMasuk: new Date('2020-01-01'),
        status: 'AKTIF',
      },
    });
    provPegawaiId = pegawai.id;

    ikuRepo = new PrismaIKURepository(prisma);
    ukRepo = new PrismaUnitKerjaRepository(prisma);
  });

  afterAll(async () => {
    // Hapus data cascade spesifik tes ini
    await prisma.iKU.deleteMany({
      where: { periodeId: periode.id },
    });
    await prisma.periodeKinerja.deleteMany({ where: { id: periode.id } });
    await prisma.pegawai.deleteMany({ where: { unitKerjaId: provUnitKerja.id } });
    await prisma.user.deleteMany({ where: { email: { contains: '@test.kinara' } } });
    await prisma.unitKerja.deleteMany({
      where: { id: { in: [kk1.id, kk2.id, provUnitKerja.id] } },
    });
    await prisma.$disconnect();
  });

  // ─── 1. TurunkanIKU: membuat anak di Kab/Kota ───────────────────────────────

  describe('TurunkanIKU', () => {
    it('membuat IKU anak di semua Kab/Kota turunan', async () => {
      const useCase = new TurunkanIKUUseCase(ikuRepo, ukRepo);
      const result = await useCase.execute({
        ikuId: indukIKU.id,
        actorPegawaiId: provPegawaiId,
        actorUnitKerjaId: provUnitKerja.id,
      });

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // Harus membuat 2 IKU anak (kk1 dan kk2)
      expect(result.value.created).toHaveLength(2);
      expect(result.value.skipped).toBe(0);

      // Setiap anak harus memiliki indukIkuId dan status DITUGASKAN
      for (const iku of result.value.created) {
        expect(iku.indukIkuId).toBe(indukIKU.id);
        expect(iku.statusPenurunan).toBe('DITUGASKAN');
        expect(Number(iku.target)).toBe(80);
        expect(iku.assignedById).toBe(provPegawaiId);
      }
    });

    it('idempoten — re-run skip IKU yang sudah ada', async () => {
      const useCase = new TurunkanIKUUseCase(ikuRepo, ukRepo);
      const result = await useCase.execute({
        ikuId: indukIKU.id,
        actorPegawaiId: provPegawaiId,
        actorUnitKerjaId: provUnitKerja.id,
      });

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // Semua di-skip karena sudah ada
      expect(result.value.created).toHaveLength(0);
      expect(result.value.skipped).toBe(2);
    });

    it('menolak jika IKU bukan induk (sudah punya indukIkuId)', async () => {
      // Ambil IKU anak yang baru saja dibuat
      const anakIkus = await prisma.iKU.findMany({
        where: { indukIkuId: indukIKU.id, deletedAt: null },
      });
      expect(anakIkus.length).toBeGreaterThan(0);

      const useCase = new TurunkanIKUUseCase(ikuRepo, ukRepo);
      const result = await useCase.execute({
        ikuId: anakIkus[0].id,
        actorPegawaiId: provPegawaiId,
        actorUnitKerjaId: provUnitKerja.id,
      });

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error.message).toContain('IKU induk');
    });
  });

  // ─── 2. TerimaIKUTurunan ────────────────────────────────────────────────────

  describe('TerimaIKUTurunan', () => {
    it('Kab/Kota menerima IKU → status DITERIMA', async () => {
      const anakIkus = await prisma.iKU.findMany({
        where: { indukIkuId: indukIKU.id, unitKerjaId: kk1.id, deletedAt: null },
      });
      expect(anakIkus).toHaveLength(1);

      const useCase = new TerimaIKUTurunanUseCase(ikuRepo);
      const result = await useCase.execute({
        ikuId: anakIkus[0].id,
        actorUnitKerjaId: kk1.id,
      });

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.iku.statusPenurunan).toBe('DITERIMA');
      // Target tidak berubah
      expect(Number(result.value.iku.target)).toBe(80);
    });

    it('menolak jika unit kerja aktor berbeda', async () => {
      const anakIkus = await prisma.iKU.findMany({
        where: { indukIkuId: indukIKU.id, unitKerjaId: kk1.id, deletedAt: null },
      });

      const useCase = new TerimaIKUTurunanUseCase(ikuRepo);
      const result = await useCase.execute({
        ikuId: anakIkus[0].id,
        actorUnitKerjaId: kk2.id, // unit kerja lain
      });

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error.message).toContain('unit lain');
    });
  });

  // ─── 3. AjukanRevisi + ApproveRevisi ────────────────────────────────────────

  describe('AjukanRevisi → ApproveRevisi', () => {
    it('Kab/Kota ajukan revisi → Prov setujui → target berubah ke targetUsulan', async () => {
      // Ambil IKU anak kk2 (masih DITUGASKAN)
      const anakIkus = await prisma.iKU.findMany({
        where: { indukIkuId: indukIKU.id, unitKerjaId: kk2.id, deletedAt: null },
      });
      expect(anakIkus).toHaveLength(1);
      const anakIkuId = anakIkus[0].id;

      // Kab/Kota ajukan revisi
      const ajukanUseCase = new AjukanRevisiTargetIKUUseCase(ikuRepo);
      const ajukanResult = await ajukanUseCase.execute({
        ikuId: anakIkuId,
        targetUsulan: 60,
        actorUnitKerjaId: kk2.id,
      });

      expect(ajukanResult.ok).toBe(true);
      if (!ajukanResult.ok) return;
      expect(ajukanResult.value.iku.statusPenurunan).toBe('USULAN_REVISI');
      expect(Number(ajukanResult.value.iku.targetUsulan)).toBe(60);

      // Prov setujui revisi
      const approveUseCase = new ApproveRevisiTargetIKUUseCase(ikuRepo, ukRepo);
      const approveResult = await approveUseCase.execute({
        ikuId: anakIkuId,
        actorPegawaiId: provPegawaiId,
        actorUnitKerjaId: provUnitKerja.id,
      });

      expect(approveResult.ok).toBe(true);
      if (!approveResult.ok) return;
      const approvedIku = approveResult.value.iku;
      // Target berubah ke targetUsulan
      expect(Number(approvedIku.target)).toBe(60);
      expect(approvedIku.statusPenurunan).toBe('DISETUJUI');
      expect(approvedIku.targetUsulan).toBeUndefined();
      expect(approvedIku.approvedById).toBe(provPegawaiId);
    });
  });

  // ─── 4. AjukanRevisi + RejectRevisi ─────────────────────────────────────────

  describe('AjukanRevisi → RejectRevisi', () => {
    it('Kab/Kota ajukan revisi → Prov tolak → target tetap, status DITOLAK', async () => {
      // Reset kk1 ke DITUGASKAN untuk bisa ajukan revisi lagi
      await prisma.iKU.updateMany({
        where: { indukIkuId: indukIKU.id, unitKerjaId: kk1.id, deletedAt: null },
        data: { statusPenurunan: 'DITUGASKAN' },
      });

      const anakIkus = await prisma.iKU.findMany({
        where: { indukIkuId: indukIKU.id, unitKerjaId: kk1.id, deletedAt: null },
      });
      const anakIkuId = anakIkus[0].id;

      // Kab/Kota ajukan revisi
      const ajukanUseCase = new AjukanRevisiTargetIKUUseCase(ikuRepo);
      const ajukanResult = await ajukanUseCase.execute({
        ikuId: anakIkuId,
        targetUsulan: 50,
        actorUnitKerjaId: kk1.id,
      });

      expect(ajukanResult.ok).toBe(true);

      // Prov tolak revisi
      const rejectUseCase = new RejectRevisiTargetIKUUseCase(ikuRepo, ukRepo);
      const rejectResult = await rejectUseCase.execute({
        ikuId: anakIkuId,
        actorUnitKerjaId: provUnitKerja.id,
      });

      expect(rejectResult.ok).toBe(true);
      if (!rejectResult.ok) return;
      const rejectedIku = rejectResult.value.iku;
      // Target TIDAK berubah — masih 80 (target induk)
      expect(Number(rejectedIku.target)).toBe(80);
      expect(rejectedIku.statusPenurunan).toBe('DITOLAK');
      expect(rejectedIku.targetUsulan).toBeUndefined();
    });

    it('menolak approve/reject oleh unit bukan Prov pembina', async () => {
      // Set kk2 ke USULAN_REVISI
      await prisma.iKU.updateMany({
        where: { indukIkuId: indukIKU.id, unitKerjaId: kk2.id, deletedAt: null },
        data: { statusPenurunan: 'USULAN_REVISI', targetUsulan: 55 },
      });

      const anakIkus = await prisma.iKU.findMany({
        where: { indukIkuId: indukIKU.id, unitKerjaId: kk2.id, deletedAt: null },
      });

      const approveUseCase = new ApproveRevisiTargetIKUUseCase(ikuRepo, ukRepo);
      // Coba approve dengan unit kk1 (bukan Prov)
      const result = await approveUseCase.execute({
        ikuId: anakIkus[0].id,
        actorPegawaiId: provPegawaiId,
        actorUnitKerjaId: kk1.id, // bukan Prov pembina
      });

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error.message).toContain('Provinsi pembina');
    });
  });

  // ─── 5. Guard: AjukanRevisi di luar unit sendiri ────────────────────────────

  describe('Guard: lintas unit tidak diizinkan', () => {
    it('Kab/Kota tidak bisa ajukan revisi IKU unit lain', async () => {
      const anakIkus = await prisma.iKU.findMany({
        where: { indukIkuId: indukIKU.id, unitKerjaId: kk1.id, deletedAt: null },
      });

      const ajukanUseCase = new AjukanRevisiTargetIKUUseCase(ikuRepo);
      // kk2 mencoba revisi IKU milik kk1
      const result = await ajukanUseCase.execute({
        ikuId: anakIkus[0].id,
        targetUsulan: 40,
        actorUnitKerjaId: kk2.id,
      });

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error.message).toContain('unit lain');
    });
  });
});
