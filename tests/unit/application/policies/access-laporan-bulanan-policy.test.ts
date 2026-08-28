import { describe, expect, it } from 'vitest';
import { evaluateLaporanBulananAccessPolicy } from '@/application/policies/access-laporan-bulanan-policy';

describe('evaluateLaporanBulananAccessPolicy', () => {
  it('allows admin roles (PPK/ADMIN_HR) to bypass all checks', async () => {
    for (const role of ['PPK', 'ADMIN_HR']) {
      const prisma = { pegawai: { findUnique: async () => ({ role }) } } as any;

      const decision = await evaluateLaporanBulananAccessPolicy(prisma, 'admin-1', 'TIM', 'tim-1');
      expect(decision.allowed).toBe(true);
      expect(decision.context).toEqual({ isOwner: true, isKetua: true, isAdmin: true });
    }
  });

  it('denies TIM scope for a non-member', async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: 'PEGAWAI' }) },
      anggotaTim: { findFirst: async () => null },
    } as any;

    const decision = await evaluateLaporanBulananAccessPolicy(prisma, 'other', 'TIM', 'tim-1');
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe('Bukan anggota tim ini');
  });

  it('denies TIM scope for a regular member — only the ketua may see team reports', async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: 'PEGAWAI' }) },
      anggotaTim: { findFirst: async () => ({ isKetua: false }) },
    } as any;

    const decision = await evaluateLaporanBulananAccessPolicy(prisma, 'anggota-1', 'TIM', 'tim-1');
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe('Hanya ketua tim yang dapat melihat laporan tim');
    expect(decision.context).toEqual({ isOwner: false, isKetua: false, isAdmin: false });
  });

  it('allows TIM scope for the ketua of the tim', async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: 'PEGAWAI' }) },
      anggotaTim: { findFirst: async () => ({ isKetua: true }) },
    } as any;

    const decision = await evaluateLaporanBulananAccessPolicy(prisma, 'ketua-1', 'TIM', 'tim-1');
    expect(decision.allowed).toBe(true);
    expect(decision.context).toEqual({ isOwner: false, isKetua: true, isAdmin: false });
  });

  it('allows PEGAWAI scope for the report owner', async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: 'PEGAWAI' }) },
      anggotaTim: { findFirst: async () => null },
    } as any;

    const decision = await evaluateLaporanBulananAccessPolicy(prisma, 'pegawai-1', 'PEGAWAI', null, 'pegawai-1');
    expect(decision.allowed).toBe(true);
    expect(decision.context).toEqual({ isOwner: true, isKetua: false, isAdmin: false });
  });

  it('allows PEGAWAI scope for the ketua of the target pegawai', async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: 'PEGAWAI' }) },
      anggotaTim: { findFirst: async () => ({ id: 'anggota-1' }) },
    } as any;

    const decision = await evaluateLaporanBulananAccessPolicy(prisma, 'ketua-1', 'PEGAWAI', null, 'pegawai-1');
    expect(decision.allowed).toBe(true);
    expect(decision.context).toEqual({ isOwner: false, isKetua: true, isAdmin: false });
  });

  it('denies PEGAWAI scope for an unrelated pegawai', async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: 'PEGAWAI' }) },
      anggotaTim: { findFirst: async () => null },
    } as any;

    const decision = await evaluateLaporanBulananAccessPolicy(prisma, 'other', 'PEGAWAI', null, 'pegawai-1');
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe('Akses ditolak');
  });

  it('denies when scope parameters are incomplete', async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: 'PEGAWAI' }) },
      anggotaTim: { findFirst: async () => ({ isKetua: true }) },
    } as any;

    const decision = await evaluateLaporanBulananAccessPolicy(prisma, 'pegawai-1', 'TIM', null);
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe('Parameter akses tidak lengkap');
  });
});
