/**
 * Modul: Composition: aktivitas-lampiran.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAktivitasLampiranRepository } from '@/infrastructure/database/repositories/PrismaAktivitasLampiranRepository';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { PrismaKategoriPekerjaanRepository } from '@/infrastructure/database/repositories/PrismaKategoriPekerjaanRepository';
import { CreateAktivitasLampiranUseCase } from '@/core/use-cases/aktivitas-lampiran/CreateAktivitasLampiran';
import { ListAktivitasLampiranUseCase } from '@/core/use-cases/aktivitas-lampiran/ListAktivitasLampiran';
import { DeleteAktivitasLampiranUseCase } from '@/core/use-cases/aktivitas-lampiran/DeleteAktivitasLampiran';
import { StoredEvidenceFileRemover } from '@/infrastructure/uploads/evidence-file-remover';
import { resolveDriveEvidenceStorage } from '@/application/composition/google-drive';
import { ApproveAktivitasLampiranUseCase } from '@/core/use-cases/aktivitas-lampiran/ApproveAktivitasLampiran';
import { RejectAktivitasLampiranUseCase } from '@/core/use-cases/aktivitas-lampiran/RejectAktivitasLampiran';
import { SubmitAktivitasForReviewUseCase } from '@/core/use-cases/aktivitas/SubmitAktivitasForReview';
import { VerifyAktivitasCompletionUseCase } from '@/core/use-cases/aktivitas/VerifyAktivitasCompletion';
import { ProposeAktivitasUseCase } from '@/core/use-cases/aktivitas/ProposeAktivitas';
import { ApproveAktivitasProposalUseCase } from '@/core/use-cases/aktivitas/ApproveAktivitasProposal';
import { RejectAktivitasProposalUseCase } from '@/core/use-cases/aktivitas/RejectAktivitasProposal';

function lampiranRepo() {
  return new PrismaAktivitasLampiranRepository(prisma);
}

function aktivitasRepo() {
  return new PrismaAktivitasRepository(prisma);
}

export function resolveCreateAktivitasLampiranUseCase() {
  return new CreateAktivitasLampiranUseCase(lampiranRepo());
}

export function resolveListAktivitasLampiranUseCase() {
  return new ListAktivitasLampiranUseCase(aktivitasRepo(), lampiranRepo());
}

export function resolveDeleteAktivitasLampiranUseCase() {
  return new DeleteAktivitasLampiranUseCase(
    aktivitasRepo(),
    lampiranRepo(),
    new StoredEvidenceFileRemover(resolveDriveEvidenceStorage()),
  );
}

export function resolveApproveAktivitasLampiranUseCase() {
  return new ApproveAktivitasLampiranUseCase(lampiranRepo());
}

export function resolveRejectAktivitasLampiranUseCase() {
  return new RejectAktivitasLampiranUseCase(lampiranRepo());
}

export function resolveSubmitAktivitasForReviewUseCase() {
  return new SubmitAktivitasForReviewUseCase(
    aktivitasRepo(),
    lampiranRepo(),
    new PrismaKategoriPekerjaanRepository(prisma),
  );
}

export function resolveVerifyAktivitasCompletionUseCase() {
  return new VerifyAktivitasCompletionUseCase(aktivitasRepo(), lampiranRepo());
}

export function resolveProposeAktivitasUseCase() {
  return new ProposeAktivitasUseCase(aktivitasRepo());
}

export function resolveApproveAktivitasProposalUseCase() {
  return new ApproveAktivitasProposalUseCase(aktivitasRepo());
}

export function resolveRejectAktivitasProposalUseCase() {
  return new RejectAktivitasProposalUseCase(aktivitasRepo());
}
