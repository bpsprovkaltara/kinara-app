/**
 * Modul: Composition: aktivitas.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaAktivitasRepository } from "@/infrastructure/database/repositories/PrismaAktivitasRepository";
import { CreateAktivitasUseCase } from "@/core/use-cases/aktivitas/CreateAktivitas";
import { ListAktivitasUseCase } from "@/core/use-cases/aktivitas/ListAktivitas";
import { UpdateAktivitasUseCase } from "@/core/use-cases/aktivitas/UpdateAktivitas";
import { DeleteAktivitasUseCase } from "@/core/use-cases/aktivitas/DeleteAktivitas";
import { MarkAktivitasAsReviewedUseCase } from "@/core/use-cases/aktivitas/MarkAktivitasAsReviewed";
import { AutoAssessSiklusAktivitasUseCase } from "@/core/use-cases/aktivitas/AutoAssessSiklusAktivitas";
import { BulkCreateAktivitasUseCase } from "@/core/use-cases/aktivitas/BulkCreateAktivitas";
import { PrismaBulkDelegasiAktivitasExecutor } from "@/infrastructure/database/services/bulk-delegasi-aktivitas";
import { UpdateAktivitasQuickStatusUseCase } from '@/core/use-cases/aktivitas/UpdateAktivitasQuickStatus';
import { PrismaAktivitasQuickStatusPort } from '@/infrastructure/database/services/aktivitas-quick-status';
import { LinkAktivitasToRkAnggotaUseCase } from '@/core/use-cases/aktivitas/LinkAktivitasToRkAnggota';
import { PrismaRKAnggotaRepository } from '@/infrastructure/database/repositories/PrismaRKAnggotaRepository';
import { PrismaAktivitasLinkAuthority } from '@/infrastructure/database/services/aktivitas-link-authority';

function buildRepository() {
  return new PrismaAktivitasRepository(prisma);
}

/** Resolver repository aktivitas untuk query scoped (findByIdInScope) di route. */
export function resolveAktivitasRepository() {
  return buildRepository();
}

export function resolveListAktivitasUseCase() {
  return new ListAktivitasUseCase(buildRepository());
}

export function resolveCreateAktivitasUseCase() {
  return new CreateAktivitasUseCase(buildRepository());
}

export function resolveUpdateAktivitasUseCase() {
  return new UpdateAktivitasUseCase(buildRepository());
}

export function resolveDeleteAktivitasUseCase() {
  return new DeleteAktivitasUseCase(buildRepository());
}

export function resolveMarkAktivitasAsReviewedUseCase() {
  return new MarkAktivitasAsReviewedUseCase(buildRepository());
}

export function resolveAutoAssessSiklusAktivitasUseCase() {
  return new AutoAssessSiklusAktivitasUseCase(buildRepository());
}

/** Bulk delegasi — transaksi Prisma di executor infra, bukan di route. */
export function resolveBulkCreateAktivitasUseCase() {
  return new BulkCreateAktivitasUseCase(new PrismaBulkDelegasiAktivitasExecutor());
}

export function resolveUpdateAktivitasQuickStatusUseCase() {
  return new UpdateAktivitasQuickStatusUseCase(new PrismaAktivitasQuickStatusPort());
}

/** Tempelan pertama catatan belum tertaut. Relink bukan tanggung jawab resolver ini. */
export function resolveLinkAktivitasToRkAnggotaUseCase() {
  return new LinkAktivitasToRkAnggotaUseCase(
    buildRepository(),
    new PrismaRKAnggotaRepository(prisma),
    new PrismaAktivitasLinkAuthority(prisma),
  );
}
