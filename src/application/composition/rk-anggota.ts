/**
 * Modul: Composition: rk-anggota.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaRKAnggotaRepository } from "@/infrastructure/database/repositories/PrismaRKAnggotaRepository";
import { PrismaAnggotaRKAnggotaRepository } from "@/infrastructure/database/repositories/PrismaAnggotaRKAnggotaRepository";
import { CreateRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/CreateRKAnggota";
import { GetRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/GetRKAnggota";
import { ListRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/ListRKAnggota";
import { UpdateRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/UpdateRKAnggota";
import { DeleteRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/DeleteRKAnggota";
import { AddAnggotaRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/AddAnggotaRKAnggota";
import { RemoveAnggotaRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/RemoveAnggotaRKAnggota";

function buildRepository() {
  return new PrismaRKAnggotaRepository(prisma);
}

function buildAnggotaRepository() {
  return new PrismaAnggotaRKAnggotaRepository(prisma);
}

/** Resolver repository anggota RK Anggota untuk operasi list di route. */
export function resolveAnggotaRKAnggotaRepository() {
  return buildAnggotaRepository();
}

/** Resolver repository RK Anggota untuk query scoped (findByIdInScope) di route. */
export function resolveRKAnggotaRepository() {
  return buildRepository();
}

export function resolveCreateRKAnggotaUseCase() {
  return new CreateRKAnggotaUseCase(buildRepository());
}

export function resolveGetRKAnggotaUseCase() {
  return new GetRKAnggotaUseCase(buildRepository());
}

export function resolveListRKAnggotaUseCase() {
  return new ListRKAnggotaUseCase(buildRepository());
}

export function resolveUpdateRKAnggotaUseCase() {
  return new UpdateRKAnggotaUseCase(buildRepository());
}

export function resolveDeleteRKAnggotaUseCase() {
  return new DeleteRKAnggotaUseCase(buildRepository());
}

export function resolveAddAnggotaRKAnggotaUseCase() {
  return new AddAnggotaRKAnggotaUseCase(buildAnggotaRepository());
}

export function resolveRemoveAnggotaRKAnggotaUseCase() {
  return new RemoveAnggotaRKAnggotaUseCase(buildAnggotaRepository());
}
