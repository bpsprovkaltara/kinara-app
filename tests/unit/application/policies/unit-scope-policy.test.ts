import { describe, expect, it, vi } from 'vitest';
import {
  unitScopeOf,
  getUnitKerjaIdFromSession,
} from '@/application/policies/unit-scope-policy';

describe('unitScopeOf', () => {
  it('returns an empty scope when the pegawai has no unit kerja', async () => {
    const prisma = { unitKerja: { findUnique: vi.fn(async () => ({ id: 'uk-1' })) } } as any;

    await expect(unitScopeOf(prisma, undefined)).resolves.toEqual({
      writeUnitIds: [],
      readUnitIds: [],
      isProvinsi: false,
    });
    expect(prisma.unitKerja.findUnique).not.toHaveBeenCalled();
  });

  it('returns an empty scope when the unit kerja is not found', async () => {
    const prisma = { unitKerja: { findUnique: async () => null } } as any;

    await expect(unitScopeOf(prisma, 'uk-missing')).resolves.toEqual({
      writeUnitIds: [],
      readUnitIds: [],
      isProvinsi: false,
    });
  });

  it('scopes a kab/kota unit to itself for both write and read', async () => {
    const prisma = {
      unitKerja: { findUnique: async () => ({ id: 'uk-kab', jenisSatker: 'KABUPATEN', turunan: [] }) },
    } as any;

    await expect(unitScopeOf(prisma, 'uk-kab')).resolves.toEqual({
      writeUnitIds: ['uk-kab'],
      readUnitIds: ['uk-kab'],
      isProvinsi: false,
    });
  });

  it('marks a PROVINSI satker as provinsi even without turunan', async () => {
    const prisma = {
      unitKerja: { findUnique: async () => ({ id: 'uk-prov', jenisSatker: 'PROVINSI', turunan: [] }) },
    } as any;

    await expect(unitScopeOf(prisma, 'uk-prov')).resolves.toEqual({
      writeUnitIds: ['uk-prov'],
      readUnitIds: ['uk-prov'],
      isProvinsi: true,
    });
  });

  it('extends read access to direct children for provinsi oversight while write stays own unit', async () => {
    const prisma = {
      unitKerja: {
        findUnique: vi.fn(async () => ({
          id: 'uk-prov',
          jenisSatker: 'PROVINSI',
          turunan: [{ id: 'uk-kab-1' }, { id: 'uk-kab-2' }],
        })),
      },
    } as any;

    await expect(unitScopeOf(prisma, 'uk-prov')).resolves.toEqual({
      writeUnitIds: ['uk-prov'],
      readUnitIds: ['uk-prov', 'uk-kab-1', 'uk-kab-2'],
      isProvinsi: true,
    });
    // Kontrak: unit turunan yang sudah soft-delete tidak boleh masuk lingkup baca.
    expect(prisma.unitKerja.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        include: { turunan: { where: { deletedAt: null }, select: { id: true } } },
      }),
    );
  });
});

describe('getUnitKerjaIdFromSession', () => {
  it('extracts the unit kerja id from the session pegawai', () => {
    expect(
      getUnitKerjaIdFromSession({ user: { pegawai: { unitKerja: { id: 'uk-1' } } } }),
    ).toBe('uk-1');
  });

  it('returns undefined for a missing session, pegawai, or unit kerja', () => {
    expect(getUnitKerjaIdFromSession(null)).toBeUndefined();
    expect(getUnitKerjaIdFromSession({ user: null })).toBeUndefined();
    expect(getUnitKerjaIdFromSession({ user: { pegawai: null } })).toBeUndefined();
    expect(getUnitKerjaIdFromSession({ user: { pegawai: { unitKerja: null } } })).toBeUndefined();
  });
});
