import { beforeEach, describe, expect, it, vi } from 'bun:test';
import * as reactAsli from 'react';
import { hoisted } from '../../../utils/bun-compat';

const mocks = hoisted(() => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  unstableCache: vi.fn((callback: (...args: unknown[]) => unknown) => callback),
  unitCount: vi.fn(),
  unitFindAll: vi.fn(),
  periodeCount: vi.fn(),
  periodeFindActive: vi.fn(),
  periodeFindAll: vi.fn(),
}));

vi.mock('next/cache', () => ({
  cacheLife: mocks.cacheLife,
  cacheTag: mocks.cacheTag,
  unstable_cache: mocks.unstableCache,
}));

// Factory sinkron (factory async bisa membuat bun test menggantung); modul
// asli diambil dari impor namespace karena bun:test tidak punya importOriginal.
vi.mock('react', () => ({
  ...reactAsli,
  cache: (callback: (...args: unknown[]) => unknown) => callback,
}));

vi.mock('@/infrastructure/database/prisma/client', () => ({
  prisma: {},
}));

vi.mock(
  '@/infrastructure/database/repositories/PrismaUnitKerjaRepository',
  () => ({
    PrismaUnitKerjaRepository: class {
      count = mocks.unitCount;
      findAll = mocks.unitFindAll;
    },
  }),
);

vi.mock(
  '@/infrastructure/database/repositories/PrismaPeriodeKinerjaRepository',
  () => ({
    PrismaPeriodeKinerjaRepository: class {
      count = mocks.periodeCount;
      findActive = mocks.periodeFindActive;
      findAll = mocks.periodeFindAll;
    },
  }),
);

// Impor dinamis setelah mock: bun:test tidak meng-hoist vi.mock, dan modul ini
// membuat instance repository saat dimuat.
const {
  getCachedActivePeriode,
  getCachedPeriodeKinerja,
  getCachedUnitKerja,
} = await import('@/application/services/cached-data-service');

describe('cached data service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('memberi cache Unit Kerja lifetime satu jam dan tag invalidasi', async () => {
    mocks.unitFindAll.mockResolvedValue([
      { toJSON: () => ({ id: 'unit-1', name: 'Unit Satu' }) },
    ]);
    mocks.unitCount.mockResolvedValue(1);

    const result = await getCachedUnitKerja({ page: 1, limit: 10 });

    expect(result).toEqual({
      data: [{ id: 'unit-1', name: 'Unit Satu' }],
      total: 1,
    });
    expect(mocks.cacheLife).toHaveBeenCalledWith({ revalidate: 3600 });
    expect(mocks.cacheTag).toHaveBeenCalledWith('unit-kerja');
  });

  it('memberi cache daftar Periode Kinerja lifetime satu jam dan tag invalidasi', async () => {
    mocks.periodeFindAll.mockResolvedValue([
      { toJSON: () => ({ id: 'periode-1', name: '2026' }) },
    ]);
    mocks.periodeCount.mockResolvedValue(1);

    const result = await getCachedPeriodeKinerja({ page: 1, limit: 10 });

    expect(result).toEqual({
      data: [{ id: 'periode-1', name: '2026' }],
      total: 1,
    });
    expect(mocks.cacheLife).toHaveBeenCalledWith({ revalidate: 3600 });
    expect(mocks.cacheTag).toHaveBeenCalledWith('periode-kinerja');
  });

  it('memberi cache periode aktif dengan tag Periode Kinerja', async () => {
    mocks.periodeFindActive.mockResolvedValue({
      toJSON: () => ({ id: 'periode-active', isActive: true }),
    });

    const result = await getCachedActivePeriode();

    expect(result).toEqual({ id: 'periode-active', isActive: true });
    expect(mocks.cacheLife).toHaveBeenCalledWith({ revalidate: 3600 });
    expect(mocks.cacheTag).toHaveBeenCalledWith('periode-kinerja');
  });
});
