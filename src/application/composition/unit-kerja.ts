/**
 * Modul: Composition: unit-kerja.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaUnitKerjaRepository } from "@/infrastructure/database/repositories/PrismaUnitKerjaRepository";
import { CreateUnitKerjaUseCase } from "@/core/use-cases/unit-kerja/CreateUnitKerja";
import { UpdateUnitKerjaUseCase } from "@/core/use-cases/unit-kerja/UpdateUnitKerja";

function buildRepository() {
  return new PrismaUnitKerjaRepository(prisma);
}

export function resolveCreateUnitKerjaUseCase() {
  return new CreateUnitKerjaUseCase(buildRepository());
}

export function resolveUpdateUnitKerjaUseCase() {
  return new UpdateUnitKerjaUseCase(buildRepository());
}
