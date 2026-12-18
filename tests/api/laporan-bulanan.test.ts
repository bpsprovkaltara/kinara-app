/**
 * Laporan Bulanan Tests
 *
 * Uji generate TIM & PEGAWAI, idempotent regenerate, soft delete,
 * dan kebenaran agregasi done/total.
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  createTestHierarchy,
  cleanupTestData,
  cleanupLaporanBulananTestData,
} from '../utils/test-helpers';
import { PrismaLaporanBulananRepository } from '@/infrastructure/database/repositories/PrismaLaporanBulananRepository';
import { GenerateLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/GenerateLaporanBulanan';
import { ListLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/ListLaporanBulanan';
import { GetLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/GetLaporanBulanan';
import { DeleteLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/DeleteLaporanBulanan';

const prisma = new PrismaClient();
let testData: any;

const TAHUN = 2026;
const BULAN = 6;

describe('Laporan Bulanan', () => {
  beforeAll(async () => {
    await cleanupLaporanBulananTestData(prisma);
    await cleanupTestData(prisma);
    testData = await createTestHierarchy(prisma);

    // Buat RK Anggota + anggota + aktivitas untuk uji agregasi
    const rkAnggota = await prisma.rKAnggota.create({
      data: {
        proyekId: testData.proyek.id,
        code: 'RKA-TEST-01',
        name: 'Test RK Anggota',
        status: 'DRAFT',
      },
    });
    await prisma.anggotaRKAnggota.create({
      data: { rkAnggotaId: rkAnggota.id, pegawaiId: testData.pegawai.id },
    });

    // 3 aktivitas: 2 DONE + 1 TODO
    await prisma.aktivitas.createMany({
      data: [
        {
          rkAnggotaId: rkAnggota.id,
          code: 'AKT-TEST-01',
          name: 'Test Aktivitas 1',
          status: 'DONE',
          dueDate: new Date(`${TAHUN}-${String(BULAN).padStart(2, '0')}-15`),
          completedAt: new Date(`${TAHUN}-${String(BULAN).padStart(2, '0')}-14`),
        },
        {
          rkAnggotaId: rkAnggota.id,
          code: 'AKT-TEST-02',
          name: 'Test Aktivitas 2',
          status: 'DONE',
          dueDate: new Date(`${TAHUN}-${String(BULAN).padStart(2, '0')}-20`),
          completedAt: new Date(`${TAHUN}-${String(BULAN).padStart(2, '0')}-18`),
        },
        {
          rkAnggotaId: rkAnggota.id,
          code: 'AKT-TEST-03',
          name: 'Test Aktivitas 3',
          status: 'TODO',
          dueDate: new Date(`${TAHUN}-${String(BULAN).padStart(2, '0')}-30`),
        },
      ],
    });
  });

  afterAll(async () => {
    await cleanupLaporanBulananTestData(prisma);
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  describe('Generate — scope TIM', () => {
    it('harus berhasil generate laporan untuk tim', async () => {
      const repo = new PrismaLaporanBulananRepository(prisma);
      const useCase = new GenerateLaporanBulananUseCase(repo, prisma);

      const result = await useCase.execute({
        scope: 'TIM',
        timId: testData.tim.id,
        tahun: TAHUN,
        bulan: BULAN,
      });

      expect(result.ok).toBe(true);
      expect(result.value.laporan).toBeDefined();
      expect(result.value.laporan?.scope).toBe('TIM');
      expect(result.value.laporan?.timId).toBe(testData.tim.id);
      expect(result.value.laporan?.tahun).toBe(TAHUN);
      expect(result.value.laporan?.bulan).toBe(BULAN);
      expect(result.value.laporan?.judul).toContain(TAHUN.toString());
    });

    it('harus memiliki total 3 aktivitas dan 2 selesai', async () => {
      const repo = new PrismaLaporanBulananRepository(prisma);
      const useCase = new GenerateLaporanBulananUseCase(repo, prisma);

      const result = await useCase.execute({
        scope: 'TIM',
        timId: testData.tim.id,
        tahun: TAHUN,
        bulan: BULAN,
      });

      expect(result.ok).toBe(true);
      // Karena idempotent, ini akan memperbarui laporan yang sudah ada
      expect(result.value.laporan?.totalAktivitas).toBe(3);
      expect(result.value.laporan?.aktivitasSelesai).toBe(2);
      expect(result.value.laporan?.persenPenyelesaian).toBeCloseTo(66.67, 0);
    });
  });

  describe('Generate — scope PEGAWAI', () => {
    it('harus berhasil generate laporan untuk pegawai', async () => {
      const repo = new PrismaLaporanBulananRepository(prisma);
      const useCase = new GenerateLaporanBulananUseCase(repo, prisma);

      const result = await useCase.execute({
        scope: 'PEGAWAI',
        pegawaiId: testData.pegawai.id,
        tahun: TAHUN,
        bulan: BULAN,
      });

      expect(result.ok).toBe(true);
      expect(result.value.laporan?.scope).toBe('PEGAWAI');
      expect(result.value.laporan?.pegawaiId).toBe(testData.pegawai.id);
    });

    it('harus memuat aktivitas milik pegawai dengan benar', async () => {
      const repo = new PrismaLaporanBulananRepository(prisma);
      const useCase = new GenerateLaporanBulananUseCase(repo, prisma);

      const result = await useCase.execute({
        scope: 'PEGAWAI',
        pegawaiId: testData.pegawai.id,
        tahun: TAHUN,
        bulan: BULAN,
      });

      expect(result.ok).toBe(true);
      expect(result.value.laporan?.totalAktivitas).toBe(3);
      expect(result.value.laporan?.aktivitasSelesai).toBe(2);
    });
  });

  describe('Idempotent regenerate', () => {
    it('generate ulang tidak menduplikat laporan TIM', async () => {
      const repo = new PrismaLaporanBulananRepository(prisma);
      const useCase = new GenerateLaporanBulananUseCase(repo, prisma);
      const listUseCase = new ListLaporanBulananUseCase(repo);

      // Generate kedua kali
      await useCase.execute({
        scope: 'TIM',
        timId: testData.tim.id,
        tahun: TAHUN,
        bulan: BULAN,
      });

      // Cek tidak duplikat
      const listResult = await listUseCase.execute({
        scope: 'TIM',
        timId: testData.tim.id,
        tahun: TAHUN,
        bulan: BULAN,
      });

      expect(listResult.ok).toBe(true);
      expect(listResult.value.total).toBe(1); // Hanya 1 laporan
    });

    it('generate ulang tidak menduplikat laporan PEGAWAI', async () => {
      const repo = new PrismaLaporanBulananRepository(prisma);
      const useCase = new GenerateLaporanBulananUseCase(repo, prisma);
      const listUseCase = new ListLaporanBulananUseCase(repo);

      // Generate kedua kali
      await useCase.execute({
        scope: 'PEGAWAI',
        pegawaiId: testData.pegawai.id,
        tahun: TAHUN,
        bulan: BULAN,
      });

      const listResult = await listUseCase.execute({
        scope: 'PEGAWAI',
        pegawaiId: testData.pegawai.id,
        tahun: TAHUN,
        bulan: BULAN,
      });

      expect(listResult.ok).toBe(true);
      expect(listResult.value.total).toBe(1);
    });
  });

  describe('Soft delete', () => {
    it('soft delete harus berhasil dan laporan tidak muncul di list', async () => {
      const repo = new PrismaLaporanBulananRepository(prisma);
      const generateUseCase = new GenerateLaporanBulananUseCase(repo, prisma);
      const deleteUseCase = new DeleteLaporanBulananUseCase(repo);
      const getUseCase = new GetLaporanBulananUseCase(repo);

      // Generate laporan untuk bulan lain agar tidak mempengaruhi test lain
      const generateResult = await generateUseCase.execute({
        scope: 'TIM',
        timId: testData.tim.id,
        tahun: TAHUN,
        bulan: 5, // Bulan Mei (berbeda dari BULAN=6)
      });
      expect(generateResult.ok).toBe(true);
      const laporanId = generateResult.value.laporan!.id;

      // Hapus
      const deleteResult = await deleteUseCase.execute(laporanId);
      expect(deleteResult.ok).toBe(true);

      // Tidak ditemukan lagi
      const getResult = await getUseCase.execute(laporanId);
      expect(getResult.ok).toBe(false);
    });
  });

  describe('Get detail', () => {
    it('harus memuat snapshot laporan dengan lengkap', async () => {
      const repo = new PrismaLaporanBulananRepository(prisma);
      const generateUseCase = new GenerateLaporanBulananUseCase(repo, prisma);
      const getUseCase = new GetLaporanBulananUseCase(repo);

      const generateResult = await generateUseCase.execute({
        scope: 'TIM',
        timId: testData.tim.id,
        tahun: TAHUN,
        bulan: BULAN,
      });
      expect(generateResult.ok).toBe(true);

      const getResult = await getUseCase.execute(generateResult.value.laporan!.id);
      expect(getResult.ok).toBe(true);
      expect(getResult.value.laporan?.snapshot).toBeDefined();
      expect(typeof getResult.value.laporan?.snapshot).toBe('object');
    });
  });

  describe('Validasi input', () => {
    it('harus gagal jika scope TIM tanpa timId', async () => {
      const repo = new PrismaLaporanBulananRepository(prisma);
      const useCase = new GenerateLaporanBulananUseCase(repo, prisma);

      const result = await useCase.execute({
        scope: 'TIM',
        timId: null,
        tahun: TAHUN,
        bulan: BULAN,
      });

      expect(result.ok).toBe(false);
      expect(result.error.message).toContain('timId');
    });

    it('harus gagal jika bulan di luar range 1-12', async () => {
      const repo = new PrismaLaporanBulananRepository(prisma);
      const useCase = new GenerateLaporanBulananUseCase(repo, prisma);

      const result = await useCase.execute({
        scope: 'TIM',
        timId: testData.tim.id,
        tahun: TAHUN,
        bulan: 13,
      });

      expect(result.ok).toBe(false);
    });
  });
});
