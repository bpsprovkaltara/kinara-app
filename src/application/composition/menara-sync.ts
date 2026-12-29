/**
 * Modul: composition root integrasi Menara.
 * Seluruh route berbagi client, repository, dan singleton state database yang sama.
 */
import { prisma } from '@/infrastructure/database/prisma/client';
import { MenaraClient } from '@/infrastructure/menara/menara-client';
import { MenaraSyncService } from '@/application/services/menara-sync-service';
import { PrismaMenaraSyncRepository } from '@/infrastructure/database/repositories/PrismaMenaraSyncRepository';
import { isMenaraReadOnly } from '@/shared/config/menara-feature';

/** Menyusun service saat request agar validasi env terjadi di boundary eksekusi. */
export function resolveMenaraSyncService(): MenaraSyncService {
  const client = new MenaraClient({
    baseUrl: process.env.MENARA_BASE_URL ?? '',
    apiKey: process.env.MENARA_API_KEY ?? '',
  });
  return new MenaraSyncService(new PrismaMenaraSyncRepository(prisma), client);
}

/** Status publik admin dengan BigInt dinormalisasi menjadi string JSON-safe. */
export async function getMenaraSyncStatus() {
  const state = await prisma.menaraSyncState.findUnique({ where: { id: 'menara' } });
  if (!state) return { status: 'IDLE', cursor: null, isStale: true, lastSuccessAt: null, summary: null, conflicts: [], readOnly: isMenaraReadOnly() };
  const isStale = !state.lastSuccessAt || Date.now() - state.lastSuccessAt.getTime() > 30 * 60_000;
  return {
    status: state.status, mode: state.mode, cursor: state.cursor?.toString() ?? null,
    lastAttemptAt: state.lastAttemptAt, lastSuccessAt: state.lastSuccessAt, lastFailureAt: state.lastFailureAt,
    lastError: state.lastError, summary: state.summary, conflicts: state.conflicts, isStale, readOnly: isMenaraReadOnly(),
  };
}

/** Mengganti crosswalk eksplisit secara atomik tanpa menebak dari kode BPS. */
export async function saveMenaraUnitMappings(mappings: Array<{ menaraUnitKerjaId: string; unitKerjaId: string }>) {
  return prisma.$transaction(async (tx) => {
    const targets = await tx.unitKerja.findMany({ where: { id: { in: mappings.map((item) => item.unitKerjaId) }, deletedAt: null }, select: { id: true } });
    if (targets.length !== new Set(mappings.map((item) => item.unitKerjaId)).size) throw new Error('UNIT_KERJA_NOT_FOUND');
    for (const mapping of mappings) {
      await tx.unitKerja.updateMany({ where: { menaraUnitKerjaId: mapping.menaraUnitKerjaId, id: { not: mapping.unitKerjaId } }, data: { menaraUnitKerjaId: null } });
      await tx.unitKerja.update({ where: { id: mapping.unitKerjaId }, data: { menaraUnitKerjaId: mapping.menaraUnitKerjaId } });
    }
    return { mapped: mappings.length };
  });
}
