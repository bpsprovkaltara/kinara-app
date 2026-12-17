import { describe, expect, it, vi } from 'bun:test';
import { RKAnggota } from '@/core/entities/RKAnggota';
import { AnggotaRKAnggota } from '@/core/entities/AnggotaRKAnggota';
import { CreateRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/CreateRKAnggota';
import { AddAnggotaRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/AddAnggotaRKAnggota';

const now = new Date('2026-07-19T00:00:00.000Z');

describe('RK Anggota assignment metadata', () => {
  it('returns all distinct initial members as newly assigned after create commits', async () => {
    const created = new RKAnggota({
      id: 'rk-1', proyekId: 'proyek-1', code: 'RKA-01', name: 'RK', status: 'DRAFT',
      sortOrder: 0, createdAt: now, updatedAt: now,
    });
    const repo = {
      codeExists: vi.fn(async () => false),
      create: vi.fn(async () => created),
    } as never;

    const result = await new CreateRKAnggotaUseCase(repo).execute({
      proyekId: 'proyek-1', name: 'RK', pegawaiIds: ['p-1', 'p-1', 'p-2'],
    });

    expect(result.ok && result.value.addedPegawaiIds).toEqual(['p-1', 'p-2']);
  });

  it('returns only members that did not already belong to the RK', async () => {
    const anggota = (id: string) => new AnggotaRKAnggota({
      id: `member-${id}`, rkAnggotaId: 'rk-1', pegawaiId: id, createdAt: now, updatedAt: now,
    });
    const repo = {
      add: vi.fn(async () => ({
        anggota: [anggota('p-1'), anggota('p-2')],
        addedPegawaiIds: ['p-2'],
      })),
    } as never;

    const result = await new AddAnggotaRKAnggotaUseCase(repo).execute({
      rkAnggotaId: 'rk-1', pegawaiIds: ['p-1', 'p-2', 'p-2'],
    });

    expect(result.ok && result.value.addedPegawaiIds).toEqual(['p-2']);
  });

  it('returns no new recipients when adding existing members is retried', async () => {
    const existing = new AnggotaRKAnggota({
      id: 'member-1', rkAnggotaId: 'rk-1', pegawaiId: 'p-1', createdAt: now, updatedAt: now,
    });
    const repo = {
      add: vi.fn(async () => ({ anggota: [existing], addedPegawaiIds: [] })),
    } as never;

    const result = await new AddAnggotaRKAnggotaUseCase(repo).execute({
      rkAnggotaId: 'rk-1', pegawaiIds: ['p-1'],
    });

    expect(result.ok && result.value.addedPegawaiIds).toEqual([]);
  });
});
