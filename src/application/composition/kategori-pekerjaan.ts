/**
 * Modul: Composition: kategori-pekerjaan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaKategoriPekerjaanRepository } from '@/infrastructure/database/repositories/PrismaKategoriPekerjaanRepository';
import { ListKategoriPekerjaanUseCase } from '@/core/use-cases/kategori-pekerjaan/ListKategoriPekerjaan';

function repo() {
  return new PrismaKategoriPekerjaanRepository(prisma);
}

export function resolveListKategoriPekerjaanUseCase() {
  return new ListKategoriPekerjaanUseCase(repo());
}
