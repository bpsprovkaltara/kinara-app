/**
 * Modul: kipapp-import-service.ts
 * Tanggung jawab: orkestrasi impor & reprocess payload KIPAPP (spec M1 §4.4–§5):
 * dedup/lease raw → runner entri per scope → finalisasi raw+batch → invalidasi cache.
 * Satu raw tidak pernah diproses bersamaan; hasil hanya ditulis pemegang lease.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type { KipappScope } from '@/shared/validations/kipapp.validation';
import { hashKipappPayload } from '@/application/services/kipapp/kipapp-hash';
import {
  KipappLeaseLostError,
  errorRun,
  type EntryErrorDetail,
  type EntryRunResult,
  type ImportCounters,
  type ImportStatus,
} from '@/application/services/kipapp/kipapp-entry';
import {
  KIPAPP_LEASE_TTL_MS,
  acquireForImport,
  acquireForReprocess,
  fenceFor,
  finalizeRun,
  type RawLease,
} from '@/application/services/kipapp/kipapp-raw-lease';
import { runScope } from '@/application/services/kipapp/kipapp-scopes';
import { filterKipappPayloadByAuthorizedTeams } from '@/application/services/kipapp/kipapp-import-scope-policy';
import { NotFoundError } from '@/application/errors/NotFoundError';

export type { ImportCounters } from '@/application/services/kipapp/kipapp-entry';

export type ImportResult = {
  batchId: string;
  rawPayloadId: string;
  status: ImportStatus;
  counters: ImportCounters;
  errorMessage?: string;
  errorDetails: EntryErrorDetail[];
  /** true bila raw yang sudah ada dipakai ulang (dedup sukses atau reprocess). */
  reused: boolean;
  warnings: string[];
};

export type KipappImportDeps = {
  prisma: PrismaClient;
  invalidateCaches: () => Promise<void>;
  leaseTtlMs?: number;
};

export type KipappImportInput = {
  scope: KipappScope;
  source: string;
  payload: unknown[];
  externalKey?: string;
  createdById?: string;
  /** Pembatasan cakupan tim KIPAPP (defense-in-depth untuk impor oleh Ketua Tim). */
  allowedKipappTimIds?: ReadonlySet<string>;
};

function toResult(lease: RawLease, run: EntryRunResult): ImportResult {
  return {
    batchId: lease.batchId,
    rawPayloadId: lease.rawPayloadId,
    status: run.status,
    counters: run.counters,
    errorMessage: run.errorMessage,
    errorDetails: run.errorDetails,
    reused: lease.reused,
    warnings: run.warnings,
  };
}

/**
 * Membuat service impor KIPAPP. Konflik lease (raw sedang diproses) dilempar sebagai
 * `ConflictError` agar route memetakan ke 409.
 */
export function createKipappImportService(deps: KipappImportDeps) {
  const ttlMs = deps.leaseTtlMs ?? KIPAPP_LEASE_TTL_MS;

  async function processLease(lease: RawLease): Promise<ImportResult> {
    let run: EntryRunResult | undefined;
    try {
      run = await runScope(deps.prisma, lease.scope, lease.payload, fenceFor(lease, ttlMs));
      await finalizeRun(deps.prisma, lease, run);
      return toResult(lease, run);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Pemrosesan KIPAPP gagal';
      const failed: EntryRunResult = { ...(run ?? errorRun(message)), status: 'ERROR', errorMessage: message };
      if (!(error instanceof KipappLeaseLostError)) {
        try {
          await finalizeRun(deps.prisma, lease, failed);
        } catch {
          // Lease hilang atau DB tidak tersedia: raw tetap PROCESSING sampai lease kedaluwarsa, lalu dapat di-reprocess.
        }
      }
      // Lease hilang berarti worker lain memiliki raw ini; hasil percobaan ini sengaja tidak dipersist.
      return toResult(lease, failed);
    } finally {
      // Invalidasi tetap berjalan walau finalisasi gagal, selama ada write entri yang sudah commit.
      if (run && run.committedUnits > 0) await deps.invalidateCaches();
    }
  }

  return {
    async importPayload(input: KipappImportInput): Promise<ImportResult> {
      let effectivePayload = input.payload;
      let filteredOutCount = 0;

      if (input.allowedKipappTimIds) {
        const filtered = filterKipappPayloadByAuthorizedTeams(
          input.payload,
          input.allowedKipappTimIds,
        );
        effectivePayload = filtered.allowedPayload;
        filteredOutCount = filtered.filteredOutCount;
      }

      const lease = await acquireForImport(
        deps.prisma,
        {
          scope: input.scope,
          source: input.source,
          externalKey: input.externalKey ?? null,
          payloadHash: hashKipappPayload(effectivePayload),
          payload: effectivePayload,
          createdById: input.createdById,
        },
        ttlMs,
      );
      const result = await processLease(lease);
      if (filteredOutCount > 0) {
        return {
          ...result,
          warnings: [
            ...result.warnings,
            `${filteredOutCount} entri di luar cakupan tim Anda diabaikan.`,
          ],
        };
      }
      return result;
    },

    async reprocess(rawPayloadId: string): Promise<ImportResult> {
      const lease = await acquireForReprocess(deps.prisma, rawPayloadId, ttlMs);
      // Raw yang tidak ada bukan kegagalan pipa. Route memetakan NotFoundError ke 404.
      if (!lease) throw new NotFoundError('Raw payload not found');
      return processLease(lease);
    },
  };
}

export type KipappImportService = ReturnType<typeof createKipappImportService>;
