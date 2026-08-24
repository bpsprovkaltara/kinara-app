/**
 * Modul: Composition: proyek.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaProyekRepository } from "@/infrastructure/database/repositories/PrismaProyekRepository";
import { CreateProyekUseCase } from "@/core/use-cases/proyek/CreateProyek";
import { GetProyekUseCase } from "@/core/use-cases/proyek/GetProyek";
import { ListProyekUseCase } from "@/core/use-cases/proyek/ListProyek";
import { UpdateProyekUseCase } from "@/core/use-cases/proyek/UpdateProyek";
import { DeleteProyekUseCase } from "@/core/use-cases/proyek/DeleteProyek";

function buildRepository() {
  return new PrismaProyekRepository(prisma);
}

/** Mengekspos repository untuk route yang butuh akses langsung (mis. read-model detail). */
export function resolveProyekRepository() {
  return buildRepository();
}

export function resolveCreateProyekUseCase() {
  return new CreateProyekUseCase(buildRepository());
}

export function resolveGetProyekUseCase() {
  return new GetProyekUseCase(buildRepository());
}

export function resolveListProyekUseCase() {
  return new ListProyekUseCase(buildRepository());
}

export function resolveUpdateProyekUseCase() {
  return new UpdateProyekUseCase(buildRepository());
}

export function resolveDeleteProyekUseCase() {
  return new DeleteProyekUseCase(buildRepository());
}
