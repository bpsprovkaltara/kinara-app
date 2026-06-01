/**
 * Modul: Composition: jabatan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaJabatanRepository } from '@/infrastructure/database/repositories/PrismaJabatanRepository';
import { CreateJabatanUseCase } from '@/core/use-cases/jabatan/CreateJabatan';
import { ListJabatanUseCase } from '@/core/use-cases/jabatan/ListJabatan';
import { GetJabatanUseCase } from '@/core/use-cases/jabatan/GetJabatan';
import { UpdateJabatanUseCase } from '@/core/use-cases/jabatan/UpdateJabatan';
import { DeleteJabatanUseCase } from '@/core/use-cases/jabatan/DeleteJabatan';

function repo() { return new PrismaJabatanRepository(prisma); }

export function resolveCreateJabatanUseCase() { return new CreateJabatanUseCase(repo()); }
export function resolveListJabatanUseCase() { return new ListJabatanUseCase(repo()); }
export function resolveGetJabatanUseCase() { return new GetJabatanUseCase(repo()); }
export function resolveUpdateJabatanUseCase() { return new UpdateJabatanUseCase(repo()); }
export function resolveDeleteJabatanUseCase() { return new DeleteJabatanUseCase(repo()); }
