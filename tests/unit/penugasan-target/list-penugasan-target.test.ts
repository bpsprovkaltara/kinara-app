/**
 * Unit test: ListPenugasanTargetUseCase
 *
 * Use case ini sederhana: tidak ada guard domain, hanya delegasi ke repository.
 * Yang diuji:
 * 1. Happy path dengan filter → data dan total dikembalikan dengan benar
 * 2. Happy path tanpa filter (undefined) → repository dipanggil dengan undefined
 * 3. repository.findAll melempar error → APPLICATION_ERROR
 * 4. repository.count melempar error → APPLICATION_ERROR
 */

import { describe, expect, it, vi } from 'bun:test';
import { ListPenugasanTargetUseCase } from '@/core/use-cases/penugasan-target/ListPenugasanTarget';
import type { IPenugasanTargetRepository } from '@/core/repositories/IPenugasanTargetRepository';
import { PenugasanTarget } from '@/core/entities/PenugasanTarget';
import { assertErr, assertOk } from '../../utils/result-assertions';

// ─── Factory ──────────────────────────────────────────────────────────────────

function makePT(id: string): PenugasanTarget {
  return new PenugasanTarget({
    id,
    sumberTimId: 'tim-prov',
    targetTimId: 'tim-kab',
    judul: `Penugasan ${id}`,
    status: 'DITUGASKAN',
    assignedById: 'ketua-prov',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ListPenugasanTargetUseCase', () => {
  it('happy path dengan filter → mengembalikan data dan total dari repository', async () => {
    const items = [makePT('pt-1'), makePT('pt-2')];
    const repo = {
      findAll: vi.fn(async () => items),
      count: vi.fn(async () => 2),
    } as unknown as IPenugasanTargetRepository;

    const filters = { sumberTimId: 'tim-prov', page: 1, limit: 10 };
    const result = await new ListPenugasanTargetUseCase(repo).execute({ filters });

    expect(result.ok).toBe(true);
    assertOk(result);
    expect(result.value.data).toBe(items);
    expect(result.value.total).toBe(2);
    expect(repo.findAll).toHaveBeenCalledWith(filters);
    expect(repo.count).toHaveBeenCalledWith(filters);
  });

  it('happy path tanpa filter → repository dipanggil dengan undefined', async () => {
    const repo = {
      findAll: vi.fn(async () => []),
      count: vi.fn(async () => 0),
    } as unknown as IPenugasanTargetRepository;

    const result = await new ListPenugasanTargetUseCase(repo).execute({});

    expect(result.ok).toBe(true);
    assertOk(result);
    expect(result.value.data).toEqual([]);
    expect(result.value.total).toBe(0);
    expect(repo.findAll).toHaveBeenCalledWith(undefined);
    expect(repo.count).toHaveBeenCalledWith(undefined);
  });

  it('filter targetTimId → diteruskan ke repository dengan benar', async () => {
    const items = [makePT('pt-5')];
    const repo = {
      findAll: vi.fn(async () => items),
      count: vi.fn(async () => 1),
    } as unknown as IPenugasanTargetRepository;

    const filters = { targetTimId: 'tim-kab-xyz' };
    const result = await new ListPenugasanTargetUseCase(repo).execute({ filters });

    expect(result.ok).toBe(true);
    expect(repo.findAll).toHaveBeenCalledWith(filters);
  });

  it('repository.findAll melempar error → APPLICATION_ERROR', async () => {
    const repo = {
      findAll: vi.fn(async () => { throw new Error('Koneksi DB gagal'); }),
      count: vi.fn(async () => 0),
    } as unknown as IPenugasanTargetRepository;

    const result = await new ListPenugasanTargetUseCase(repo).execute({});

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
    expect(result.error.message).toBe('Koneksi DB gagal');
  });

  it('repository.count melempar error → APPLICATION_ERROR', async () => {
    const repo = {
      findAll: vi.fn(async () => []),
      count: vi.fn(async () => { throw new Error('Count gagal'); }),
    } as unknown as IPenugasanTargetRepository;

    const result = await new ListPenugasanTargetUseCase(repo).execute({});

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
  });
});
