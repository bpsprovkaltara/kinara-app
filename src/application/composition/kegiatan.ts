import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaKegiatanRepository } from '@/infrastructure/database/repositories/PrismaKegiatanRepository';
import { PrismaKegiatanRKAnggotaRepository } from '@/infrastructure/database/repositories/PrismaKegiatanRKAnggotaRepository';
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
function buildJoinRepo() {
  return new PrismaKegiatanRKAnggotaRepository(prisma);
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
  return new AssignRKAnggotaUseCase(buildJoinRepo());
}
export function resolveUnassignRKAnggotaUseCase() {
  return new UnassignRKAnggotaUseCase(buildJoinRepo());
}
