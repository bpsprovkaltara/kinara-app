import { describe, expect, it, vi } from 'bun:test';
import { Aktivitas } from '@/core/entities/Aktivitas';
import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { CreateAktivitasUseCase } from '@/core/use-cases/aktivitas/CreateAktivitas';
import { UpdateAktivitasUseCase } from '@/core/use-cases/aktivitas/UpdateAktivitas';
import { bulkDelegasiSchema } from '@/shared/validations/aktivitas.validation';

function makeAktivitas(overrides: Partial<ConstructorParameters<typeof Aktivitas>[0]> = {}) {
  const now = new Date('2026-06-05T00:00:00.000Z');
  return new Aktivitas({
    id: 'aktivitas-1',
    rkAnggotaId: 'rk-anggota-1',
    kegiatanId: 'kegiatan-1',
    code: 'AKT-01',
    name: 'Aktivitas Test',
    status: 'IN_PROGRESS',
    origin: 'TOP_DOWN',
    sortOrder: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

function makeRepo(overrides: Partial<IAktivitasRepository> = {}): IAktivitasRepository {
  return {
    create: vi.fn(async (data) => makeAktivitas({ ...data, code: data.code ?? 'AKT-01', status: data.status ?? 'TODO' })),
    createMany: vi.fn(),
    findById: vi.fn(async () => makeAktivitas()),
    findAll: vi.fn(),
    update: vi.fn(async (_id, data) => makeAktivitas(data as any)),
    softDelete: vi.fn(),
    restore: vi.fn(),
    codeExists: vi.fn(async () => false),
    generateNextCode: vi.fn(async () => 'AKT-01'),
    assertKegiatanProyekMatch: vi.fn(async () => true),
    count: vi.fn(),
    findIncompleteBySiklus: vi.fn(),
    carryOverToSiklus: vi.fn(),
    ...overrides,
  };
}

describe('Aktivitas workflow guards', () => {
  it('rejects creating aktivitas directly as DONE', async () => {
    const repo = makeRepo();
    const result = await new CreateAktivitasUseCase(repo).execute({
      rkAnggotaId: 'rk-anggota-1',
      kegiatanId: 'kegiatan-1',
      name: 'Selesai langsung',
      status: 'DONE',
    });

    expect(result.ok).toBe(false);
    expect(result.error.message).toContain('DONE');
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rejects bulk delegation payload with direct REVIEW or DONE status', () => {
    const baseTask = {
      rkAnggotaId: '11111111-1111-4111-8111-111111111111',
      kegiatanId: '22222222-2222-4222-8222-222222222222',
      name: 'Delegasi workflow bypass',
    };

    const review = bulkDelegasiSchema.safeParse({
      tasks: [{ ...baseTask, status: 'REVIEW' }],
    });
    const done = bulkDelegasiSchema.safeParse({
      tasks: [{ ...baseTask, status: 'DONE' }],
    });

    expect(review.success).toBe(false);
    expect(done.success).toBe(false);
    expect(JSON.stringify(review.error?.format())).toContain('endpoint workflow');
    expect(JSON.stringify(done.error?.format())).toContain('endpoint workflow');
  });

  it('rejects PATCH workflow bypass to DONE or REVIEW', async () => {
    const repo = makeRepo();
    const useCase = new UpdateAktivitasUseCase(repo);

    const done = await useCase.execute({ id: 'aktivitas-1', data: { status: 'DONE' } });
    const review = await useCase.execute({ id: 'aktivitas-1', data: { status: 'REVIEW' } });

    expect(done.ok).toBe(false);
    expect(done.error.message).toContain('verifikasi');
    expect(review.ok).toBe(false);
    expect(review.error.message).toContain('submit review');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('rejects moving aktivitas to kegiatan from a different proyek', async () => {
    const repo = makeRepo({
      assertKegiatanProyekMatch: vi.fn(async () => false),
    });

    const result = await new UpdateAktivitasUseCase(repo).execute({
      id: 'aktivitas-1',
      data: { kegiatanId: 'kegiatan-proyek-lain' },
    });

    expect(result.ok).toBe(false);
    expect(result.error.message).toContain('proyek yang sama');
    expect(repo.assertKegiatanProyekMatch).toHaveBeenCalledWith(
      'rk-anggota-1',
      'kegiatan-proyek-lain',
    );
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('clears stale completion score fields when reverting from DONE', async () => {
    const repo = makeRepo({
      findById: vi.fn(async () =>
        makeAktivitas({
          status: 'DONE',
          completedAt: new Date('2026-06-05T08:00:00.000Z'),
          rentangNilai: 'NILAI_95_100',
          dinilaiById: 'ketua-1',
          dinilaiAt: new Date('2026-06-05T09:00:00.000Z'),
        }),
      ),
    });

    const result = await new UpdateAktivitasUseCase(repo).execute({
      id: 'aktivitas-1',
      data: { status: 'IN_PROGRESS' },
    });

    expect(result.ok).toBe(true);
    expect(repo.update).toHaveBeenCalledWith(
      'aktivitas-1',
      expect.objectContaining({
        status: 'IN_PROGRESS',
        completedAt: null,
        rentangNilai: null,
        dinilaiById: null,
        dinilaiAt: null,
      }),
    );
  });
});
