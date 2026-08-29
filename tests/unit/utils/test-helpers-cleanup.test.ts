import { describe, expect, it, vi } from 'vitest';
import { cleanupTestData } from '../../utils/test-helpers';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

const cleanupModels = [
  'aktivitasLampiran',
  'aktivitas',
  'siklusPenugasan',
  'timBahan',
  'proyekBahan',
  'kegiatanBahan',
  'kegiatan',
  'anggotaRKAnggota',
  'rKAnggota',
  'proyekPIC',
  'proyek',
  'rKKetua',
  'iKU',
  'periodeKinerja',
  'anggotaTim',
  'tim',
  'bahan',
  'activityLog',
  'pegawai',
  'unitKerja',
  'user',
] as const;

describe('cleanupTestData', () => {
  it('membatasi semua deleteMany dengan filter marker test', async () => {
    const prisma = {
      $transaction: vi.fn(async (operations: Array<Promise<unknown>>) => Promise.all(operations)),
    } as Record<string, unknown>;

    for (const model of cleanupModels) {
      prisma[model] = {
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      };
    }

    await cleanupTestData(prisma as unknown as PrismaClient);

    for (const model of cleanupModels) {
      const deleteMany = (prisma[model] as { deleteMany: ReturnType<typeof vi.fn> }).deleteMany;

      expect(deleteMany).toHaveBeenCalledTimes(1);
      expect(deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.any(Object),
        }),
      );
      expect(deleteMany.mock.calls[0][0].where).not.toEqual({});
    }
  });
});
