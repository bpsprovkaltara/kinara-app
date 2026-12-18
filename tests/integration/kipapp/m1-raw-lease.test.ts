import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ConflictError } from '@/application/errors/ConflictError';
import { KipappLeaseLostError, type EntryRunResult } from '@/application/services/kipapp/kipapp-entry';
import { acquireForImport, acquireForReprocess, fenceFor, finalizeRun } from '@/application/services/kipapp/kipapp-raw-lease';
import { runPrefix } from './m1-graph';

const prisma = new PrismaClient();
const okRun: EntryRunResult = { status: 'OK', counters: { inserted: 1, updated: 0, skipped: 0, failed: 0 }, errorDetails: [], committedUnits: 1, warnings: [] };
const keyFor = (prefix: string, scope = 'rk_proyek') => ({ scope, source: 'test', externalKey: `lease-${prefix}`, payloadHash: `hash-${prefix}`, payload: [{ n: prefix }] });

describe('lease raw payload KIPAPP', () => {
  afterAll(async () => { await prisma.$disconnect(); });

  it('raw baru PROCESSING; raw identik sedang diproses → Conflict tanpa raw ganda', async () => {
    const key = keyFor(runPrefix());
    const lease = await acquireForImport(prisma, key);
    expect(lease.reused).toBe(false);
    expect(await prisma.kipappRawPayload.findUniqueOrThrow({ where: { id: lease.rawPayloadId } })).toMatchObject({ processStatus: 'PROCESSING', leaseToken: lease.token });

    await expect(acquireForImport(prisma, key)).rejects.toBeInstanceOf(ConflictError);
    expect(await prisma.kipappRawPayload.count({ where: { externalKey: key.externalKey } })).toBe(1);
  });

  it('raw OK dipakai ulang hanya untuk konteks sama; percobaan baru mereset counter & error', async () => {
    const key = keyFor(runPrefix());
    const first = await acquireForImport(prisma, key);
    await finalizeRun(prisma, first, { ...okRun, status: 'PARTIAL', errorDetails: [{ entryIndex: 0, code: 'PARENT_MISSING', message: 'x' }], errorMessage: 'x' });
    await prisma.kipappRawPayload.update({ where: { id: first.rawPayloadId }, data: { processStatus: 'OK' } });

    const reused = await acquireForImport(prisma, key);
    expect(reused).toMatchObject({ reused: true, rawPayloadId: first.rawPayloadId, batchId: first.batchId });
    expect(await prisma.kipappImportBatch.findUniqueOrThrow({ where: { id: first.batchId } })).toMatchObject({
      status: 'RUNNING', inserted: 0, failed: 0, errorMessage: null, errorDetails: null, finishedAt: null,
    });
    await finalizeRun(prisma, reused, okRun);

    const otherScope = await acquireForImport(prisma, { ...key, scope: 'proyek' });
    expect(otherScope.reused).toBe(false);
    expect(otherScope.rawPayloadId).not.toBe(first.rawPayloadId);
  });

  it('lease kedaluwarsa dapat diambil alih; token lama tidak bisa write maupun finalisasi', async () => {
    const stale = await acquireForImport(prisma, keyFor(runPrefix()));
    await prisma.$executeRaw`UPDATE "kipapp_raw_payload" SET "lease_expires_at" = NOW() - INTERVAL '1 second' WHERE "id" = ${stale.rawPayloadId}`;
    const fresh = await acquireForReprocess(prisma, stale.rawPayloadId);
    if (!fresh) throw new Error('lease baru tidak terbentuk');
    expect(fresh.token).not.toBe(stale.token);

    await expect(prisma.$transaction((tx) => fenceFor(stale)(tx))).rejects.toBeInstanceOf(KipappLeaseLostError);
    await expect(finalizeRun(prisma, stale, okRun)).rejects.toBeInstanceOf(KipappLeaseLostError);
    expect((await prisma.kipappImportBatch.findUniqueOrThrow({ where: { id: stale.batchId } })).status).toBe('RUNNING');

    await prisma.$transaction((tx) => fenceFor(fresh)(tx));
    await finalizeRun(prisma, fresh, okRun);
    expect(await prisma.kipappRawPayload.findUniqueOrThrow({ where: { id: stale.rawPayloadId } })).toMatchObject({ processStatus: 'OK', leaseToken: null });
  });

  it('reprocess raw yang tidak ada → null', async () => {
    expect(await acquireForReprocess(prisma, '00000000-0000-0000-0000-000000000000')).toBeNull();
  });
});
