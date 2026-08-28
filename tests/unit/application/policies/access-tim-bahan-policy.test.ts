import { describe, expect, it, vi } from 'vitest';
import { evaluateTimBahanAccessPolicy } from '@/application/policies/access-tim-bahan-policy';

describe('evaluateTimBahanAccessPolicy', () => {
  it('allows PPK admin without membership check', async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: 'PPK' }) },
      anggotaTim: { findFirst: async () => null },
    } as any;

    const decision = await evaluateTimBahanAccessPolicy(prisma, 'admin-1', 'tim-1');
    expect(decision.allowed).toBe(true);
    expect(decision.reason).toBeUndefined();
  });

  it('allows ADMIN_HR admin without membership check', async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: 'ADMIN_HR' }) },
      anggotaTim: { findFirst: async () => null },
    } as any;

    const decision = await evaluateTimBahanAccessPolicy(prisma, 'admin-1', 'tim-1');
    expect(decision.allowed).toBe(true);
  });

  it('allows any active tim member, not only the ketua', async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: 'PEGAWAI' }) },
      anggotaTim: { findFirst: vi.fn(async () => ({ id: 'anggota-1' })) },
    } as any;

    const decision = await evaluateTimBahanAccessPolicy(prisma, 'anggota-1', 'tim-1');
    expect(decision.allowed).toBe(true);
    // Kontrak: hanya membership aktif (belum soft-delete) yang diakui.
    expect(prisma.anggotaTim.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { timId: 'tim-1', pegawaiId: 'anggota-1', deletedAt: null },
      }),
    );
  });

  it('denies an outsider who is not a member of the tim', async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: 'PEGAWAI' }) },
      anggotaTim: { findFirst: async () => null },
    } as any;

    const decision = await evaluateTimBahanAccessPolicy(prisma, 'other', 'tim-1');
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe('Bukan anggota tim ini');
  });

  it('denies when the pegawai record itself is missing', async () => {
    const prisma = {
      pegawai: { findUnique: async () => null },
      anggotaTim: { findFirst: async () => null },
    } as any;

    const decision = await evaluateTimBahanAccessPolicy(prisma, 'missing', 'tim-1');
    expect(decision.allowed).toBe(false);
  });
});
