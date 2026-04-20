import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaTimRepository } from "@/infrastructure/database/repositories/PrismaTimRepository";
import { CreateTimUseCase } from "@/core/use-cases/tim/CreateTim";
import { ListTimUseCase } from "@/core/use-cases/tim/ListTim";
import { GetTimUseCase } from "@/core/use-cases/tim/GetTim";
import { UpdateTimUseCase } from "@/core/use-cases/tim/UpdateTim";
import { DeleteTimUseCase } from "@/core/use-cases/tim/DeleteTim";

function buildRepository() {
  return new PrismaTimRepository(prisma);
}

export function resolveCreateTimUseCase() {
  return new CreateTimUseCase(buildRepository());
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
