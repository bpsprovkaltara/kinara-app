/**
 * Modul: Composition: kegiatan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaKegiatanRepository } from '@/infrastructure/database/repositories/PrismaKegiatanRepository';
import { CreateKegiatanUseCase } from '@/core/use-cases/kegiatan/CreateKegiatan';
import { GetKegiatanUseCase } from '@/core/use-cases/kegiatan/GetKegiatan';
import { ListKegiatanUseCase } from '@/core/use-cases/kegiatan/ListKegiatan';
import { UpdateKegiatanUseCase } from '@/core/use-cases/kegiatan/UpdateKegiatan';
import { DeleteKegiatanUseCase } from '@/core/use-cases/kegiatan/DeleteKegiatan';
import { AssignRKAnggotaUseCase } from '@/core/use-cases/kegiatan/AssignRKAnggota';
import { UnassignRKAnggotaUseCase } from '@/core/use-cases/kegiatan/UnassignRKAnggota';

function buildRepo() {
  return new PrismaKegiatanRepository(prisma);
}

/** Join table removed; assign/unassign are compatibility no-ops. */
const noopJoinRepo = {
  assign: async () => [],
  unassign: async () => {},
  listByKegiatan: async () => [],
  listByRKAnggota: async () => [],
  findById: async () => null,
  findByPair: async () => null,
};

/** Resolver repository kegiatan untuk query scoped (findByIdInScope) di route. */
export function resolveKegiatanRepository() {
  return buildRepo();
}

export function resolveCreateKegiatanUseCase() {
  return new CreateKegiatanUseCase(buildRepo());
}
export function resolveGetKegiatanUseCase() {
  return new GetKegiatanUseCase(buildRepo());
}
export function resolveListKegiatanUseCase() {
  return new ListKegiatanUseCase(buildRepo());
}
export function resolveUpdateKegiatanUseCase() {
  return new UpdateKegiatanUseCase(buildRepo());
}
export function resolveDeleteKegiatanUseCase() {
  return new DeleteKegiatanUseCase(buildRepo());
}
export function resolveAssignRKAnggotaUseCase() {
  return new AssignRKAnggotaUseCase(noopJoinRepo as any);
}
export function resolveUnassignRKAnggotaUseCase() {
  return new UnassignRKAnggotaUseCase(noopJoinRepo as any);
}
