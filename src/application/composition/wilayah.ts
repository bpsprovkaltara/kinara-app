/**
 * Modul: Composition: wilayah.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaWilayahRepository } from '@/infrastructure/database/repositories/PrismaWilayahRepository';
import { CreateWilayahUseCase } from '@/core/use-cases/wilayah/CreateWilayah';
import { ListWilayahUseCase } from '@/core/use-cases/wilayah/ListWilayah';
import { GetWilayahUseCase } from '@/core/use-cases/wilayah/GetWilayah';
import { UpdateWilayahUseCase } from '@/core/use-cases/wilayah/UpdateWilayah';
import { DeleteWilayahUseCase } from '@/core/use-cases/wilayah/DeleteWilayah';

function repo() { return new PrismaWilayahRepository(prisma); }

export function resolveCreateWilayahUseCase() { return new CreateWilayahUseCase(repo()); }
export function resolveListWilayahUseCase() { return new ListWilayahUseCase(repo()); }
export function resolveGetWilayahUseCase() { return new GetWilayahUseCase(repo()); }
export function resolveUpdateWilayahUseCase() { return new UpdateWilayahUseCase(repo()); }
export function resolveDeleteWilayahUseCase() { return new DeleteWilayahUseCase(repo()); }
