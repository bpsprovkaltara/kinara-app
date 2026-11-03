/**
 * Unit test: ApprovePenugasanTargetUseCase
 *
 * Guard yang diuji:
 * 1. Penugasan target harus ada (NOT_FOUND bila tidak)
 * 2. Aktor harus ketua sumberTim (AUTHORIZATION_ERROR bila tidak)
 * 3. Entity status harus USULAN_REVISI untuk setujuiRevisi() — jika bukan, entity melempar Error
 *    yang ditangkap use case sebagai APPLICATION_ERROR
 * 4. Happy path: status USULAN_REVISI + aktor ketua + targetUsulan ada → DISETUJUI,
 *    targetNilai diperbarui, repository.update dipanggil dengan argumen benar
 */

import { describe, expect, it, vi } from 'vitest';
import { ApprovePenugasanTargetUseCase } from '@/core/use-cases/penugasan-target/ApprovePenugasanTarget';
import type { IPenugasanTargetRepository } from '@/core/repositories/IPenugasanTargetRepository';
import { PenugasanTarget } from '@/core/entities/PenugasanTarget';
import { assertErr, assertOk } from '../../utils/result-assertions';

// ─── Factory ──────────────────────────────────────────────────────────────────

function makePT(status: PenugasanTarget['status'], targetUsulan?: number): PenugasanTarget {
  return new PenugasanTarget({
    id: 'pt-1',
    sumberTimId: 'tim-prov',
    targetTimId: 'tim-kab',
    judul: 'Target IKU 2026',
    status,
    targetNilai: 80,
    targetUsulan,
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
        status: 'DISETUJUI',
        targetNilai: 90,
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

describe('ApprovePenugasanTargetUseCase', () => {
  it('happy path: status USULAN_REVISI + ketua sumber → DISETUJUI + targetNilai diperbarui', async () => {
    const pt = makePT('USULAN_REVISI', 90);
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new ApprovePenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(true);
    assertOk(result);
    expect(result.value.penugasanTarget).toBeDefined();
    // repository.update dipanggil dengan targetNilai = 90 (nilai dari targetUsulan)
    expect(repo.update).toHaveBeenCalledWith(
      'pt-1',
      expect.objectContaining({
        targetNilai: 90,
        targetUsulan: null,
        status: 'DISETUJUI',
        approvedById: 'ketua-prov',
      }),
    );
    // approvedAt harus Date
    const call = (repo.update as ReturnType<typeof vi.fn>).mock.calls[0][1];
    expect(call.approvedAt).toBeInstanceOf(Date);
  });

  it('guard 1 gagal: penugasan tidak ditemukan → NOT_FOUND', async () => {
    const repo = makeRepo(null);
    const prisma = makePrisma(true);

    const result = await new ApprovePenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('NOT_FOUND');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard 2 gagal: aktor bukan ketua sumberTim → AUTHORIZATION_ERROR', async () => {
    const pt = makePT('USULAN_REVISI', 90);
    const repo = makeRepo(pt);
    const prisma = makePrisma(false); // anggotaTim tidak ditemukan

    const result = await new ApprovePenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('AUTHORIZATION_ERROR');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard entity: status bukan USULAN_REVISI → entity.setujuiRevisi melempar Error → APPLICATION_ERROR', async () => {
    // Entity dengan status DITUGASKAN tidak bisa di-setujui
    const pt = makePT('DITUGASKAN', undefined);
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new ApprovePenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard entity: targetUsulan undefined → entity.setujuiRevisi melempar Error → APPLICATION_ERROR', async () => {
    // Status USULAN_REVISI tapi targetUsulan undefined (edge case data tidak konsisten)
    const pt = makePT('USULAN_REVISI', undefined);
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new ApprovePenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
  });
});
