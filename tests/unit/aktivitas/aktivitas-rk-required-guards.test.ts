import { describe, expect, it, vi } from 'bun:test';
import { Aktivitas } from '@/core/entities/Aktivitas';
import type { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { SubmitAktivitasForReviewUseCase } from '@/core/use-cases/aktivitas/SubmitAktivitasForReview';
import { MarkAktivitasAsReviewedUseCase } from '@/core/use-cases/aktivitas/MarkAktivitasAsReviewed';
import { ApproveAktivitasProposalUseCase } from '@/core/use-cases/aktivitas/ApproveAktivitasProposal';
import { RejectAktivitasProposalUseCase } from '@/core/use-cases/aktivitas/RejectAktivitasProposal';
import { VerifyAktivitasCompletionUseCase } from '@/core/use-cases/aktivitas/VerifyAktivitasCompletion';
import { AutoAssessSiklusAktivitasUseCase } from '@/core/use-cases/aktivitas/AutoAssessSiklusAktivitas';
import { PESAN_BELUM_TERTAUT, PESAN_PERLU_TAUTAN_ULANG } from '@/core/services/aktivitas-status-tautan';

const now = new Date('2026-06-05T00:00:00.000Z');

function make(overrides: Partial<ConstructorParameters<typeof Aktivitas>[0]> = {}) {
  return new Aktivitas({
    id: 'akt-1',
    rkAnggotaId: 'rk-1',
    code: 'AKT-01',
    name: 'Aktivitas',
    status: 'REVIEW',
    origin: 'BOTTOM_UP',
    approvalStatus: 'USULAN',
    sortOrder: 1,
    createdAt: now,
    updatedAt: now,
    rkAnggota: { id: 'rk-1', code: 'RKA-1', name: 'RK', deletedAt: null, anggota: [] },
    ...overrides,
  });
}

const states = [
  ['BELUM_TERTAUT', () => make({ rkAnggotaId: null, rkAnggota: undefined, pegawaiId: 'peg-1' }), PESAN_BELUM_TERTAUT],
  ['PERLU_TAUTAN_ULANG', () => make({ rkAnggota: { id: 'rk-1', code: 'RKA-1', name: 'RK', deletedAt: now, anggota: [] } }), PESAN_PERLU_TAUTAN_ULANG],
] as const;

function repoReturning(aktivitas: Aktivitas) {
  return {
    findById: vi.fn(async () => aktivitas),
    update: vi.fn(),
  } as unknown as IAktivitasRepository;
}

const lampiranRepo = {
  findByAktivitasId: vi.fn(async () => []),
  hasRejectedByAktivitas: vi.fn(async () => false),
  countPendingByAktivitas: vi.fn(async () => 0),
  countApprovedByAktivitas: vi.fn(async () => 1),
} as any;
const kategoriRepo = { findById: vi.fn(async () => null) } as any;

const operations = [
  ['submit review', (repo: IAktivitasRepository) => new SubmitAktivitasForReviewUseCase(repo, lampiranRepo, kategoriRepo).execute('akt-1')],
  ['mark reviewed', (repo: IAktivitasRepository) => new MarkAktivitasAsReviewedUseCase(repo).execute('akt-1')],
  ['approve proposal', (repo: IAktivitasRepository) => new ApproveAktivitasProposalUseCase(repo).execute('akt-1', 'ketua-1')],
  ['reject proposal', (repo: IAktivitasRepository) => new RejectAktivitasProposalUseCase(repo).execute('akt-1', 'ketua-1', 'alasan')],
  ['verify completion', (repo: IAktivitasRepository) => new VerifyAktivitasCompletionUseCase(repo, lampiranRepo).execute('akt-1', { rentangNilai: 'NILAI_90_95', dinilaiById: 'ketua-1' })],
] as const;

describe('Operasi yang menuntut RK aktif (M2 §4.3)', () => {
  for (const [opName, run] of operations) {
    for (const [stateName, build, message] of states) {
      it(`${opName} ditolak untuk ${stateName}`, async () => {
        const repo = repoReturning(build());
        const result = await run(repo);
        expect(result.ok).toBe(false);
        const error = (result as unknown as { error: { code: string; message: string } }).error;
        expect(error.code).toBe('VALIDATION_ERROR');
        expect(error.message).toBe(message);
        expect(repo.update).not.toHaveBeenCalled();
      });
    }
  }
});

describe('AutoAssessSiklusAktivitas melewati aktivitas tanpa RK aktif', () => {
  it('hanya menilai aktivitas TERTAUT', async () => {
    const tertaut = make({ id: 'akt-ok', status: 'IN_PROGRESS' });
    const arsip = make({ id: 'akt-arsip', status: 'IN_PROGRESS', rkAnggota: { id: 'rk-1', code: 'RKA-1', name: 'RK', deletedAt: now, anggota: [] } });
    const repo = {
      findNonDoneInSiklus: vi.fn(async () => [tertaut, arsip]),
      update: vi.fn(async () => tertaut),
    } as unknown as IAktivitasRepository;

    const result = await new AutoAssessSiklusAktivitasUseCase(repo).execute('sik-1', now);

    expect(result).toEqual({ assessed: 1, total: 2 });
    expect(repo.update).toHaveBeenCalledTimes(1);
    expect(repo.update).toHaveBeenCalledWith('akt-ok', expect.objectContaining({ status: 'DONE' }));
  });
});
