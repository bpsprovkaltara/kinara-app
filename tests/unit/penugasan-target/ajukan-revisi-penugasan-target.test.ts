/**
 * Unit test: AjukanRevisiPenugasanTargetUseCase
 *
 * Guard yang diuji:
 * 1. Penugasan target harus ada (NOT_FOUND bila tidak)
 * 2. Aktor harus ketua targetTim (AUTHORIZATION_ERROR bila tidak)
 * 3. Entity status harus DITUGASKAN, DITERIMA, atau DITOLAK untuk ajukanRevisi() —
 *    jika bukan (mis. USULAN_REVISI/DISETUJUI), entity melempar Error
 *    yang ditangkap use case sebagai APPLICATION_ERROR
 * 4. Happy path dari DITUGASKAN → USULAN_REVISI + targetUsulan tersimpan
 * 5. Happy path dari DITERIMA → USULAN_REVISI
 * 6. Happy path dari DITOLAK → USULAN_REVISI (revisi ulang setelah ditolak)
 */

import { describe, expect, it, vi } from 'vitest';
import { AjukanRevisiPenugasanTargetUseCase } from '@/core/use-cases/penugasan-target/AjukanRevisiPenugasanTarget';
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
    assignedById: 'ketua-prov',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

function makeRepo(pt: PenugasanTarget | null) {
  return {
    findById: vi.fn(async () => pt),
    update: vi.fn(async (_id: string, data: Record<string, unknown>) =>
      new PenugasanTarget({
        id: 'pt-1',
        sumberTimId: 'tim-prov',
        targetTimId: 'tim-kab',
        judul: 'Target IKU 2026',
        status: 'USULAN_REVISI',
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
      findFirst: vi.fn(async () => (found ? { id: 'anggota-kab' } : null)),
    },
  };
}

const BASE_REQUEST = {
  penugasanTargetId: 'pt-1',
  targetUsulan: 75,
  actorPegawaiId: 'ketua-kab',
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('AjukanRevisiPenugasanTargetUseCase', () => {
  it('happy path dari status DITUGASKAN → USULAN_REVISI + targetUsulan disimpan', async () => {
    const pt = makePT('DITUGASKAN');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new AjukanRevisiPenugasanTargetUseCase(repo, prisma as any).execute(BASE_REQUEST);

    expect(result.ok).toBe(true);
    assertOk(result);
    expect(result.value.penugasanTarget).toBeDefined();
    // repository.update dipanggil dengan status USULAN_REVISI dan targetUsulan 75
    expect(repo.update).toHaveBeenCalledWith(
      'pt-1',
      expect.objectContaining({
        status: 'USULAN_REVISI',
        targetUsulan: 75,
      }),
    );
    // guard: cek ketua targetTim (tim-kab), bukan sumberTim
    expect(prisma.anggotaTim.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          timId: 'tim-kab',
          pegawaiId: 'ketua-kab',
          isKetua: true,
        }),
      }),
    );
  });

  it('happy path dari status DITERIMA → USULAN_REVISI', async () => {
    const pt = makePT('DITERIMA');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new AjukanRevisiPenugasanTargetUseCase(repo, prisma as any).execute({
      ...BASE_REQUEST,
      targetUsulan: 60,
    });

    expect(result.ok).toBe(true);
    expect(repo.update).toHaveBeenCalledWith(
      'pt-1',
      expect.objectContaining({ status: 'USULAN_REVISI', targetUsulan: 60 }),
    );
  });

  it('happy path dari status DITOLAK → USULAN_REVISI (revisi ulang setelah penolakan)', async () => {
    const pt = makePT('DITOLAK');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new AjukanRevisiPenugasanTargetUseCase(repo, prisma as any).execute(BASE_REQUEST);

    expect(result.ok).toBe(true);
    expect(repo.update).toHaveBeenCalledWith(
      'pt-1',
      expect.objectContaining({ status: 'USULAN_REVISI' }),
    );
  });

  it('guard 1 gagal: penugasan tidak ditemukan → NOT_FOUND', async () => {
    const repo = makeRepo(null);
    const prisma = makePrisma(true);

    const result = await new AjukanRevisiPenugasanTargetUseCase(repo, prisma as any).execute(BASE_REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('NOT_FOUND');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard 2 gagal: aktor bukan ketua targetTim → AUTHORIZATION_ERROR', async () => {
    const pt = makePT('DITUGASKAN');
    const repo = makeRepo(pt);
    const prisma = makePrisma(false); // anggotaTim tidak ditemukan

    const result = await new AjukanRevisiPenugasanTargetUseCase(repo, prisma as any).execute(BASE_REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('AUTHORIZATION_ERROR');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard entity: status USULAN_REVISI tidak dapat diajukan ulang → APPLICATION_ERROR', async () => {
    // Sedang dalam status usulan revisi — tidak boleh diajukan lagi sebelum diproses
    const pt = makePT('USULAN_REVISI');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new AjukanRevisiPenugasanTargetUseCase(repo, prisma as any).execute(BASE_REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard entity: status DISETUJUI tidak dapat diajukan revisi → APPLICATION_ERROR', async () => {
    const pt = makePT('DISETUJUI');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new AjukanRevisiPenugasanTargetUseCase(repo, prisma as any).execute(BASE_REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
  });
});
