/**
 * Modul: Composition: siklus-penugasan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaSiklusPenugasanRepository } from '@/infrastructure/database/repositories/PrismaSiklusPenugasanRepository';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { PrismaLaporanBulananRepository } from '@/infrastructure/database/repositories/PrismaLaporanBulananRepository';
import { ListSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/ListSiklusPenugasan';
import { CreateSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/CreateSiklusPenugasan';
import { ReleaseSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/ReleaseSiklusPenugasan';
import { CloseSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/CloseSiklusPenugasan';
import { OpenCyclesForActiveTimsUseCase } from '@/core/use-cases/siklus-penugasan/OpenCyclesForActiveTims';
import { ReleaseDueScheduledCyclesUseCase } from '@/core/use-cases/siklus-penugasan/ReleaseDueScheduledCycles';
import { CloseDueCyclesForActiveTimsUseCase } from '@/core/use-cases/siklus-penugasan/CloseDueCyclesForActiveTims';

function siklusRepo() {
  return new PrismaSiklusPenugasanRepository(prisma);
}

/** Resolver repository siklus penugasan untuk operasi entity langsung (schedule-release) di route. */
export function resolveSiklusPenugasanRepository() {
  return siklusRepo();
}

export function resolveListSiklusPenugasanUseCase() {
  return new ListSiklusPenugasanUseCase(siklusRepo());
}

export function resolveCreateSiklusPenugasanUseCase() {
  return new CreateSiklusPenugasanUseCase(siklusRepo());
}

export function resolveReleaseSiklusPenugasanUseCase() {
  return new ReleaseSiklusPenugasanUseCase(siklusRepo());
}

export function resolveCloseSiklusPenugasanUseCase() {
  return new CloseSiklusPenugasanUseCase(
    siklusRepo(),
    new PrismaAktivitasRepository(prisma),
    // Wiring repo laporan agar laporan BULANAN otomatis di-generate saat close
    new PrismaLaporanBulananRepository(prisma),
    prisma,
  );
}

export function resolveOpenCyclesForActiveTimsUseCase() {
  return new OpenCyclesForActiveTimsUseCase(prisma);
}

export function resolveReleaseDueScheduledCyclesUseCase() {
  return new ReleaseDueScheduledCyclesUseCase(siklusRepo());
}

export function resolveCloseDueCyclesForActiveTimsUseCase() {
  return new CloseDueCyclesForActiveTimsUseCase(prisma);
}
