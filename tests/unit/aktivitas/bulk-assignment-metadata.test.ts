import { describe, expect, it, vi } from 'bun:test';
import { BulkCreateAktivitasUseCase } from '@/core/use-cases/aktivitas/BulkCreateAktivitas';

describe('BulkCreateAktivitas assignment metadata', () => {
  it('passes new-task metadata through after the executor transaction resolves', async () => {
    const executor = {
      execute: vi.fn(async () => ({
        data: [{ id: 'aktivitas-1' }],
        assignments: [{
          rkAnggotaId: 'rk-1', aktivitasId: 'aktivitas-1', pegawaiIds: ['p-1'],
        }],
      })),
    };

    const result = await new BulkCreateAktivitasUseCase(executor).execute({
      tasks: [{ rkAnggotaId: 'rk-1', name: 'Tugas baru' }],
      requester: { pegawaiId: 'ketua-1', isAdmin: false },
    });

    expect(result.ok && result.value.assignments).toEqual([{
      rkAnggotaId: 'rk-1', aktivitasId: 'aktivitas-1', pegawaiIds: ['p-1'],
    }]);
  });

  it('returns no assignments for an idempotent existing-task retry', async () => {
    const executor = {
      execute: vi.fn(async () => ({ data: [{ id: 'aktivitas-1' }], assignments: [] })),
    };

    const result = await new BulkCreateAktivitasUseCase(executor).execute({
      tasks: [{ rkAnggotaId: 'rk-1', name: 'Tugas lama' }],
      requester: { pegawaiId: 'ketua-1', isAdmin: false },
    });

    expect(result.ok && result.value.assignments).toEqual([]);
  });
});
