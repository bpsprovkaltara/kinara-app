/**
 * Modul: ActivityLog writer (prototype ADR 0003)
 * Tanggung jawab: Menulis baris audit trail DI DALAM transaksi pemanggil
 *   sehingga rollback transaksi bisnis juga menghapus log (konsistensi
 *   in-tx). Prototype terpasang untuk entity Pegawai (update + softDelete).
 *
 * Konvensi (ditetapkan ADR 0003):
 * - verb: `<entity>.<aksi>` — mis. `pegawai.update`, `pegawai.delete`.
 * - oldValue/newValue: string — nilai non-string diserialisasi JSON.
 * - epoch: unix epoch detik (Date.now()/1000).
 * - actorId: WAJIB (FK ke User) — belum ada aktor sistem; batch integrasi
 *   (Menara/KIPAPP) memerlukan keputusan user sistem (lihat open questions).
 */
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

type TxClient = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

/** Entri satu baris audit (field-level untuk diff update). */
export interface ActivityLogEntry {
  entityType: string;
  entityId: string;
  actorId: string;
  verb: string;
  field?: string | null;
  oldValue?: unknown;
  newValue?: unknown;
  comment?: string | null;
  metadata?: Record<string, unknown>;
}

/** Serialisasi nilai diff: null tetap null, string apa adanya, lainnya JSON. */
export function serializeAuditValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

/**
 * Menulis satu baris ActivityLog memakai tx pemanggil. Wajib dipanggil di
 * dalam $transaction yang sama dengan mutasi bisnis yang dicatat.
 */
export async function writeActivityLog(
  tx: TxClient,
  entry: ActivityLogEntry,
): Promise<void> {
  await tx.activityLog.create({
    data: {
      entityType: entry.entityType,
      entityId: entry.entityId,
      actorId: entry.actorId,
      verb: entry.verb,
      field: entry.field ?? null,
      oldValue: serializeAuditValue(entry.oldValue),
      newValue: serializeAuditValue(entry.newValue),
      comment: entry.comment ?? null,
      metadata: (entry.metadata ?? {}) as object,
      epoch: Date.now() / 1000,
    },
  });
}
