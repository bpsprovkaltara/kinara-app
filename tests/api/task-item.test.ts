/**
 * Task Item API Tests
 *
 * Tests for Task Item CRUD operations.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { createTestHierarchy, cleanupTestData } from '../utils/test-helpers';
import { CreateTaskItemUseCase } from '@/core/use-cases/task-item/CreateTaskItem';
import { ListTaskItemUseCase } from '@/core/use-cases/task-item/ListTaskItem';
import { GetTaskItemUseCase } from '@/core/use-cases/task-item/GetTaskItem';
import { UpdateTaskItemUseCase } from '@/core/use-cases/task-item/UpdateTaskItem';
import { DeleteTaskItemUseCase } from '@/core/use-cases/task-item/DeleteTaskItem';
import { PrismaTaskItemRepository } from '@/infrastructure/database/repositories/PrismaTaskItemRepository';

const prisma = new PrismaClient();
let testData: any;
let rkAnggota: any;
let ikiAnggota: any;

describe('Task Item CRUD Operations', () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    testData = await createTestHierarchy(prisma);

    // Create RK Anggota and IKI Anggota for task
    rkAnggota = await prisma.rKAnggota.create({
      data: {
        proyekId: testData.proyek.id,
        pegawaiId: testData.pegawai.id,
        code: 'RKA-TEST-01',
        name: 'Test RK Anggota',
        status: 'DRAFT',
      },
    });

    ikiAnggota = await prisma.iKIAnggota.create({
      data: {
        rkAnggotaId: rkAnggota.id,
        code: 'IKIA-TEST-01',
        name: 'Test IKI Anggota',
        bobot: 50,
      },
    });
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  describe('CREATE - Task Item', () => {
    it('should create a new task successfully', async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const useCase = new CreateTaskItemUseCase(repository);

      const result = await useCase.execute({
        ikiAnggotaId: ikiAnggota.id,
        code: 'TASK-001',
        name: 'Complete documentation',
        description: 'Write technical documentation',
        status: 'TODO',
        startDate: new Date('2026-02-01'),
        dueDate: new Date('2026-02-15'),
      });

      expect(result.success).toBe(true);
      expect(result.taskItem).toBeDefined();
      expect(result.taskItem?.code).toBe('TASK-001');
      expect(result.taskItem?.name).toBe('Complete documentation');
      expect(result.taskItem?.status).toBe('TODO');
    });

    it('should create task with all status types', async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const useCase = new CreateTaskItemUseCase(repository);

      const statuses = ['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED'];

      for (const status of statuses) {
        const result = await useCase.execute({
          ikiAnggotaId: ikiAnggota.id,
          code: `TASK-${status}`,
          name: `Task ${status}`,
          status: status as any,
        });

        expect(result.success).toBe(true);
        expect(result.taskItem?.status).toBe(status);
      }
    });

    it('should fail with invalid IKI Anggota ID', async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const useCase = new CreateTaskItemUseCase(repository);

      const result = await useCase.execute({
        ikiAnggotaId: 'invalid-iki-id',
        code: 'TASK-INVALID',
        name: 'Invalid Task',
        status: 'TODO',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('READ - List Tasks', () => {
    beforeAll(async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const useCase = new CreateTaskItemUseCase(repository);

      // Create multiple tasks
      await useCase.execute({
        ikiAnggotaId: ikiAnggota.id,
        code: 'TASK-LIST-01',
        name: 'Task 1',
        status: 'TODO',
      });

      await useCase.execute({
        ikiAnggotaId: ikiAnggota.id,
        code: 'TASK-LIST-02',
        name: 'Task 2',
        status: 'IN_PROGRESS',
      });

      await useCase.execute({
        ikiAnggotaId: ikiAnggota.id,
        code: 'TASK-LIST-03',
        name: 'Task 3',
        status: 'DONE',
      });
    });

    it('should list all tasks for IKI Anggota', async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const useCase = new ListTaskItemUseCase(repository);

      const result = await useCase.execute({
        filters: { ikiAnggotaId: ikiAnggota.id },
      });

      expect(result.success).toBe(true);
      expect(result.data.length).toBeGreaterThanOrEqual(3);
    });

    it('should filter tasks by status', async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const useCase = new ListTaskItemUseCase(repository);

      const result = await useCase.execute({
        filters: {
          ikiAnggotaId: ikiAnggota.id,
          status: 'DONE',
        },
      });

      expect(result.success).toBe(true);
      result.data.forEach((task) => {
        expect(task.status).toBe('DONE');
      });
    });

    it('should return empty list for non-existent IKI Anggota', async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const useCase = new ListTaskItemUseCase(repository);

      const result = await useCase.execute({
        filters: { ikiAnggotaId: 'non-existent-id' },
      });

      expect(result.success).toBe(true);
      expect(result.data.length).toBe(0);
    });
  });

  describe('READ - Get Single Task', () => {
    it('should get task by ID', async () => {
      const repository = new PrismaTaskItemRepository(prisma);

      // Create a task first
      const createUseCase = new CreateTaskItemUseCase(repository);
      const created = await createUseCase.execute({
        ikiAnggotaId: ikiAnggota.id,
        code: 'TASK-GET-01',
        name: 'Get Task Test',
        status: 'TODO',
      });

      const getUseCase = new GetTaskItemUseCase(repository);
      const result = await getUseCase.execute(created.taskItem!.id);

      expect(result.success).toBe(true);
      expect(result.taskItem).toBeDefined();
      expect(result.taskItem?.id).toBe(created.taskItem!.id);
      expect(result.taskItem?.code).toBe('TASK-GET-01');
    });

    it('should return error for non-existent task', async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const useCase = new GetTaskItemUseCase(repository);

      const result = await useCase.execute('non-existent-id');

      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });
  });

  describe('UPDATE - Task Item', () => {
    it('should update task status', async () => {
      const repository = new PrismaTaskItemRepository(prisma);

      // Create task
      const createUseCase = new CreateTaskItemUseCase(repository);
      const created = await createUseCase.execute({
        ikiAnggotaId: ikiAnggota.id,
        code: 'TASK-UPDATE-01',
        name: 'Update Test',
        status: 'TODO',
      });

      // Update status
      const updateUseCase = new UpdateTaskItemUseCase(repository);
      const result = await updateUseCase.execute(created.taskItem!.id, {
        status: 'IN_PROGRESS',
      });

      expect(result.success).toBe(true);
      expect(result.taskItem?.status).toBe('IN_PROGRESS');
    });

    it('should update task name and description', async () => {
      const repository = new PrismaTaskItemRepository(prisma);

      const createUseCase = new CreateTaskItemUseCase(repository);
      const created = await createUseCase.execute({
        ikiAnggotaId: ikiAnggota.id,
        code: 'TASK-UPDATE-02',
        name: 'Original Name',
        status: 'TODO',
      });

      const updateUseCase = new UpdateTaskItemUseCase(repository);
      const result = await updateUseCase.execute(created.taskItem!.id, {
        name: 'Updated Name',
        description: 'New description',
      });

      expect(result.success).toBe(true);
      expect(result.taskItem?.name).toBe('Updated Name');
      expect(result.taskItem?.description).toBe('New description');
    });

    it('should update task dates', async () => {
      const repository = new PrismaTaskItemRepository(prisma);

      const createUseCase = new CreateTaskItemUseCase(repository);
      const created = await createUseCase.execute({
        ikiAnggotaId: ikiAnggota.id,
        code: 'TASK-UPDATE-03',
        name: 'Date Test',
        status: 'TODO',
      });

      const newDueDate = new Date('2026-03-31');

      const updateUseCase = new UpdateTaskItemUseCase(repository);
      const result = await updateUseCase.execute(created.taskItem!.id, {
        dueDate: newDueDate,
      });

      expect(result.success).toBe(true);
      expect(result.taskItem?.dueDate?.toISOString()).toBe(
        newDueDate.toISOString()
      );
    });

    it('should fail to update non-existent task', async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const useCase = new UpdateTaskItemUseCase(repository);

      const result = await useCase.execute('non-existent-id', {
        status: 'DONE',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });
  });

  describe('DELETE - Task Item', () => {
    it('should soft delete task successfully', async () => {
      const repository = new PrismaTaskItemRepository(prisma);

      const createUseCase = new CreateTaskItemUseCase(repository);
      const created = await createUseCase.execute({
        ikiAnggotaId: ikiAnggota.id,
        code: 'TASK-DELETE-01',
        name: 'To Delete',
        status: 'TODO',
      });

      const deleteUseCase = new DeleteTaskItemUseCase(repository);
      const result = await deleteUseCase.execute(created.taskItem!.id);

      expect(result.success).toBe(true);

      // Verify soft delete
      const getUseCase = new GetTaskItemUseCase(repository);
      const getResult = await getUseCase.execute(created.taskItem!.id);

      expect(getResult.success).toBe(false);
      expect(getResult.error).toContain('not found');
    });

    it('should fail to delete non-existent task', async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const useCase = new DeleteTaskItemUseCase(repository);

      const result = await useCase.execute('non-existent-id');

      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });
  });

  describe('TASK WORKFLOW - Status Transitions', () => {
    it('should allow typical task workflow', async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const createUseCase = new CreateTaskItemUseCase(repository);
      const updateUseCase = new UpdateTaskItemUseCase(repository);

      // Create TODO task
      const created = await createUseCase.execute({
        ikiAnggotaId: ikiAnggota.id,
        code: 'TASK-WORKFLOW-01',
        name: 'Workflow Test',
        status: 'TODO',
      });

      expect(created.taskItem?.status).toBe('TODO');

      // Move to IN_PROGRESS
      const inProgress = await updateUseCase.execute(created.taskItem!.id, {
        status: 'IN_PROGRESS',
      });

      expect(inProgress.success).toBe(true);
      expect(inProgress.taskItem?.status).toBe('IN_PROGRESS');

      // Mark as DONE
      const done = await updateUseCase.execute(created.taskItem!.id, {
        status: 'DONE',
      });

      expect(done.success).toBe(true);
      expect(done.taskItem?.status).toBe('DONE');
    });

    it('should allow marking task as BLOCKED', async () => {
      const repository = new PrismaTaskItemRepository(prisma);
      const createUseCase = new CreateTaskItemUseCase(repository);
      const updateUseCase = new UpdateTaskItemUseCase(repository);

      const created = await createUseCase.execute({
        ikiAnggotaId: ikiAnggota.id,
        code: 'TASK-BLOCKED-01',
        name: 'Blocked Test',
        status: 'IN_PROGRESS',
      });

      const blocked = await updateUseCase.execute(created.taskItem!.id, {
        status: 'BLOCKED',
      });

      expect(blocked.success).toBe(true);
      expect(blocked.taskItem?.status).toBe('BLOCKED');
    });
  });
});
