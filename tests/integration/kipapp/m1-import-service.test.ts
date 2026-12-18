import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ConflictError } from '@/application/errors/ConflictError';
import { createKipappImportService } from '@/application/services/kipapp/kipapp-import-service';
import { rkAnggotaCode } from '@/application/services/kipapp/kipapp-rk-anggota';
import { buildM1Graph, seedM1Graph, releaseM1Periodes } from './m1-graph';

const prisma = new PrismaClient();
const graph = buildM1Graph();
const p = graph.prefix;
const rk = (n: number) => `${p}7${String(n).padStart(2, '0')}`;
const invalidateCaches = vi.fn(async () => undefined);
const service = createKipappImportService({ prisma, invalidateCaches });
const rkName = async (id: string) =>
  (await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: id }, include: { rkAnggota: true } })).rkAnggota;

describe('service impor KIPAPP (M1)', () => {
  beforeAll(async () => { await seedM1Graph(prisma, graph); });
  afterAll(async () => { await releaseM1Periodes(prisma); await prisma.$disconnect(); });

  it('A → B → A berakhir pada A; impor A terakhir memakai ulang raw dan tetap mengevaluasi state', async () => {
    const payloadA = [graph.rkRow({ rkproyekid: rk(1), pegawai: 0, rencanakinerja: 'Nama A' })];
    const payloadB = [graph.rkRow({ rkproyekid: rk(1), pegawai: 0, rencanakinerja: 'Nama B' })];
    const input = { scope: 'rk_proyek' as const, source: 'test', externalKey: `aba-${p}` };
    const first = await service.importPayload({ ...input, payload: payloadA });
    await service.importPayload({ ...input, payload: payloadB });
    expect((await rkName(rk(1))).name).toBe('Nama B');

    const third = await service.importPayload({ ...input, payload: payloadA });
    expect(third).toMatchObject({ status: 'OK', reused: true, rawPayloadId: first.rawPayloadId });
    expect(third.counters.updated).toBeGreaterThanOrEqual(1);
    expect((await rkName(rk(1))).name).toBe('Nama A');
  });

  it('impor ulang memulihkan field sumber yang diedit lokal dan menjaga field lokal', async () => {
    const payload = [graph.rkRow({ rkproyekid: rk(2), pegawai: 1, rencanakinerja: 'Nama Sumber' })];
    const input = { scope: 'rk_proyek' as const, source: 'test', externalKey: `local-${p}`, payload };
    await service.importPayload(input);
    const rkRow = await rkName(rk(2));
    await prisma.rKAnggota.update({ where: { id: rkRow.id }, data: { name: 'Diubah lokal', description: 'catatan lokal' } });
    await service.importPayload(input);
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: rkRow.id } })).toMatchObject({ name: 'Nama Sumber', description: 'catatan lokal' });
  });

  it('urutan properti berbeda → raw baru, tanpa entitas ganda', async () => {
    const row = graph.rkRow({ rkproyekid: rk(3), pegawai: 2 });
    const input = { scope: 'rk_proyek' as const, source: 'test', externalKey: `order-${p}` };
    const first = await service.importPayload({ ...input, payload: [row] });
    const reordered = await service.importPayload({ ...input, payload: [Object.fromEntries(Object.entries(row).reverse())] });
    expect(reordered.reused).toBe(false);
    expect(reordered.rawPayloadId).not.toBe(first.rawPayloadId);
    expect(reordered.counters).toMatchObject({ inserted: 0, updated: 0, failed: 0 });
    expect(await prisma.rKAnggota.count({ where: { code: rkAnggotaCode(rk(3)) } })).toBe(1);
  });

  it('response sama dengan batch yang dipersist; PARTIAL lalu reprocess setelah prasyarat ada → OK dan error lama hilang', async () => {
    const late = buildM1Graph();
    const payload = [graph.rkRow({ rkproyekid: rk(4), pegawai: 0 }), late.rkRow({ rkproyekid: `${late.prefix}701`, pegawai: 0 })];
    const partial = await service.importPayload({ scope: 'rk_proyek', source: 'test', externalKey: `partial-${p}`, payload });
    expect(partial.status).toBe('PARTIAL');
    expect(partial.errorDetails).toEqual([expect.objectContaining({ entryIndex: 1, code: 'PARENT_MISSING' })]);
    const batch = await prisma.kipappImportBatch.findUniqueOrThrow({ where: { id: partial.batchId } });
    expect({ inserted: batch.inserted, updated: batch.updated, skipped: batch.skipped, failed: batch.failed }).toEqual(partial.counters);

    await seedM1Graph(prisma, late);
    const retried = await service.reprocess(partial.rawPayloadId);
    expect(retried.status).toBe('OK');
    expect(await prisma.kipappImportBatch.findUniqueOrThrow({ where: { id: partial.batchId } })).toMatchObject({
      status: 'OK', failed: 0, errorMessage: null, errorDetails: null,
    });
  });

  it('reprocess raw yang payload-nya bukan array → ERROR dan lease dilepas', async () => {
    const batch = await prisma.kipappImportBatch.create({ data: { source: 'test', scope: 'rk_proyek', startedAt: new Date(), status: 'ERROR' } });
    const raw = await prisma.kipappRawPayload.create({
      data: { batchId: batch.id, scope: 'rk_proyek', payload: { bukan: 'array' }, payloadHash: `bad-${p}`, receivedAt: new Date(), processStatus: 'ERROR' },
    });
    const first = await service.reprocess(raw.id);
    expect(first).toMatchObject({ status: 'ERROR', errorMessage: expect.stringMatching(/array/) });
    const second = await service.reprocess(raw.id);
    expect(second.status).toBe('ERROR');
    expect(await prisma.kipappRawPayload.findUniqueOrThrow({ where: { id: raw.id } })).toMatchObject({ leaseToken: null, processStatus: 'ERROR' });
  });

  it('reprocess raw tidak ada → NotFoundError, bukan hasil pipa ERROR', async () => {
    await expect(service.reprocess('00000000-0000-0000-0000-000000000000')).rejects.toMatchObject({
      name: 'NotFoundError',
      code: 'NOT_FOUND',
      message: 'Raw payload not found',
    });
  });

  it('invalidasi cache hanya bila ada write yang commit', async () => {
    invalidateCaches.mockClear();
    const failing = [{ ...graph.rkRow({ rkproyekid: rk(5), pegawai: 0 }), proyekid: `${p}3998` }];
    const failed = await service.importPayload({ scope: 'rk_proyek', source: 'test', externalKey: `inv-fail-${p}`, payload: failing });
    expect(failed.status).toBe('ERROR');
    expect(invalidateCaches).not.toHaveBeenCalled();

    await service.importPayload({ scope: 'rk_proyek', source: 'test', externalKey: `inv-ok-${p}`, payload: [graph.rkRow({ rkproyekid: rk(6), pegawai: 0 })] });
    expect(invalidateCaches).toHaveBeenCalledTimes(1);
  });

  it('impor ulang ID yang association-nya soft-deleted ditolak tanpa duplikasi atau restore', async () => {
    const row = graph.rkRow({ rkproyekid: rk(7), pegawai: 1 });
    const imported = await service.importPayload({ scope: 'rk_proyek', source: 'test', externalKey: `tomb-${p}`, payload: [row] });
    await prisma.anggotaRKAnggota.update({ where: { kipappRkId: rk(7) }, data: { deletedAt: new Date() } });
    const retried = await service.reprocess(imported.rawPayloadId);
    expect(retried.errorDetails[0]).toMatchObject({ code: 'KIPAPP_ID_SOFT_DELETED' });
    expect(await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: rk(7) } })).toMatchObject({ deletedAt: expect.any(Date) });
    expect(await prisma.rKAnggota.count({ where: { code: rkAnggotaCode(rk(7)) } })).toBe(1);
  });

  it('dua impor identik bersamaan tidak menggandakan raw maupun entitas', async () => {
    const input = { scope: 'rk_proyek' as const, source: 'test', externalKey: `race-${p}`, payload: [graph.rkRow({ rkproyekid: rk(8), pegawai: 2 })] };
    const results = await Promise.allSettled([service.importPayload(input), service.importPayload(input)]);
    const rejected = results.filter((r) => r.status === 'rejected');
    for (const r of rejected) expect((r as PromiseRejectedResult).reason).toBeInstanceOf(ConflictError);
    expect(rejected.length).toBeLessThanOrEqual(1);
    expect(await prisma.kipappRawPayload.count({ where: { externalKey: input.externalKey } })).toBe(1);
    expect(await prisma.rKAnggota.count({ where: { code: rkAnggotaCode(rk(8)) } })).toBe(1);
  });
});
