/**
 * Modul: Composition: tim.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaTimRepository } from "@/infrastructure/database/repositories/PrismaTimRepository";
import { PrismaIKURepository } from "@/infrastructure/database/repositories/PrismaIKURepository";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { CreateTimUseCase } from "@/core/use-cases/tim/CreateTim";
import { ListTimUseCase } from "@/core/use-cases/tim/ListTim";
import { GetTimUseCase } from "@/core/use-cases/tim/GetTim";
import { UpdateTimUseCase } from "@/core/use-cases/tim/UpdateTim";
import { DeleteTimUseCase } from "@/core/use-cases/tim/DeleteTim";

function buildRepository() {
  return new PrismaTimRepository(prisma);
}

export function resolveCreateTimUseCase() {
  return new CreateTimUseCase(
    buildRepository(),
    new PrismaIKURepository(prisma),
    new PrismaPegawaiRepository(prisma),
  );
}

export function resolveListTimUseCase() {
  return new ListTimUseCase(buildRepository());
}

export function resolveGetTimUseCase() {
  return new GetTimUseCase(buildRepository());
}

export function resolveUpdateTimUseCase() {
  return new UpdateTimUseCase(buildRepository());
}

export function resolveDeleteTimUseCase() {
  return new DeleteTimUseCase(buildRepository());
}
