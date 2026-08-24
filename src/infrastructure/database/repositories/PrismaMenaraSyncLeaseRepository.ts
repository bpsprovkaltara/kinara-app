/**
 * Modul: lease database sinkronisasi Menara.
 * Token berfungsi sebagai fencing agar worker kedaluwarsa tidak dapat commit.
 */
import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

export class MenaraLeaseConflictError extends Error {
  readonly code = 'SYNC_ALREADY_RUNNING';
  constructor() { super('Sinkronisasi Menara sedang berjalan'); this.name = 'MenaraLeaseConflictError'; }
}

type LeaseRow = { lease_token: string; cursor: bigint | null };

/** Menyediakan acquire/renew/finalize atomik pada singleton state Menara. */
export class PrismaMenaraSyncLeaseRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async acquireLease(mode: 'snapshot' | 'incremental', ttlMs: number): Promise<{ token: string; cursor: string | null }> {
    const token = randomUUID();
    const rows = await this.prisma.$queryRaw<LeaseRow[]>`
      INSERT INTO "menara_sync_state" ("id", "status", "mode", "lease_token", "lease_expires_at", "last_attempt_at", "created_at", "updated_at")
      VALUES ('menara', 'RUNNING', ${mode}, ${token}, NOW() + (${ttlMs} * INTERVAL '1 millisecond'), NOW(), NOW(), NOW())
      ON CONFLICT ("id") DO UPDATE SET
        "status" = 'RUNNING', "mode" = EXCLUDED."mode", "lease_token" = EXCLUDED."lease_token",
        "lease_expires_at" = EXCLUDED."lease_expires_at", "last_attempt_at" = NOW(), "updated_at" = NOW()
      WHERE "menara_sync_state"."lease_expires_at" IS NULL OR "menara_sync_state"."lease_expires_at" <= NOW()
      RETURNING "lease_token", "cursor"
    `;
    if (!rows[0]) throw new MenaraLeaseConflictError();
    return { token: rows[0].lease_token, cursor: rows[0].cursor?.toString() ?? null };
  }

  async renewLease(token: string, ttlMs: number): Promise<void> {
    const count = await this.prisma.$executeRaw`
      UPDATE "menara_sync_state" SET "lease_expires_at" = NOW() + (${ttlMs} * INTERVAL '1 millisecond'), "updated_at" = NOW()
      WHERE "id" = 'menara' AND "status" = 'RUNNING' AND "lease_token" = ${token} AND "lease_expires_at" > NOW()
    `;
    if (count !== 1) throw new MenaraLeaseConflictError();
  }

  async complete(token: string, input: { cursor?: string; summary: unknown; recordSuccess?: boolean }): Promise<void> {
    const summary = JSON.stringify(input.summary);
    const cursor = input.cursor ?? null;
    const count = await this.prisma.$executeRaw`
      UPDATE "menara_sync_state" SET "status" = 'SUCCEEDED',
        "cursor" = COALESCE(${cursor}::bigint, "cursor"), "summary" = ${summary}::jsonb,
        "last_success_at" = CASE WHEN ${input.recordSuccess !== false} THEN NOW() ELSE "last_success_at" END,
        "last_error" = NULL, "lease_token" = NULL, "lease_expires_at" = NULL, "updated_at" = NOW()
      WHERE "id" = 'menara' AND "status" = 'RUNNING' AND "lease_token" = ${token} AND "lease_expires_at" > NOW()
    `;
    if (count !== 1) throw new MenaraLeaseConflictError();
  }

  async fail(token: string, safeError: string): Promise<void> {
    // Fail hanya boleh melepas lease milik worker ini; lease pengganti tidak disentuh.
    await this.prisma.menaraSyncState.updateMany({ where: { id: 'menara', leaseToken: token }, data: { status: 'FAILED', lastFailureAt: new Date(), lastError: safeError.slice(0, 200), leaseToken: null, leaseExpiresAt: null } });
  }
}
