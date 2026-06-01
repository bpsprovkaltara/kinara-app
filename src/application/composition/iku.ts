/**
 * Modul: Composition: iku.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaIKURepository } from "@/infrastructure/database/repositories/PrismaIKURepository";
import { CreateIKUUseCase } from "@/core/use-cases/iku/CreateIKU";
import { ListIKUUseCase } from "@/core/use-cases/iku/ListIKU";
import { GetIKUUseCase } from "@/core/use-cases/iku/GetIKU";
import { UpdateIKUUseCase } from "@/core/use-cases/iku/UpdateIKU";
import { DeleteIKUUseCase } from "@/core/use-cases/iku/DeleteIKU";

function buildRepository() {
  return new PrismaIKURepository(prisma);
}

export function resolveCreateIKUUseCase() {
  return new CreateIKUUseCase(buildRepository());
}

export function resolveListIKUUseCase() {
  return new ListIKUUseCase(buildRepository());
}

export function resolveGetIKUUseCase() {
  return new GetIKUUseCase(buildRepository());
}

export function resolveUpdateIKUUseCase() {
  return new UpdateIKUUseCase(buildRepository());
}

export function resolveDeleteIKUUseCase() {
  return new DeleteIKUUseCase(buildRepository());
}
