/**
 * Modul: Composition: rk-ketua.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaRKKetuaRepository } from "@/infrastructure/database/repositories/PrismaRKKetuaRepository";
import { CreateRKKetuaUseCase } from "@/core/use-cases/rk-ketua/CreateRKKetua";
import { GetRKKetuaUseCase } from "@/core/use-cases/rk-ketua/GetRKKetua";
import { ListRKKetuaUseCase } from "@/core/use-cases/rk-ketua/ListRKKetua";
import { UpdateRKKetuaUseCase } from "@/core/use-cases/rk-ketua/UpdateRKKetua";
import { DeleteRKKetuaUseCase } from "@/core/use-cases/rk-ketua/DeleteRKKetua";

function buildRepository() {
  return new PrismaRKKetuaRepository(prisma);
}

/** Resolver repository RK Ketua untuk query scoped (findAllInScope/findByIdInScope) di route. */
export function resolveRKKetuaRepository() {
  return buildRepository();
}

export function resolveCreateRKKetuaUseCase() {
  return new CreateRKKetuaUseCase(buildRepository());
}

export function resolveGetRKKetuaUseCase() {
  return new GetRKKetuaUseCase(buildRepository());
}

export function resolveListRKKetuaUseCase() {
  return new ListRKKetuaUseCase(buildRepository());
}

export function resolveUpdateRKKetuaUseCase() {
  return new UpdateRKKetuaUseCase(buildRepository());
}

export function resolveDeleteRKKetuaUseCase() {
  return new DeleteRKKetuaUseCase(buildRepository());
}
