/**
 * Modul: lease & dedup raw payload KIPAPP (spec M1 §4.4).
 * Token lease berfungsi sebagai fencing (pola `PrismaMenaraSyncLeaseRepository`):
 * setiap transaksi entri memverifikasi token di transaksi yang sama, sehingga worker
 * kedaluwarsa tidak dapat commit. Waktu lease memakai jam database (NOW()).
 */

import { randomUUID } from 'node:crypto';
import { Prisma, type PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ConflictError } from '@/application/errors/ConflictError';
import {
  KipappLeaseLostError,
  type EntryRunResult,
  type Fence,
  type Tx,
} from '@/application/services/kipapp/kipapp-entry';

export const KIPAPP_LEASE_TTL_MS = 5 * 60_000;

export type RawLease = {
  rawPayloadId: string;
  batchId: string;
  token: string;
  scope: string;
  payload: unknown;
  reused: boolean;
};

export type DedupKey = { scope: string; source: string; externalKey: string | null; payloadHash: string };

async function claimRaw(tx: Tx, rawPayloadId: string, ttlMs: number): Promise<string> {
  const token = randomUUID();
  const claimed = await tx.$executeRaw`
    UPDATE "kipapp_raw_payload"
    SET "process_status" = 'PROCESSING', "lease_token" = ${token},
        "lease_expires_at" = NOW() + (${ttlMs} * INTERVAL '1 millisecond'),
        "processed_at" = NULL, "error_message" = NULL
    WHERE "id" = ${rawPayloadId} AND ("lease_expires_at" IS NULL OR "lease_expires_at" <= NOW())
  `;
  if (claimed !== 1) {
    throw new ConflictError('Raw payload KIPAPP sedang diproses; coba lagi setelah selesai', { rawPayloadId });
  }
  return token;
}

/** Counter/status mewakili percobaan terakhir; metadata penerimaan (startedAt, createdById) tetap. */
async function resetBatchAttempt(tx: Tx, batchId: string): Promise<void> {
  await tx.kipappImportBatch.update({
    where: { id: batchId },
    data: {
      status: 'RUNNING', finishedAt: null, inserted: 0, updated: 0, skipped: 0, failed: 0,
      errorMessage: null, errorDetails: Prisma.DbNull,
    },
  });
}

/**
 * Reuse raw sukses untuk konteks (scope, source, externalKey, hash) yang sama, atau buat raw baru.
 * Raw yang dipakai ulang tetap dievaluasi ulang terhadap state saat ini oleh pemanggil.
 */
export async function acquireForImport(
  prisma: PrismaClient,
  key: DedupKey & { payload: unknown; createdById?: string },
  ttlMs = KIPAPP_LEASE_TTL_MS,
): Promise<RawLease> {
  return prisma.$transaction(async (tx) => {
    // Serialisasi per kunci dedup: request identik bersamaan menunggu di sini, bukan membuat raw ganda.
    const lockKey = JSON.stringify([key.scope, key.source, key.externalKey, key.payloadHash]);
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lockKey}::text, 0))`;

    const existing = await tx.kipappRawPayload.findFirst({
      where: {
        scope: key.scope,
        externalKey: key.externalKey,
        payloadHash: key.payloadHash,
        processStatus: { in: ['OK', 'PROCESSING'] },
        batch: { source: key.source },
      },
      orderBy: { receivedAt: 'desc' },
    });
    if (existing) {
      const token = await claimRaw(tx, existing.id, ttlMs);
      await resetBatchAttempt(tx, existing.batchId);
      return { rawPayloadId: existing.id, batchId: existing.batchId, token, scope: existing.scope, payload: existing.payload, reused: true };
    }

    const batch = await tx.kipappImportBatch.create({
      data: { source: key.source, scope: key.scope, startedAt: new Date(), status: 'RUNNING', rawCount: 1, createdById: key.createdById },
    });
    const raw = await tx.kipappRawPayload.create({
      data: {
        batchId: batch.id,
        scope: key.scope,
        externalKey: key.externalKey,
        payload: key.payload as Prisma.InputJsonValue,
        payloadHash: key.payloadHash,
        receivedAt: new Date(),
        processStatus: 'PROCESSING',
      },
    });
    const token = await claimRaw(tx, raw.id, ttlMs);
    return { rawPayloadId: raw.id, batchId: batch.id, token, scope: key.scope, payload: key.payload, reused: false };
  });
}

/**
 * Menolak raw lama bila tim yang sama sudah punya impor yang lebih baru: memutarnya ulang akan
 * mengembalikan nama lama dan menghidupkan anggota yang sudah keluar. Dibandingkan per `timkerjaid`
 * karena impor satker dan impor ketua memakai `externalKey` berbeda.
 */
async function assertNoNewerImport(tx: Tx, rawPayloadId: string, ttlMs: number): Promise<void> {
  const ttl = Prisma.sql`(${ttlMs} * INTERVAL '1 millisecond')`;
  // Waktu aktivitas terakhir: selesai diproses, atau lease terakhir diperpanjang bila masih berjalan/terputus.
  // Bukan `received_at`: raw yang dipakai ulang menyimpan waktu terima lama, dan nilainya memakai jam aplikasi.
  // Status tidak disaring: impor yang masih berjalan, terputus, atau ERROR bisa sudah menyimpan sebagian entri.
  const [row] = await tx.$queryRaw<{ superseded: boolean }[]>`
    WITH target AS (
      SELECT "id", "scope", "payload", COALESCE("processed_at", "lease_expires_at" - ${ttl}) AS "applied_at"
      FROM "kipapp_raw_payload" WHERE "id" = ${rawPayloadId}
    )
    SELECT EXISTS (
      SELECT 1 FROM target
      JOIN "kipapp_raw_payload" newer
        ON newer."scope" = target."scope" AND newer."id" <> target."id"
        AND COALESCE(newer."processed_at", newer."lease_expires_at" - ${ttl}) > target."applied_at"
      WHERE EXISTS (
        SELECT jsonb_path_query(newer."payload", '$[*].timkerjaid') #>> '{}'
        INTERSECT
        SELECT jsonb_path_query(target."payload", '$[*].timkerjaid') #>> '{}'
      )
    ) AS "superseded"
  `;
  if (row.superseded) {
    throw new ConflictError(
      'Sudah ada impor yang lebih baru untuk tim yang sama. Jalankan Impor lagi dari KIPAPP, bukan memproses ulang data lama.',
      { rawPayloadId },
    );
  }
}

/** Reprocess eksplisit memakai raw apa pun statusnya (termasuk PARTIAL/ERROR), selama belum ada impor yang lebih baru. */
export async function acquireForReprocess(
  prisma: PrismaClient,
  rawPayloadId: string,
  ttlMs = KIPAPP_LEASE_TTL_MS,
): Promise<RawLease | null> {
  return prisma.$transaction(async (tx) => {
    const raw = await tx.kipappRawPayload.findUnique({ where: { id: rawPayloadId } });
    if (!raw) return null;
    await assertNoNewerImport(tx, raw.id, ttlMs);
    const token = await claimRaw(tx, raw.id, ttlMs);
    await resetBatchAttempt(tx, raw.batchId);
    return { rawPayloadId: raw.id, batchId: raw.batchId, token, scope: raw.scope, payload: raw.payload, reused: true };
  });
}

/** Memverifikasi dan memperpanjang lease di dalam transaksi entri (sekaligus mengunci baris raw). */
export function fenceFor(lease: RawLease, ttlMs = KIPAPP_LEASE_TTL_MS): Fence {
  return async (tx) => {
    const renewed = await tx.$executeRaw`
      UPDATE "kipapp_raw_payload"
      SET "lease_expires_at" = NOW() + (${ttlMs} * INTERVAL '1 millisecond')
      WHERE "id" = ${lease.rawPayloadId} AND "lease_token" = ${lease.token} AND "lease_expires_at" > NOW()
    `;
    if (renewed !== 1) throw new KipappLeaseLostError();
  };
}

/** Raw dan batch difinalisasi bersama; hanya pemegang token yang boleh menulis hasil. */
export async function finalizeRun(prisma: PrismaClient, lease: RawLease, run: EntryRunResult): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const errorMessage = run.errorMessage ?? null;
    const released = await tx.$executeRaw`
      UPDATE "kipapp_raw_payload"
      SET "process_status" = ${run.status}, "processed_at" = NOW(), "error_message" = ${errorMessage},
          "lease_token" = NULL, "lease_expires_at" = NULL
      WHERE "id" = ${lease.rawPayloadId} AND "lease_token" = ${lease.token}
    `;
    if (released !== 1) throw new KipappLeaseLostError();
    await tx.kipappImportBatch.update({
      where: { id: lease.batchId },
      data: {
        status: run.status,
        finishedAt: new Date(),
        inserted: run.counters.inserted,
        updated: run.counters.updated,
        skipped: run.counters.skipped,
        failed: run.counters.failed,
        errorMessage,
        errorDetails: run.errorDetails.length > 0 ? (run.errorDetails as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
      },
    });
  });
}
