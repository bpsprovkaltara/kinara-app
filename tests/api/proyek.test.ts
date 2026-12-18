/**
 * Proyek API Tests
 *
 * Tests for Proyek CRUD operations.
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  createTestHierarchy,
  createTestPegawai,
  cleanupTestData,
} from '../utils/test-helpers';
import { CreateProyekUseCase } from '@/core/use-cases/proyek/CreateProyek';
import { ListProyekUseCase } from '@/core/use-cases/proyek/ListProyek';
import { GetProyekUseCase } from '@/core/use-cases/proyek/GetProyek';
import { UpdateProyekUseCase } from '@/core/use-cases/proyek/UpdateProyek';
import { DeleteProyekUseCase } from '@/core/use-cases/proyek/DeleteProyek';
import { PrismaProyekRepository } from '@/infrastructure/database/repositories/PrismaProyekRepository';

const prisma = new PrismaClient();
let testData: any;

describe('Proyek CRUD Operations', () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    testData = await createTestHierarchy(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  describe('CREATE - Proyek', () => {
    it('should create a new proyek successfully', async () => {
      const repository = new PrismaProyekRepository(prisma);
      const useCase = new CreateProyekUseCase(repository);

      const result = await useCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-NEW-01',
        name: 'Sistem Informasi Kinerja',
        description: 'Pengembangan sistem informasi kinerja pegawai',
        status: 'DRAFT',
        startDate: new Date('2026-02-01'),
        endDate: new Date('2026-12-31'),
      });

      expect(result.ok).toBe(true);
      expect(result.value.proyek).toBeDefined();
      expect(result.value.proyek?.code).toBe('PRJ-NEW-01');
      expect(result.value.proyek?.name).toBe('Sistem Informasi Kinerja');
      expect(result.value.proyek?.status).toBe('DRAFT');
    });

    it('should create proyek with all status types', async () => {
      const repository = new PrismaProyekRepository(prisma);
      const useCase = new CreateProyekUseCase(repository);

      const statuses = ['DRAFT', 'BERJALAN', 'SELESAI', 'DIBATALKAN'];

      for (const status of statuses) {
        const result = await useCase.execute({
          rkKetuaId: testData.rkKetua.id,
          picId: testData.pegawai.id,
          code: `PRJ-${status}`,
          name: `Proyek ${status}`,
          status: status as any,
          startDate: new Date('2026-01-01'),
          endDate: new Date('2026-12-31'),
        });

        expect(result.ok).toBe(true);
        expect(result.value.proyek?.status).toBe(status);
      }
    });

    it('should fail with invalid RK Ketua ID', async () => {
      const repository = new PrismaProyekRepository(prisma);
      const useCase = new CreateProyekUseCase(repository);

      const result = await useCase.execute({
        rkKetuaId: 'invalid-rk-ketua-id',
        picId: testData.pegawai.id,
        code: 'PRJ-INVALID',
        name: 'Invalid Proyek',
        status: 'DRAFT',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });

      expect(result.ok).toBe(false);
      expect(result.error.message).toBeDefined();
    });

    it('should fail with end date before start date', async () => {
      const repository = new PrismaProyekRepository(prisma);
      const useCase = new CreateProyekUseCase(repository);

      const result = await useCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-INVALID-DATE',
        name: 'Invalid Date Proyek',
        status: 'DRAFT',
        startDate: new Date('2026-12-31'),
        endDate: new Date('2026-01-01'), // End before start
      });

      expect(result.ok).toBe(false);
      expect(result.error.message).toContain('date');
    });
  });

  describe('READ - List Proyek', () => {
    beforeAll(async () => {
      const repository = new PrismaProyekRepository(prisma);
      const useCase = new CreateProyekUseCase(repository);

      await useCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-LIST-01',
        name: 'Proyek List 1',
        status: 'DRAFT',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });

      await useCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-LIST-02',
        name: 'Proyek List 2',
        status: 'BERJALAN',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });
    });

    it('should list all proyek for RK Ketua', async () => {
      const repository = new PrismaProyekRepository(prisma);
      const useCase = new ListProyekUseCase(repository);

      const result = await useCase.execute({
        filters: { rkKetuaId: testData.rkKetua.id },
      });

      expect(result.ok).toBe(true);
      expect(result.value.data.length).toBeGreaterThanOrEqual(2);
    });

    it('should filter proyek by PIC', async () => {
      const repository = new PrismaProyekRepository(prisma);
      const useCase = new ListProyekUseCase(repository);

      const result = await useCase.execute({
        filters: { picId: testData.pegawai.id },
      });

      expect(result.ok).toBe(true);
      result.value.data.forEach((proyek: any) => {
        expect(proyek.picId).toBe(testData.pegawai.id);
      });
    });

    it('should filter proyek by status', async () => {
      const repository = new PrismaProyekRepository(prisma);
      const useCase = new ListProyekUseCase(repository);

      const result = await useCase.execute({
        filters: {
          rkKetuaId: testData.rkKetua.id,
          status: 'BERJALAN',
        },
      });

      expect(result.ok).toBe(true);
      result.value.data.forEach((proyek: any) => {
        expect(proyek.status).toBe('BERJALAN');
      });
    });
  });

  describe('READ - Get Single Proyek', () => {
    it('should get proyek by ID with relations', async () => {
      const repository = new PrismaProyekRepository(prisma);
      const useCase = new GetProyekUseCase(repository);

      const result = await useCase.execute({ id: testData.proyek.id });

      expect(result.ok).toBe(true);
      expect(result.value.proyek).toBeDefined();
      expect(result.value.proyek?.id).toBe(testData.proyek.id);
      expect(result.value.proyek?.code).toBe(testData.proyek.code);
    });

    it('should return error for non-existent proyek', async () => {
      const repository = new PrismaProyekRepository(prisma);
      const useCase = new GetProyekUseCase(repository);

      const result = await useCase.execute({ id: 'non-existent-id' });

      expect(result.ok).toBe(false);
      expect(result.error.message).toContain('not found');
    });
  });

  describe('UPDATE - Proyek', () => {
    it('should update proyek status from DRAFT to BERJALAN', async () => {
      const repository = new PrismaProyekRepository(prisma);

      // Create draft proyek
      const createUseCase = new CreateProyekUseCase(repository);
      const created = await createUseCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-UPDATE-01',
        name: 'Update Test',
        status: 'DRAFT',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });

      // Update to BERJALAN
      const updateUseCase = new UpdateProyekUseCase(repository);
      const result = await updateUseCase.execute({
        id: created.value.proyek!.id,
        data: { status: 'BERJALAN' },
      });

      expect(result.ok).toBe(true);
      expect(result.value.proyek?.status).toBe('BERJALAN');
    });

    it('should update proyek name and description', async () => {
      const repository = new PrismaProyekRepository(prisma);

      const createUseCase = new CreateProyekUseCase(repository);
      const created = await createUseCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-UPDATE-02',
        name: 'Original Name',
        status: 'DRAFT',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });

      const updateUseCase = new UpdateProyekUseCase(repository);
      const result = await updateUseCase.execute({
        id: created.value.proyek!.id,
        data: {
          name: 'Updated Name',
          description: 'Updated description',
        },
      });

      expect(result.ok).toBe(true);
      expect(result.value.proyek?.name).toBe('Updated Name');
      expect(result.value.proyek?.description).toBe('Updated description');
    });

    it('should update proyek dates', async () => {
      const repository = new PrismaProyekRepository(prisma);

      const createUseCase = new CreateProyekUseCase(repository);
      const created = await createUseCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-UPDATE-03',
        name: 'Date Update',
        status: 'DRAFT',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });

      const newEndDate = new Date('2026-06-30');

      const updateUseCase = new UpdateProyekUseCase(repository);
      const result = await updateUseCase.execute({
        id: created.value.proyek!.id,
        data: {
          endDate: newEndDate,
        },
      });

      expect(result.ok).toBe(true);
      expect(result.value.proyek?.endDate?.toISOString()).toBe(
        newEndDate.toISOString()
      );
    });

    it('should change PIC', async () => {
      const repository = new PrismaProyekRepository(prisma);

      // Create another pegawai
      const newPegawai = await createTestPegawai(prisma, undefined, {
        unitKerjaId: testData.unitKerja.id,
        nip: '199999999999999997',
        namaLengkap: 'New PIC',
        jabatan: 'Manager',
        jenisJabatan: 'ADMINISTRATOR',
        status: 'AKTIF',
      });

      const createUseCase = new CreateProyekUseCase(repository);
      const created = await createUseCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-PIC-CHANGE',
        name: 'PIC Change Test',
        status: 'DRAFT',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });

      const updateUseCase = new UpdateProyekUseCase(repository);
      const result = await updateUseCase.execute({
        id: created.value.proyek!.id,
        data: { picId: newPegawai.id },
      });

      expect(result.ok).toBe(true);
      expect(result.value.proyek?.picId).toBe(newPegawai.id);
    });
  });

  describe('DELETE - Proyek', () => {
    it('should soft delete proyek successfully', async () => {
      const repository = new PrismaProyekRepository(prisma);

      const createUseCase = new CreateProyekUseCase(repository);
      const created = await createUseCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-DELETE-01',
        name: 'To Delete',
        status: 'DRAFT',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });

      const deleteUseCase = new DeleteProyekUseCase(repository);
      const result = await deleteUseCase.execute({ id: created.value.proyek!.id });

      expect(result.ok).toBe(true);

      // Verify soft delete
      const getUseCase = new GetProyekUseCase(repository);
      const getResult = await getUseCase.execute({ id: created.value.proyek!.id });

      expect(getResult.ok).toBe(false);
      expect(getResult.error.message).toContain('not found');
    });

    it('should cascade delete related RK Anggota', async () => {
      const repository = new PrismaProyekRepository(prisma);

      const createUseCase = new CreateProyekUseCase(repository);
      const created = await createUseCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-CASCADE-01',
        name: 'Cascade Test',
        status: 'DRAFT',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });

      // Create RK Anggota
      await prisma.rKAnggota.create({
        data: {
          proyekId: created.value.proyek!.id,
          code: 'RKA-CASCADE',
          name: 'Cascade RK',
          status: 'DRAFT',
          anggota: {
            create: {
              pegawaiId: testData.pegawai.id,
            },
          },
        },
      });

      const deleteUseCase = new DeleteProyekUseCase(repository);
      const result = await deleteUseCase.execute({ id: created.value.proyek!.id });

      expect(result.ok).toBe(true);

      // Verify RK Anggota also deleted
      const rkAnggota = await prisma.rKAnggota.findFirst({
        where: { proyekId: created.value.proyek!.id, deletedAt: null },
      });

      expect(rkAnggota).toBeNull();
    });
  });

  describe('PROYEK WORKFLOW - Status Transitions', () => {
    it('should allow typical proyek workflow', async () => {
      const repository = new PrismaProyekRepository(prisma);
      const createUseCase = new CreateProyekUseCase(repository);
      const updateUseCase = new UpdateProyekUseCase(repository);

      // Create DRAFT proyek
      const created = await createUseCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-WORKFLOW-01',
        name: 'Workflow Test',
        status: 'DRAFT',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });

      expect(created.value.proyek?.status).toBe('DRAFT');

      // Move to BERJALAN
      const berjalan = await updateUseCase.execute({
        id: created.value.proyek!.id,
        data: { status: 'BERJALAN' },
      });

      expect(berjalan.ok).toBe(true);
      expect(berjalan.value.proyek?.status).toBe('BERJALAN');

      // Mark as SELESAI
      const selesai = await updateUseCase.execute({
        id: created.value.proyek!.id,
        data: { status: 'SELESAI' },
      });

      expect(selesai.ok).toBe(true);
      expect(selesai.value.proyek?.status).toBe('SELESAI');
    });

    it('should allow cancelling proyek', async () => {
      const repository = new PrismaProyekRepository(prisma);
      const createUseCase = new CreateProyekUseCase(repository);
      const updateUseCase = new UpdateProyekUseCase(repository);

      const created = await createUseCase.execute({
        rkKetuaId: testData.rkKetua.id,
        picId: testData.pegawai.id,
        code: 'PRJ-CANCEL-01',
        name: 'Cancel Test',
        status: 'BERJALAN',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });

      const cancelled = await updateUseCase.execute({
        id: created.value.proyek!.id,
        data: { status: 'DIBATALKAN' },
      });

      expect(cancelled.ok).toBe(true);
      expect(cancelled.value.proyek?.status).toBe('DIBATALKAN');
    });
  });
});
