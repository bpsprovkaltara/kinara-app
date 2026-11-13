/**
 * Unit test: TerimaPenugasanTargetUseCase
 *
 * Guard yang diuji:
 * 1. Penugasan target harus ada (NOT_FOUND bila tidak)
 * 2. Aktor harus ketua targetTim (AUTHORIZATION_ERROR bila tidak)
 * 3. Entity status harus DITUGASKAN atau DITOLAK untuk terima() —
 *    jika bukan (mis. USULAN_REVISI/DITERIMA/DISETUJUI), entity melempar Error
 *    yang ditangkap use case sebagai APPLICATION_ERROR
 * 4. Happy path dari DITUGASKAN → DITERIMA
 * 5. Happy path dari DITOLAK → DITERIMA (ulang terima setelah penolakan revisi)
 */

import { describe, expect, it, vi } from 'vitest';
import { TerimaPenugasanTargetUseCase } from '@/core/use-cases/penugasan-target/TerimaPenugasanTarget';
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
        status: 'DITERIMA',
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

const REQUEST = { penugasanTargetId: 'pt-1', actorPegawaiId: 'ketua-kab' };

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('TerimaPenugasanTargetUseCase', () => {
  it('happy path dari status DITUGASKAN → DITERIMA', async () => {
    const pt = makePT('DITUGASKAN');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new TerimaPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(true);
    assertOk(result);
    expect(result.value.penugasanTarget).toBeDefined();
    // repository.update dipanggil dengan status DITERIMA
    expect(repo.update).toHaveBeenCalledWith(
      'pt-1',
      expect.objectContaining({ status: 'DITERIMA' }),
    );
    // cek bahwa guard memverifikasi ketua targetTim (bukan sumberTim)
    expect(prisma.anggotaTim.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          timId: 'tim-kab', // targetTimId
          pegawaiId: 'ketua-kab',
          isKetua: true,
        }),
      }),
    );
  });

  it('happy path dari status DITOLAK → DITERIMA (boleh terima ulang setelah penolakan revisi)', async () => {
    const pt = makePT('DITOLAK');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new TerimaPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(true);
    expect(repo.update).toHaveBeenCalledWith('pt-1', expect.objectContaining({ status: 'DITERIMA' }));
  });

  it('guard 1 gagal: penugasan tidak ditemukan → NOT_FOUND', async () => {
    const repo = makeRepo(null);
    const prisma = makePrisma(true);

    const result = await new TerimaPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('NOT_FOUND');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard 2 gagal: aktor bukan ketua targetTim → AUTHORIZATION_ERROR', async () => {
    const pt = makePT('DITUGASKAN');
    const repo = makeRepo(pt);
    const prisma = makePrisma(false); // anggotaTim tidak ditemukan

    const result = await new TerimaPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('AUTHORIZATION_ERROR');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard entity: status USULAN_REVISI tidak dapat diterima langsung → APPLICATION_ERROR', async () => {
    // Dari USULAN_REVISI tidak boleh langsung DITERIMA — harus di-approve atau ditolak dulu
    const pt = makePT('USULAN_REVISI');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new TerimaPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('guard entity: status DISETUJUI tidak dapat diterima → APPLICATION_ERROR', async () => {
    const pt = makePT('DISETUJUI');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new TerimaPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
  });

  it('guard entity: status DITERIMA tidak dapat diterima ulang → APPLICATION_ERROR', async () => {
    const pt = makePT('DITERIMA');
    const repo = makeRepo(pt);
    const prisma = makePrisma(true);

    const result = await new TerimaPenugasanTargetUseCase(repo, prisma as any).execute(REQUEST);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
  });
});
