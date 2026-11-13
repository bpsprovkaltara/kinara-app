/**
 * Unit test: RejectPenugasanTargetUseCase
 *
 * Guard yang diuji:
 * 1. Penugasan target harus ada (NOT_FOUND bila tidak)
 * 2. Aktor harus ketua sumberTim (AUTHORIZATION_ERROR bila tidak)
 * 3. Entity status harus USULAN_REVISI untuk tolakRevisi() — jika bukan, entity melempar Error
 *    yang ditangkap use case sebagai APPLICATION_ERROR
 * 4. Happy path: status USULAN_REVISI + ketua sumber → DITOLAK,
 *    targetUsulan dibersihkan (null), repository.update dipanggil dengan argumen benar
 */

import { describe, expect, it, vi } from 'vitest';
import { RejectPenugasanTargetUseCase } from '@/core/use-cases/penugasan-target/RejectPenugasanTarget';
import type { IPenugasanTargetRepository } from '@/core/repositories/IPenugasanTargetRepository';
import { PenugasanTarget } from '@/core/entities/PenugasanTarget';
import { assertErr, assertOk } from '../../utils/result-assertions';

// ─── Factory ──────────────────────────────────────────────────────────────────

function makePT(status: PenugasanTarget['status']): PenugasanTarget {
  return new PenugasanTarget({
    id: 'pt-1',
    sumberTimId: 'tim-prov',
    targetTimId: 'tim-kab',
    judul: 'Target IKU 2026',
    status,
    targetNilai: 80,
    targetUsulan: status === 'USULAN_REVISI' ? 70 : undefined,
    assignedById: 'ketua-prov',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

function makeRepo(pt: PenugasanTarget | null) {
  return {
    findById: vi.fn(async () => pt),
    update: vi.fn(async (_id: string, data: object) =>
      new PenugasanTarget({
        id: 'pt-1',
        sumberTimId: 'tim-prov',
        targetTimId: 'tim-kab',
        judul: 'Target IKU 2026',
        status: 'DITOLAK',
        targetNilai: 80,
        assignedById: 'ketua-prov',
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      }),
    ),
  } as unknown as IPenugasanTargetRepository;
}

function makePrisma(found: boolean) {
  return {
    anggotaTim: {
      findFirst: vi.fn(async () => (found ? { id: 'anggota-1' } : null)),
    },
  };
}

const REQUEST = { penugasanTargetId: 'pt-1', actorPegawaiId: 'ketua-prov' };

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('RejectPenugasanTargetUseCase', () => {
  it('happy path: status USULAN_REVISI + ketua sumber → DITOLAK + targetUsulan dihapus', async () => {
    const pt = makePT('USULAN_REVISI');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new RejectPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(true);
    assertOk(result);
    expect(result.value.penugasanTarget).toBeDefined();
    // repository.update dipanggil dengan targetUsulan null dan status DITOLAK
    expect(repo.update).toHaveBeenCalledWith(
      'pt-1',
      expect.objectContaining({
        targetUsulan: null,
        status: 'DITOLAK',
      }),
    );
  });

  it('guard 1 gagal: penugasan tidak ditemukan → NOT_FOUND', async () => {
    const repo = makeRepo(null);
    const prisma = makePrisma(true);

    const result = await new RejectPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('NOT_FOUND');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard 2 gagal: aktor bukan ketua sumberTim → AUTHORIZATION_ERROR', async () => {
    const pt = makePT('USULAN_REVISI');
    const repo = makeRepo(pt);
    const prisma = makePrisma(false); // anggotaTim tidak ditemukan

    const result = await new RejectPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('AUTHORIZATION_ERROR');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard entity: status bukan USULAN_REVISI → entity.tolakRevisi melempar Error → APPLICATION_ERROR', async () => {
    // Status DITERIMA tidak dapat ditolak
    const pt = makePT('DITERIMA');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new RejectPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard entity: status DITUGASKAN tidak dapat ditolak → APPLICATION_ERROR', async () => {
    const pt = makePT('DITUGASKAN');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new RejectPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
  });
});
