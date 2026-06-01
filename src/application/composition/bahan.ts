/**
 * Modul: Composition: bahan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaBahanRepository } from '@/infrastructure/database/repositories/PrismaBahanRepository';
import { CreateBahanUseCase } from '@/core/use-cases/bahan/CreateBahan';
import { ListBahanUseCase } from '@/core/use-cases/bahan/ListBahan';
import { GetBahanUseCase } from '@/core/use-cases/bahan/GetBahan';
import { UpdateBahanUseCase } from '@/core/use-cases/bahan/UpdateBahan';
import { DeleteBahanUseCase } from '@/core/use-cases/bahan/DeleteBahan';

function repo() {
  return new PrismaBahanRepository(prisma);
}

export function resolveCreateBahanUseCase() { return new CreateBahanUseCase(repo()); }
export function resolveListBahanUseCase() { return new ListBahanUseCase(repo()); }
export function resolveGetBahanUseCase() { return new GetBahanUseCase(repo()); }
export function resolveUpdateBahanUseCase() { return new UpdateBahanUseCase(repo()); }
export function resolveDeleteBahanUseCase() { return new DeleteBahanUseCase(repo()); }
export function resolveBahanRepository() { return repo(); }
