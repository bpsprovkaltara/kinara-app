/**
 * Unit test: CreatePenugasanTargetUseCase
 *
 * Guard yang diuji:
 * 1. Aktor harus ketua sumberTim (cek via prisma.anggotaTim.findFirst)
 * 2. Tim target harus ada di database (cek via prisma.tim.findUnique)
 * 3. Tim target harus merupakan turunan dari sumberTim (indukTimId === sumberTimId)
 * 4. Happy path: semua guard lolos → repository.create dipanggil, result.ok true
 */

import { describe, expect, it, vi } from 'bun:test';
import { CreatePenugasanTargetUseCase } from '@/core/use-cases/penugasan-target/CreatePenugasanTarget';
import type { IPenugasanTargetRepository } from '@/core/repositories/IPenugasanTargetRepository';
import { PenugasanTarget } from '@/core/entities/PenugasanTarget';
import { assertErr, assertOk } from '../../utils/result-assertions';

// ─── Factory ──────────────────────────────────────────────────────────────────

/** Buat instance PenugasanTarget minimal yang valid. */
function makePT(overrides: Partial<ConstructorParameters<typeof PenugasanTarget>[0]> = {}): PenugasanTarget {
  return new PenugasanTarget({
    id: 'pt-1',
    sumberTimId: 'tim-prov',
    targetTimId: 'tim-kab',
    judul: 'Target IKU 2026',
    status: 'DITUGASKAN',
    assignedById: 'ketua-prov',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

/** Request dasar yang valid. */
const baseRequest = {
  sumberTimId: 'tim-prov',
  targetTimId: 'tim-kab',
  judul: 'Target IKU 2026',
  actorPegawaiId: 'ketua-prov',
};

// ─── Helpers mock ─────────────────────────────────────────────────────────────

/** Buat mock PrismaClient minimal untuk use case ini. */
function makePrisma({
  anggotaTimResult = { id: 'anggota-1' } as object | null,
  timResult = { id: 'tim-kab', indukTimId: 'tim-prov' } as object | null,
} = {}) {
  return {
    anggotaTim: {
      findFirst: vi.fn(async () => anggotaTimResult),
    },
    tim: {
      findUnique: vi.fn(async () => timResult),
    },
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('CreatePenugasanTargetUseCase', () => {
  it('happy path: ketua sumber yang valid + tim target turunan → result.ok true + repository.create dipanggil', async () => {
    const pt = makePT();
    const repo = {
      create: vi.fn(async () => pt),
    } as unknown as IPenugasanTargetRepository;
    const prisma = makePrisma();

    const result = await new CreatePenugasanTargetUseCase(repo, prisma as any).execute(baseRequest);

    expect(result.ok).toBe(true);
    assertOk(result);
    expect(result.value.penugasanTarget).toBe(pt);
    expect(repo.create).toHaveBeenCalledWith({
      ...baseRequest,
      assignedById: 'ketua-prov',
    });
    // actorPegawaiId di-strip dari DTO (diganti assignedById)
    expect(prisma.anggotaTim.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          timId: 'tim-prov',
          pegawaiId: 'ketua-prov',
          isKetua: true,
        }),
      }),
    );
  });

  it('guard 1 gagal: aktor bukan ketua sumberTim → AUTHORIZATION_ERROR', async () => {
    const repo = { create: vi.fn() } as unknown as IPenugasanTargetRepository;
    const prisma = makePrisma({ anggotaTimResult: null }); // tidak ditemukan sebagai ketua

    const result = await new CreatePenugasanTargetUseCase(repo, prisma as any).execute(baseRequest);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('AUTHORIZATION_ERROR');
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('guard 2 gagal: tim target tidak ditemukan → VALIDATION_ERROR', async () => {
    const repo = { create: vi.fn() } as unknown as IPenugasanTargetRepository;
    const prisma = makePrisma({ timResult: null }); // tim tidak ada

    const result = await new CreatePenugasanTargetUseCase(repo, prisma as any).execute(baseRequest);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('VALIDATION_ERROR');
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('guard 3 gagal: tim target bukan turunan sumberTim → AUTHORIZATION_ERROR', async () => {
    const repo = { create: vi.fn() } as unknown as IPenugasanTargetRepository;
    // indukTimId berbeda dari sumberTimId
    const prisma = makePrisma({ timResult: { id: 'tim-kab', indukTimId: 'tim-lain' } });

    const result = await new CreatePenugasanTargetUseCase(repo, prisma as any).execute(baseRequest);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('AUTHORIZATION_ERROR');
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('repository.create melempar error → ditangkap sebagai APPLICATION_ERROR', async () => {
    const repo = {
      create: vi.fn(async () => { throw new Error('DB error'); }),
    } as unknown as IPenugasanTargetRepository;
    const prisma = makePrisma();

    const result = await new CreatePenugasanTargetUseCase(repo, prisma as any).execute(baseRequest);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
    expect(result.error.message).toBe('DB error');
  });
});
