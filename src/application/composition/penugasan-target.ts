/**
 * Modul: Composition: penugasan-target.ts
 * Tanggung jawab: Wiring dependency use case PenugasanTarget (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPenugasanTargetRepository } from "@/infrastructure/database/repositories/PrismaPenugasanTargetRepository";
import { CreatePenugasanTargetUseCase } from "@/core/use-cases/penugasan-target/CreatePenugasanTarget";
import { ListPenugasanTargetUseCase } from "@/core/use-cases/penugasan-target/ListPenugasanTarget";
import { TerimaPenugasanTargetUseCase } from "@/core/use-cases/penugasan-target/TerimaPenugasanTarget";
import { AjukanRevisiPenugasanTargetUseCase } from "@/core/use-cases/penugasan-target/AjukanRevisiPenugasanTarget";
import { ApprovePenugasanTargetUseCase } from "@/core/use-cases/penugasan-target/ApprovePenugasanTarget";
import { RejectPenugasanTargetUseCase } from "@/core/use-cases/penugasan-target/RejectPenugasanTarget";

function buildRepository() {
  return new PrismaPenugasanTargetRepository(prisma);
}

export function resolveCreatePenugasanTargetUseCase() {
  return new CreatePenugasanTargetUseCase(buildRepository(), prisma);
}

export function resolveListPenugasanTargetUseCase() {
  return new ListPenugasanTargetUseCase(buildRepository());
}

export function resolveTerimaPenugasanTargetUseCase() {
  return new TerimaPenugasanTargetUseCase(buildRepository(), prisma);
}

export function resolveAjukanRevisiPenugasanTargetUseCase() {
  return new AjukanRevisiPenugasanTargetUseCase(buildRepository(), prisma);
}

export function resolveApprovePenugasanTargetUseCase() {
  return new ApprovePenugasanTargetUseCase(buildRepository(), prisma);
}

export function resolveRejectPenugasanTargetUseCase() {
  return new RejectPenugasanTargetUseCase(buildRepository(), prisma);
}
