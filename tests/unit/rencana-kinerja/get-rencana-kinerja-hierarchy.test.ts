/**
 * Unit test: GetRencanaKinerjaHierarchyUseCase
 *
 * Menguji:
 * 1. Happy path: repo.findRencanaKinerjaHierarchy dipanggil dengan periodeId benar,
 *    hasilnya dikembalikan di result.value
 * 2. Repo throw → APPLICATION_ERROR
 */

import { describe, expect, it, vi } from 'bun:test';
import { GetRencanaKinerjaHierarchyUseCase } from '@/core/use-cases/rencana-kinerja/GetRencanaKinerjaHierarchy';
import type { IIKURepository, RencanaKinerjaIKUView } from '@/core/repositories/IIKURepository';
import { assertErr, assertOk } from '../../utils/result-assertions';

// ─── Fixture minimal hierarki IKU ────────────────────────────────────────────

function makeHierarchy(): RencanaKinerjaIKUView[] {
  return [
    {
      id: 'iku-1',
      code: 'IKU-001',
      name: 'IKU Pertama',
      target: 100,
      description: null,
      tim: { id: 'tim-1', name: 'Tim Alpha' },
      rkKetua: [
        {
          id: 'rkk-1',
          code: 'RKK-001',
          name: 'RKK Alpha',
          status: 'DRAFT',
          description: null,
          tim: null,
          proyek: [],
          _count: { proyek: 0 },
        },
      ],
      _count: { rkKetua: 1 },
    },
  ];
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('GetRencanaKinerjaHierarchyUseCase', () => {
  it('happy path: result.ok = true, value = array dari repo', async () => {
    const hierarchy = makeHierarchy();
    const findRencanaKinerjaHierarchy = vi.fn(async () => hierarchy);
    const repo = { findRencanaKinerjaHierarchy } as unknown as IIKURepository;

    const result = await new GetRencanaKinerjaHierarchyUseCase(repo).execute({
      periodeId: 'periode-2026',
    });

    expect(result.ok).toBe(true);
    assertOk(result);
    // Value identik dengan yang dikembalikan repo
    expect(result.value).toBe(hierarchy);
    expect(result.value).toHaveLength(1);
    expect(result.value[0].code).toBe('IKU-001');
  });

  it('meneruskan periodeId ke repo.findRencanaKinerjaHierarchy dengan benar', async () => {
    const findRencanaKinerjaHierarchy = vi.fn(async () => []);
    const repo = { findRencanaKinerjaHierarchy } as unknown as IIKURepository;

    await new GetRencanaKinerjaHierarchyUseCase(repo).execute({ periodeId: 'periode-abc' });

    expect(findRencanaKinerjaHierarchy).toHaveBeenCalledWith('periode-abc');
  });

  it('array kosong dikembalikan sebagai sukses (periode valid tapi belum ada data)', async () => {
    const repo = {
      findRencanaKinerjaHierarchy: vi.fn(async () => []),
    } as unknown as IIKURepository;

    const result = await new GetRencanaKinerjaHierarchyUseCase(repo).execute({ periodeId: 'periode-kosong' });

    expect(result.ok).toBe(true);
    assertOk(result);
    expect(result.value).toHaveLength(0);
  });

  it('repo throw → APPLICATION_ERROR', async () => {
    const repo = {
      findRencanaKinerjaHierarchy: vi.fn(async () => { throw new Error('DB error'); }),
    } as unknown as IIKURepository;

    const result = await new GetRencanaKinerjaHierarchyUseCase(repo).execute({ periodeId: 'periode-err' });

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
  });
});
