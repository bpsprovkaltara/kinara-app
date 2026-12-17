import { describe, expect, it, vi } from 'bun:test';
import { canEditBahan } from '@/application/policies/access-bahan-policy';

describe('canEditBahan', () => {
  const bahan = { scope: 'UNIT', unitKerjaId: 'unit-1', createdById: 'pembuat' };

  it('ketua tim nonaktif tidak lolos cek bahan', async () => {
    const findFirst = vi.fn(async () => null);
    const prisma = {
      pegawai: { findUnique: vi.fn(async () => ({ role: 'PEGAWAI' })) },
      anggotaTim: { findFirst },
    };

    const allowed = await canEditBahan(prisma as never, 'ketua-1', bahan);

    expect(allowed).toBe(false);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        pegawaiId: 'ketua-1',
        isKetua: true,
        deletedAt: null,
        tim: { unitKerjaId: 'unit-1', isActive: true, deletedAt: null },
      },
      select: { id: true },
    });
  });

  it('ketua tim aktif boleh mengubah bahan unit', async () => {
    const prisma = {
      pegawai: { findUnique: vi.fn(async () => ({ role: 'PEGAWAI' })) },
      anggotaTim: { findFirst: vi.fn(async () => ({ id: 'anggota-1' })) },
    };

    await expect(canEditBahan(prisma as never, 'ketua-1', bahan)).resolves.toBe(true);
  });
});
