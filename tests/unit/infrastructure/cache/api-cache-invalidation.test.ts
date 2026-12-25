import { beforeEach, describe, expect, it, vi } from 'bun:test';

const mocks = vi.hoisted(() => ({
  bumpCacheVersions: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidateTag: mocks.revalidateTag,
}));

vi.mock('@/infrastructure/cache/cache-aside', () => ({
  bumpCacheVersions: mocks.bumpCacheVersions,
}));

import {
  invalidateDashboardAndSearch,
  invalidatePlanningViews,
  invalidateReferenceData,
  invalidateSearch,
} from '@/infrastructure/cache/api-cache-invalidation';

describe('API cache invalidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.bumpCacheVersions.mockResolvedValue(undefined);
  });

  it('menginvalidasi reference cache secara immediate setelah write', async () => {
    await invalidateReferenceData(['UNIT_KERJA', 'PERIODE_KINERJA']);

    expect(mocks.revalidateTag).toHaveBeenNthCalledWith(
      1,
      'unit-kerja',
      { expire: 0 },
    );
    expect(mocks.revalidateTag).toHaveBeenNthCalledWith(
      2,
      'periode-kinerja',
      { expire: 0 },
    );
  });

  it('mempertahankan namespace dashboard dan search', async () => {
    await invalidateDashboardAndSearch();

    expect(mocks.bumpCacheVersions).toHaveBeenCalledWith([
      'dashboard',
      'search',
    ]);
  });

  it('mempertahankan seluruh namespace planning', async () => {
    await invalidatePlanningViews();

    expect(mocks.bumpCacheVersions).toHaveBeenCalledWith([
      'dashboard',
      'search',
      'rencana-kinerja',
    ]);
  });

  it('hanya menginvalidasi namespace search setelah Bahan berubah', async () => {
    await invalidateSearch();

    expect(mocks.bumpCacheVersions).toHaveBeenCalledWith(['search']);
  });
});
