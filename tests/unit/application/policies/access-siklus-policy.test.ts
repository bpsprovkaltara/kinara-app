import { describe, expect, it, vi } from 'vitest';
import {
  assertKetuaOfSiklus,
  getAccessibleSiklusTimIds,
} from '@/application/policies/access-siklus-policy';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

describe('assertKetuaOfSiklus', () => {
  it('throws NotFoundError when the cycle does not exist', async () => {
    const prisma = {
      siklusPenugasan: { findFirst: async () => null },
    } as any;

    await expect(assertKetuaOfSiklus(prisma, 'pegawai-1', 'siklus-1')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('throws NotFoundError when the cycle or its tim is soft-deleted', async () => {
    const prisma = {
      siklusPenugasan: { findFirst: async () => null },
    } as any;

    await expect(assertKetuaOfSiklus(prisma, 'pegawai-1', 'siklus-deleted')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('throws AuthorizationError when the pegawai is not the ketua of the cycle tim', async () => {
    const prisma = {
      siklusPenugasan: { findFirst: async () => ({ timId: 'tim-1' }) },
      anggotaTim: { findFirst: async () => null },
    } as any;

    await expect(assertKetuaOfSiklus(prisma, 'pegawai-1', 'siklus-1')).rejects.toBeInstanceOf(AuthorizationError);
  });

  it('returns the timId for the ketua of the cycle tim', async () => {
    const prisma = {
      siklusPenugasan: { findFirst: vi.fn(async () => ({ timId: 'tim-1' })) },
      anggotaTim: { findFirst: vi.fn(async () => ({ id: 'anggota-1' })) },
    } as any;

    await expect(assertKetuaOfSiklus(prisma, 'pegawai-ketua', 'siklus-1')).resolves.toEqual({ timId: 'tim-1' });
    // Kontrak traversal siklus: siklus dan tim induk wajib aktif (bukan soft-delete).
    expect(prisma.siklusPenugasan.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'siklus-1', deletedAt: null, tim: { deletedAt: null } },
      }),
    );
    // Kontrak keanggotaan ketua: hanya membership ketua aktif yang diakui.
    expect(prisma.anggotaTim.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { timId: 'tim-1', pegawaiId: 'pegawai-ketua', isKetua: true, deletedAt: null },
      }),
    );
  });
});

describe('getAccessibleSiklusTimIds', () => {
  it('scopes requested tim ids to active memberships only', async () => {
    const findMany = vi.fn(async () => [{ timId: 'tim-1' }, { timId: 'tim-2' }]);
    const prisma = { anggotaTim: { findMany } } as any;

    await expect(getAccessibleSiklusTimIds(prisma, 'pegawai-1', ['tim-1', 'tim-2', 'tim-3'])).resolves.toEqual([
      'tim-1',
      'tim-2',
    ]);
    expect(prisma.anggotaTim.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ pegawaiId: 'pegawai-1', deletedAt: null, timId: { in: ['tim-1', 'tim-2', 'tim-3'] } }),
      }),
    );
  });

  it('returns all active membership tim ids when no specific tim requested', async () => {
    const findMany = async (args: any) => {
      expect(args.where).not.toHaveProperty('timId');
      return [{ timId: 'tim-9' }];
    };
    const prisma = { anggotaTim: { findMany } } as any;

    await expect(getAccessibleSiklusTimIds(prisma, 'pegawai-1', [])).resolves.toEqual(['tim-9']);
  });
});
