import { describe, expect, it } from 'bun:test';
import { z } from 'zod';
import { Prisma, type PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  KipappEntryError,
  KipappLeaseLostError,
  foldDuplicateIds,
  noFence,
  record,
  runEntries,
  singleUnits,
  type Fence,
  type KipappScopeHandler,
} from '@/application/services/kipapp/kipapp-entry';

type Row = { id: string; fail?: 'entry' | 'prisma' | 'fatal' | 'after-write' | 'pool' | 'validation' };

const fakePrisma = {
  $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({ $queryRaw: async () => [] }),
} as unknown as PrismaClient;

const handler: KipappScopeHandler<Row, Row> = {
  schema: z.object({ id: z.string().min(1), fail: z.enum(['entry', 'prisma', 'fatal', 'after-write', 'pool', 'validation']).optional() }),
  prepareUnits: async (_prisma, valid) => ({ units: singleUnits(valid, (row) => row.id), errors: [] }),
  apply: async (_tx, row, counters) => {
    if (row.fail === 'entry') throw new KipappEntryError('PARENT_MISSING', 'induk hilang');
    if (row.fail === 'prisma') {
      throw new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'test', meta: { target: ['code'] } });
    }
    if (row.fail === 'pool') {
      throw new Prisma.PrismaClientKnownRequestError('pool', { code: 'P2024', clientVersion: 'test' });
    }
    if (row.fail === 'validation') throw new Prisma.PrismaClientValidationError('x', { clientVersion: 'test' });
    if (row.fail === 'fatal') throw new Error('koneksi putus');
    record(counters, 'inserted');
    if (row.fail === 'after-write') throw new KipappEntryError('HIERARCHY_CONFLICT', 'konflik setelah write');
  },
};

describe('runEntries', () => {
  it('semua entri sukses → OK', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a' }, { id: 'b' }], noFence);
    expect(run).toMatchObject({ status: 'OK', counters: { inserted: 2, failed: 0 }, committedUnits: 2, errorDetails: [] });
  });

  it('entri invalid di tengah tidak menghalangi entri berikutnya → PARTIAL', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a' }, { id: '' }, { id: 'c' }], noFence);
    expect(run.status).toBe('PARTIAL');
    expect(run.counters).toMatchObject({ inserted: 2, failed: 1 });
    expect(run.errorDetails).toEqual([expect.objectContaining({ entryIndex: 1, code: 'VALIDATION_ERROR' })]);
  });

  it('PrismaClientValidationError di tengah → PARTIAL ENTRY_FAILED tanpa pesan mentah, entri berikutnya commit', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a' }, { id: 'b', fail: 'validation' }, { id: 'c' }], noFence);
    expect(run.status).toBe('PARTIAL');
    expect(run.counters).toMatchObject({ inserted: 2, failed: 1 });
    expect(run.committedUnits).toBe(2);
    expect(run.errorDetails).toEqual([
      { entryIndex: 1, externalId: 'b', code: 'ENTRY_FAILED', message: 'Nilai entri ditolak validasi database' },
    ]);
  });

  it('error entri dan constraint DB dicatat per entri', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a', fail: 'entry' }, { id: 'b', fail: 'prisma' }, { id: 'c' }], noFence);
    expect(run.status).toBe('PARTIAL');
    expect(run.errorDetails.map((d) => [d.entryIndex, d.code, d.externalId])).toEqual([
      [0, 'PARENT_MISSING', 'a'],
      [1, 'ENTRY_FAILED', 'b'],
    ]);
    expect(run.errorMessage).toBe('induk hilang');
  });

  it('counter write yang rollback tidak ikut dihitung', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a', fail: 'after-write' }, { id: 'b' }], noFence);
    expect(run.counters).toMatchObject({ inserted: 1, failed: 1 });
  });

  it('semua entri gagal → ERROR', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: '' }, { id: 'b', fail: 'entry' }], noFence);
    expect(run.status).toBe('ERROR');
    expect(run.committedUnits).toBe(0);
  });

  it('kegagalan infrastruktur menghentikan loop: sisa entri NOT_PROCESSED, commit sebelumnya tetap dilaporkan', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a' }, { id: 'b', fail: 'fatal' }, { id: 'c' }], noFence);
    expect(run.status).toBe('ERROR');
    expect(run.counters).toMatchObject({ inserted: 1, failed: 2 });
    expect(run.errorDetails.map((d) => [d.entryIndex, d.code])).toEqual([[1, 'NOT_PROCESSED'], [2, 'NOT_PROCESSED']]);
    expect(run.errorMessage).toContain('koneksi putus');
  });

  it('P2024 (pool habis) dianggap infrastruktur: loop berhenti, sisa NOT_PROCESSED', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a' }, { id: 'b', fail: 'pool' }, { id: 'c' }], noFence);
    expect(run.status).toBe('ERROR');
    expect(run.counters.inserted).toBe(1);
    expect(run.errorDetails.map((d) => [d.entryIndex, d.code])).toEqual([[1, 'NOT_PROCESSED'], [2, 'NOT_PROCESSED']]);
  });

  it('lease hilang menghentikan loop dengan kode LEASE_LOST', async () => {
    let calls = 0;
    const fence: Fence = async () => { calls += 1; if (calls === 2) throw new KipappLeaseLostError(); };
    const run = await runEntries(fakePrisma, handler, [{ id: 'a' }, { id: 'b' }, { id: 'c' }], fence);
    expect(run.status).toBe('ERROR');
    expect(run.errorDetails.map((d) => d.code)).toEqual(['LEASE_LOST', 'LEASE_LOST']);
    expect(run.counters.inserted).toBe(1);
  });

  it('payload kosong atau bukan array → ERROR tanpa memanggil handler', async () => {
    for (const payload of [[], { id: 'a' }, null]) {
      const run = await runEntries(fakePrisma, handler, payload, noFence);
      expect(run).toMatchObject({ status: 'ERROR', committedUnits: 0 });
      expect(run.errorMessage).toMatch(/array/);
    }
  });
});

describe('foldDuplicateIds', () => {
  it('duplikat identik dilipat menjadi satu entri kanonis', () => {
    const { units, errors } = foldDuplicateIds(
      [{ index: 0, value: { id: 'x', n: 1 } }, { index: 1, value: { id: 'y', n: 1 } }, { index: 2, value: { id: 'x', n: 1 } }],
      (v) => v.id,
    );
    expect(errors).toEqual([]);
    expect(units.map((u) => [u.externalId, u.entries])).toEqual([['x', [0]], ['y', [1]]]);
  });

  it('ID sama dengan data berbeda menggagalkan seluruh kemunculannya saja', () => {
    const { units, errors } = foldDuplicateIds(
      [{ index: 0, value: { id: 'x', n: 1 } }, { index: 1, value: { id: 'y', n: 1 } }, { index: 2, value: { id: 'x', n: 2 } }],
      (v) => v.id,
    );
    expect(units.map((u) => u.externalId)).toEqual(['y']);
    expect(errors.map((e) => [e.entryIndex, e.code])).toEqual([[0, 'DUPLICATE_ID_CONFLICT'], [2, 'DUPLICATE_ID_CONFLICT']]);
  });
});
