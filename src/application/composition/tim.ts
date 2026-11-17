/**
 * Modul: Composition: tim.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaTimRepository } from "@/infrastructure/database/repositories/PrismaTimRepository";
import { PrismaIKURepository } from "@/infrastructure/database/repositories/PrismaIKURepository";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { PrismaAnggotaTimRepository } from "@/infrastructure/database/repositories/PrismaAnggotaTimRepository";
import { CreateTimUseCase } from "@/core/use-cases/tim/CreateTim";
import { ListTimUseCase } from "@/core/use-cases/tim/ListTim";
import { GetTimUseCase } from "@/core/use-cases/tim/GetTim";
import { UpdateTimUseCase } from "@/core/use-cases/tim/UpdateTim";
import { DeleteTimUseCase } from "@/core/use-cases/tim/DeleteTim";
import { AddAnggotaTimUseCase } from "@/core/use-cases/tim/AddAnggotaTim";
import { UpdateAnggotaTimUseCase } from "@/core/use-cases/tim/UpdateAnggotaTim";
import { UpdateAnggotaTimStatusUseCase } from "@/core/use-cases/tim/UpdateAnggotaTimStatus";
import { RemoveAnggotaTimUseCase } from "@/core/use-cases/tim/RemoveAnggotaTim";

function buildRepository() {
  return new PrismaTimRepository(prisma);
}

function buildAnggotaRepository() {
  return new PrismaAnggotaTimRepository(prisma);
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

export function resolveAddAnggotaTimUseCase() {
  return new AddAnggotaTimUseCase(
    buildAnggotaRepository(),
    new PrismaPegawaiRepository(prisma),
  );
}

export function resolveUpdateAnggotaTimUseCase() {
  return new UpdateAnggotaTimUseCase(
    buildAnggotaRepository(),
    new PrismaPegawaiRepository(prisma),
  );
}

/** Use case ubah status lapangan + catatan anggota tim (issue #54). */
export function resolveUpdateAnggotaTimStatusUseCase() {
  return new UpdateAnggotaTimStatusUseCase(buildAnggotaRepository());
}

export function resolveRemoveAnggotaTimUseCase() {
  return new RemoveAnggotaTimUseCase(buildAnggotaRepository());
}

/** Mengekspos repository AnggotaTim untuk operasi read langsung di route (tanpa use case). */
export function resolveAnggotaTimRepository() {
  return buildAnggotaRepository();
}
