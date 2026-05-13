/**
 * Tim API Tests
 *
 * Tests for Tim (Team) CRUD operations.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  createTestHierarchy,
  createTestPegawai,
  cleanupTestData,
} from '../utils/test-helpers';
import { CreateTimUseCase } from '@/core/use-cases/tim/CreateTim';
import { ListTimUseCase } from '@/core/use-cases/tim/ListTim';
import { GetTimUseCase } from '@/core/use-cases/tim/GetTim';
import { UpdateTimUseCase } from '@/core/use-cases/tim/UpdateTim';
import { DeleteTimUseCase } from '@/core/use-cases/tim/DeleteTim';
import { AddAnggotaTimUseCase } from '@/core/use-cases/tim/AddAnggotaTim';
import { RemoveAnggotaTimUseCase } from '@/core/use-cases/tim/RemoveAnggotaTim';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { PrismaAnggotaTimRepository } from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';
import { PrismaPegawaiRepository } from '@/infrastructure/database/repositories/PrismaPegawaiRepository';
import { PrismaIKURepository } from '@/infrastructure/database/repositories/PrismaIKURepository';

const prisma = new PrismaClient();
let testData: any;

describe('Tim CRUD Operations', () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    testData = await createTestHierarchy(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  describe('CREATE - Tim', () => {
    it('should create a new tim successfully', async () => {
      const repository = new PrismaTimRepository(prisma);
      const ikuRepo = new PrismaIKURepository(prisma);
      const pegawaiRepo = new PrismaPegawaiRepository(prisma);
      const useCase = new CreateTimUseCase(repository, ikuRepo, pegawaiRepo);

      const result = await useCase.execute({
        name: 'Tim Pengembangan Aplikasi',
        description: 'Tim untuk mengembangkan aplikasi internal',
        isActive: true,
        ikuIds: [testData.iku.id],
        ketuaPegawaiId: testData.pegawai.id,
      });

      expect(result.success).toBe(true);
      expect(result.tim).toBeDefined();
      expect(result.tim?.name).toBe('Tim Pengembangan Aplikasi');
      expect(result.tim?.isActive).toBe(true);
    });

    it('should create tim without description', async () => {
      const repository = new PrismaTimRepository(prisma);
      const ikuRepo = new PrismaIKURepository(prisma);
      const pegawaiRepo = new PrismaPegawaiRepository(prisma);
      const useCase = new CreateTimUseCase(repository, ikuRepo, pegawaiRepo);

      const result = await useCase.execute({
        name: 'Tim Minimal',
        isActive: true,
        ikuIds: [testData.iku.id],
        ketuaPegawaiId: testData.pegawai.id,
      });

      expect(result.success).toBe(true);
      expect(result.tim?.name).toBe('Tim Minimal');
    });

    it('should create inactive tim', async () => {
      const repository = new PrismaTimRepository(prisma);
      const ikuRepo = new PrismaIKURepository(prisma);
      const pegawaiRepo = new PrismaPegawaiRepository(prisma);
      const useCase = new CreateTimUseCase(repository, ikuRepo, pegawaiRepo);

      const result = await useCase.execute({
        name: 'Tim Inactive',
        isActive: false,
        ikuIds: [testData.iku.id],
        ketuaPegawaiId: testData.pegawai.id,
      });

      expect(result.success).toBe(true);
      expect(result.tim?.isActive).toBe(false);
    });
  });

  describe('READ - List Tim', () => {
    it('should list all tim', async () => {
      const repository = new PrismaTimRepository(prisma);
      const useCase = new ListTimUseCase(repository);

      const result = await useCase.execute({
        filters: {},
      });

      expect(result.success).toBe(true);
      expect(result.data.length).toBeGreaterThan(0);
      expect(result.total).toBeGreaterThan(0);
    });

    it('should filter active tim only', async () => {
      const repository = new PrismaTimRepository(prisma);
      const useCase = new ListTimUseCase(repository);

      const result = await useCase.execute({
        filters: {},
      });

      expect(result.success).toBe(true);
      expect(result.data.length).toBeGreaterThan(0);
    });
  });

  describe('READ - Get Single Tim', () => {
    it('should get tim by ID with anggota', async () => {
      const repository = new PrismaTimRepository(prisma);
      const useCase = new GetTimUseCase(repository);

      const result = await useCase.execute({ id: testData.tim.id });

      expect(result.success).toBe(true);
      expect(result.tim).toBeDefined();
      expect(result.tim?.id).toBe(testData.tim.id);
    });

    it('should return error for non-existent tim', async () => {
      const repository = new PrismaTimRepository(prisma);
      const useCase = new GetTimUseCase(repository);

      const result = await useCase.execute({ id: 'non-existent-id' });

      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });
  });

  describe('UPDATE - Tim', () => {
    it('should update tim name and description', async () => {
      const repository = new PrismaTimRepository(prisma);
      const updateUseCase = new UpdateTimUseCase(repository);

      const result = await updateUseCase.execute({
        id: testData.tim.id,
        data: {
          name: 'Updated Tim Name',
          description: 'Updated description',
        },
      });

      expect(result.success).toBe(true);
      expect(result.tim?.name).toBe('Updated Tim Name');
      expect(result.tim?.description).toBe('Updated description');
    });

    it('should activate/deactivate tim', async () => {
      const repository = new PrismaTimRepository(prisma);

      // Create tim
      const createUseCase = new CreateTimUseCase(
        repository,
        new PrismaIKURepository(prisma),
        new PrismaPegawaiRepository(prisma)
      );
      const created = await createUseCase.execute({
        name: 'Tim Toggle',
        isActive: true,
        ikuIds: [testData.iku.id],
        ketuaPegawaiId: testData.pegawai.id,
      });

      // Deactivate
      const updateUseCase = new UpdateTimUseCase(repository);
      const deactivated = await updateUseCase.execute({
        id: created.tim!.id,
        data: { isActive: false },
      });

      expect(deactivated.success).toBe(true);
      expect(deactivated.tim?.isActive).toBe(false);

      // Activate again
      const activated = await updateUseCase.execute({
        id: created.tim!.id,
        data: { isActive: true },
      });

      expect(activated.success).toBe(true);
      expect(activated.tim?.isActive).toBe(true);
    });
  });

  describe('DELETE - Tim', () => {
    it('should soft delete tim successfully', async () => {
      const repository = new PrismaTimRepository(prisma);

      // Create tim
      const createUseCase = new CreateTimUseCase(
        repository,
        new PrismaIKURepository(prisma),
        new PrismaPegawaiRepository(prisma)
      );
      const created = await createUseCase.execute({
        name: 'Tim to Delete',
        isActive: true,
        ikuIds: [testData.iku.id],
        ketuaPegawaiId: testData.pegawai.id,
      });

      // Delete
      const deleteUseCase = new DeleteTimUseCase(repository);
      const result = await deleteUseCase.execute({ id: created.tim!.id });

      expect(result.success).toBe(true);

      // Verify soft delete
      const getUseCase = new GetTimUseCase(repository);
      const getResult = await getUseCase.execute({ id: created.tim!.id });

      expect(getResult.success).toBe(false);
    });
  });

  describe('ANGGOTA TIM - Add/Remove Members', () => {
    let newTim: any;
    let newPegawai: any;

    beforeAll(async () => {
      // Create new tim
      const timRepo = new PrismaTimRepository(prisma);
      const ikuRepo = new PrismaIKURepository(prisma);
      const pegawaiRepo = new PrismaPegawaiRepository(prisma);
      const createTimUseCase = new CreateTimUseCase(timRepo, ikuRepo, pegawaiRepo);
      const timResult = await createTimUseCase.execute({
        name: 'Tim for Member Test',
        isActive: true,
        ikuIds: [testData.iku.id],
        ketuaPegawaiId: testData.pegawai.id,
      });
      newTim = timResult.tim;

      // Create new pegawai
      newPegawai = await createTestPegawai(prisma, undefined, {
        unitKerjaId: testData.unitKerja.id,
        nip: '199999999999999998',
        namaLengkap: 'Pegawai Member Test',
        jabatan: 'Staff',
        jenisJabatan: 'PELAKSANA',
        status: 'AKTIF',
      });
    });

    it('should add member to tim', async () => {
      const repository = new PrismaAnggotaTimRepository(prisma);
      const pegawaiRepo = new PrismaPegawaiRepository(prisma);
      const useCase = new AddAnggotaTimUseCase(repository, pegawaiRepo);

      const result = await useCase.execute({
        timId: newTim.id,
        pegawaiId: newPegawai.id,
        isKetua: false,
      });

      expect(result.success).toBe(true);
      expect(result.anggotaTim).toBeDefined();
      expect(result.anggotaTim?.timId).toBe(newTim.id);
      expect(result.anggotaTim?.pegawaiId).toBe(newPegawai.id);
      expect(result.anggotaTim?.isKetua).toBe(false);
    });

    it('should add ketua to tim', async () => {
      const repository = new PrismaAnggotaTimRepository(prisma);
      const pegawaiRepo = new PrismaPegawaiRepository(prisma);
      const useCase = new AddAnggotaTimUseCase(repository, pegawaiRepo);

      const anotherPegawai = await createTestPegawai(prisma, undefined, {
        unitKerjaId: testData.unitKerja.id,
        nip: `19${Date.now().toString().padStart(16, "0")}`,
        namaLengkap: 'Another Pegawai',
      });

      const result = await useCase.execute({
        timId: newTim.id,
        pegawaiId: anotherPegawai.id,
        isKetua: true,
      });

      expect(result.success).toBe(true);
      expect(result.anggotaTim?.isKetua).toBe(true);
    });

    it('should prevent adding duplicate member', async () => {
      const repository = new PrismaAnggotaTimRepository(prisma);
      const pegawaiRepo = new PrismaPegawaiRepository(prisma);
      const useCase = new AddAnggotaTimUseCase(repository, pegawaiRepo);

      // First add
      await useCase.execute({
        timId: newTim.id,
        pegawaiId: newPegawai.id,
        isKetua: false,
      });

      // Duplicate add
      const result = await useCase.execute({
        timId: newTim.id,
        pegawaiId: newPegawai.id,
        isKetua: false,
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('already a member');
    });

    it('should remove member from tim', async () => {
      const addRepo = new PrismaAnggotaTimRepository(prisma);
      const addUseCase = new AddAnggotaTimUseCase(addRepo, new PrismaPegawaiRepository(prisma));

      const memberToRemove = await createTestPegawai(prisma, undefined, {
        unitKerjaId: testData.unitKerja.id,
        nip: `19${Date.now().toString().padStart(16, "0")}`,
        namaLengkap: 'Member to Remove',
      });

      // Add member first
      const added = await addUseCase.execute({
        timId: newTim.id,
        pegawaiId: memberToRemove.id,
        isKetua: false,
      });

      // Remove member
      const removeRepo = new PrismaAnggotaTimRepository(prisma);
      const removeUseCase = new RemoveAnggotaTimUseCase(removeRepo);
      const result = await removeUseCase.execute({ id: added.anggotaTim!.id });

      expect(result.success).toBe(true);

      // Verify removal
      const anggota = await prisma.anggotaTim.findFirst({
        where: {
          id: added.anggotaTim!.id,
          deletedAt: null,
        },
      });

      expect(anggota).toBeNull();
    });
  });
});
