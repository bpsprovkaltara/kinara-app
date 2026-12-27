import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function readRoute(relativePath: string) {
  return readFileSync(resolve(process.cwd(), relativePath), 'utf-8');
}

describe('Penugasan periodik — route architecture', () => {
  it('kategori-pekerjaan uses composition root', () => {
    const content = readRoute('src/app/api/v1/kategori-pekerjaan/route.ts');
    expect(content).toContain('resolveListKategoriPekerjaanUseCase');
    expect(content).not.toContain('new PrismaKategoriPekerjaanRepository');
  });

  it('siklus-penugasan uses composition root', () => {
    const content = readRoute('src/app/api/v1/siklus-penugasan/route.ts');
    expect(content).toContain('resolveCreateSiklusPenugasanUseCase');
    expect(content).toContain('resolveListSiklusPenugasanUseCase');
    expect(content).not.toContain('new PrismaSiklusPenugasanRepository');
  });

  it('siklus release/close routes use composition root', () => {
    const release = readRoute('src/app/api/v1/siklus-penugasan/[id]/release/route.ts');
    const close = readRoute('src/app/api/v1/siklus-penugasan/[id]/close/route.ts');
    expect(release).toContain('resolveReleaseSiklusPenugasanUseCase');
    expect(close).toContain('resolveCloseSiklusPenugasanUseCase');
  });

  it('siklus ensure-weekly route uses composition root', () => {
    const ensure = readRoute('src/app/api/v1/siklus-penugasan/ensure-weekly/route.ts');
    expect(ensure).toContain('resolveEnsureWeeklySiklusUseCase');
    expect(ensure).not.toContain('new PrismaSiklusPenugasanRepository');
  });

  it('aktivitas workflow routes use composition root', () => {
    const propose = readRoute('src/app/api/v1/aktivitas/propose/route.ts');
    const approve = readRoute('src/app/api/v1/aktivitas/[id]/approve-proposal/route.ts');
    const submit = readRoute('src/app/api/v1/aktivitas/[id]/submit-review/route.ts');
    const verify = readRoute('src/app/api/v1/aktivitas/[id]/verify/route.ts');
    expect(propose).toContain('resolveProposeAktivitasUseCase');
    expect(approve).toContain('resolveApproveAktivitasProposalUseCase');
    expect(submit).toContain('resolveSubmitAktivitasForReviewUseCase');
    expect(verify).toContain('resolveVerifyAktivitasCompletionUseCase');
  });

  it('lampiran routes use composition root', () => {
    const lampiran = readRoute('src/app/api/v1/aktivitas/[id]/lampiran/route.ts');
    const approve = readRoute('src/app/api/v1/aktivitas/[id]/lampiran/[lampiranId]/approve/route.ts');
    expect(lampiran).toContain('resolveCreateAktivitasLampiranUseCase');
    expect(lampiran).toContain('resolveListAktivitasLampiranUseCase');
    expect(approve).toContain('resolveApproveAktivitasLampiranUseCase');
  });
});
