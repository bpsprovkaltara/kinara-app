/**
 * Modul: Composition: pegawai.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { CreatePegawaiUseCase } from "@/core/use-cases/pegawai/CreatePegawai";
import { ListPegawaiUseCase } from "@/core/use-cases/pegawai/ListPegawai";
import { GetPegawaiUseCase } from "@/core/use-cases/pegawai/GetPegawai";
import { UpdatePegawaiUseCase } from "@/core/use-cases/pegawai/UpdatePegawai";
import { DeletePegawaiUseCase } from "@/core/use-cases/pegawai/DeletePegawai";

function buildRepository() {
  return new PrismaPegawaiRepository(prisma);
}

/** Resolver repository pegawai untuk operasi route yang belum punya use case khusus (reset password, toggle active). */
export function resolvePegawaiRepository() {
  return buildRepository();
}

export function resolveCreatePegawaiUseCase() {
  return new CreatePegawaiUseCase(buildRepository());
}

export function resolveListPegawaiUseCase() {
  return new ListPegawaiUseCase(buildRepository());
}

export function resolveGetPegawaiUseCase() {
  return new GetPegawaiUseCase(buildRepository());
}

export function resolveUpdatePegawaiUseCase() {
  return new UpdatePegawaiUseCase(buildRepository());
}

export function resolveDeletePegawaiUseCase() {
  return new DeletePegawaiUseCase(buildRepository());
}
