import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createKipappImportService } from '@/application/services/kipapp/kipapp-import-service';
import { applyLegacyCutover, inventoryLegacyRk, legacyRkCode } from '@/application/services/kipapp/kipapp-legacy-cutover';
import { rkAnggotaCode } from '@/application/services/kipapp/kipapp-rk-anggota';
import { buildM1Graph, seedM1Graph, type M1Graph, releaseM1Periodes } from './m1-graph';

const prisma = new PrismaClient();
const service = createKipappImportService({ prisma, invalidateCaches: async () => undefined });

/** Meniru keluaran importer lama: satu RK kasar per Proyek×Pegawai + association ber-anggotaid. */
async function createLegacyRk(graph: M1Graph, pegawaiIndex: number, aktivitas: Array<{ code: string; deleted?: boolean }>) {
  const proyek = await prisma.proyek.findUniqueOrThrow({ where: { kipappProyekId: graph.ids.proyek1 } });
  const pegawaiRef = graph.pegawai[pegawaiIndex];
  const pegawai = await prisma.pegawai.findUniqueOrThrow({ where: { kipappPegawaiId: pegawaiRef.pegawaiid } });
  const rk = await prisma.rKAnggota.create({
    data: { proyekId: proyek.id, code: legacyRkCode(graph.ids.proyek1, pegawaiRef.pegawaiid), name: 'RK kasar lama', status: 'DRAFT' },
  });
  await prisma.anggotaRKAnggota.create({ data: { rkAnggotaId: rk.id, pegawaiId: pegawai.id, kipappAnggotaId: graph.anggotaId(1, pegawaiIndex) } });
  const created = [];
  for (const a of aktivitas) {
    created.push(await prisma.aktivitas.create({
      data: { rkAnggotaId: rk.id, code: a.code, name: `Aktivitas ${a.code}`, buktiUrl: 'https://bukti.test/x', deletedAt: a.deleted ? new Date() : null },
    }));
  }
  return { rk, aktivitas: created };
}

async function importRows(graph: M1Graph, key: string, rows: unknown[]) {
  return service.importPayload({ scope: 'rk_proyek', source: 'test', externalKey: `${key}-${graph.prefix}`, payload: rows });
}

describe('cutover RK importer lama (M1 §4.5)', () => {
  let graph: M1Graph;
  const rk = (n: number) => `${graph.prefix}9${String(n).padStart(2, '0')}`;

  beforeAll(async () => { graph = buildM1Graph(); await seedM1Graph(prisma, graph); });
  afterAll(async () => { await releaseM1Periodes(prisma); await prisma.$disconnect(); });

  it('RK lama tanpa aktivitas diganti otomatis dan diarsipkan (soft delete); impor ulang idempoten', async () => {
    const legacy = await createLegacyRk(graph, 0, []);
    const rows = [graph.rkRow({ rkproyekid: rk(1), pegawai: 0 }), graph.rkRow({ rkproyekid: rk(2), pegawai: 0 })];
    expect((await importRows(graph, 'auto', rows)).status).toBe('OK');
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).toMatchObject({ deletedAt: expect.any(Date) });
    expect(await prisma.anggotaRKAnggota.count({ where: { rkAnggotaId: legacy.rk.id, deletedAt: null } })).toBe(0);
    expect(await prisma.anggotaRKAnggota.count({ where: { kipappRkId: { in: [rk(1), rk(2)] } } })).toBe(2);

    const again = await importRows(graph, 'auto', rows);
    expect(again.counters).toMatchObject({ inserted: 0, failed: 0 });
  });

  it('RK lama berkode ID KIPAPP kedua pegawai tetap dikenali lewat NIP, bukan diduplikasi', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const legacy = await createLegacyRk(fresh, 0, []);
    // Importer lama menimpa anchor pegawai, jadi kode RK bisa memakai ID yang bukan anchor sekarang.
    await prisma.pegawai.update({ where: { nip: fresh.pegawai[0].nipbaru }, data: { kipappPegawaiId: `${fresh.prefix}77` } });
    expect((await importRows(fresh, 'id-kedua', [fresh.rkRow({ rkproyekid: `${fresh.prefix}921`, pegawai: 0 })])).status).toBe('OK');
    expect((await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).deletedAt).not.toBeNull();
  });

  it('RK lama beraktivitas tanpa pemetaan: seluruh kelompok gagal, kelompok lain tetap sukses', async () => {
    const legacy = await createLegacyRk(graph, 1, [{ code: 'A1' }]);
    const result = await importRows(graph, 'blocked', [
      graph.rkRow({ rkproyekid: rk(3), pegawai: 1 }),
      graph.rkRow({ rkproyekid: rk(4), pegawai: 1 }),
      graph.rkRow({ rkproyekid: rk(5), pegawai: 2 }),
    ]);
    expect(result.status).toBe('PARTIAL');
    expect(result.errorDetails.map((d) => [d.entryIndex, d.code])).toEqual([[0, 'LEGACY_RK_MAPPING_REQUIRED'], [1, 'LEGACY_RK_MAPPING_REQUIRED']]);
    expect(await prisma.rKAnggota.count({ where: { code: { in: [rkAnggotaCode(rk(3)), rkAnggotaCode(rk(4))] } } })).toBe(0);
    expect(await prisma.aktivitas.count({ where: { rkAnggotaId: legacy.rk.id } })).toBe(1);

    const inventory = await inventoryLegacyRk(prisma);
    expect(inventory.items).toContainEqual(expect.objectContaining({ rkAnggotaId: legacy.rk.id, aktivitasAktif: 1, suggestedAction: 'MAPPING_REQUIRED' }));
  });

  it('pemetaan satu tujuan memakai ulang ID RK lama; dry-run tidak menyimpan; apply ulang idempoten', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const legacy = await createLegacyRk(fresh, 0, [{ code: 'S1' }, { code: 'S2', deleted: true }]);
    const target = `${fresh.prefix}901`;
    const blocked = await importRows(fresh, 'single', [fresh.rkRow({ rkproyekid: target, pegawai: 0 })]);
    const mapping = [{ legacyRkAnggotaId: legacy.rk.id, reuseFor: target }];

    const dry = await applyLegacyCutover(prisma, { rawPayloadId: blocked.rawPayloadId, mappings: mapping, dryRun: true });
    expect(dry[0].status).toBe('DRY_RUN');
    expect((await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).code).toBe(legacyRkCode(fresh.ids.proyek1, fresh.pegawai[0].pegawaiid));

    const applied = await applyLegacyCutover(prisma, { rawPayloadId: blocked.rawPayloadId, mappings: mapping, dryRun: false });
    expect(applied[0].status).toBe('APPLIED');
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).toMatchObject({ code: rkAnggotaCode(target), deletedAt: null });
    expect(await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: target } })).toMatchObject({ rkAnggotaId: legacy.rk.id });
    expect(await prisma.aktivitas.count({ where: { rkAnggotaId: legacy.rk.id } })).toBe(2);

    const retry = await applyLegacyCutover(prisma, { rawPayloadId: blocked.rawPayloadId, mappings: mapping, dryRun: false });
    expect(retry[0]).toMatchObject({ status: 'APPLIED', counters: { inserted: 0, updated: 0 } });
    expect((await service.reprocess(blocked.rawPayloadId)).status).toBe('OK');
  });

  it('pemetaan beberapa tujuan memindahkan setiap aktivitas (termasuk soft-deleted) dan mengarsipkan RK lama', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const legacy = await createLegacyRk(fresh, 1, [{ code: 'M1' }, { code: 'M2', deleted: true }]);
    const [t1, t2] = [`${fresh.prefix}911`, `${fresh.prefix}912`];
    const blocked = await importRows(fresh, 'multi', [fresh.rkRow({ rkproyekid: t1, pegawai: 1 }), fresh.rkRow({ rkproyekid: t2, pegawai: 1 })]);
    const [a1, a2] = legacy.aktivitas;

    const incomplete = await applyLegacyCutover(prisma, {
      rawPayloadId: blocked.rawPayloadId, dryRun: false,
      mappings: [{ legacyRkAnggotaId: legacy.rk.id, aktivitas: { [a1.id]: t1 } }],
    });
    expect(incomplete[0]).toMatchObject({ status: 'FAILED', code: 'LEGACY_RK_MAPPING_REQUIRED' });
    expect(await prisma.rKAnggota.count({ where: { code: { in: [rkAnggotaCode(t1), rkAnggotaCode(t2)] } } })).toBe(0);

    const applied = await applyLegacyCutover(prisma, {
      rawPayloadId: blocked.rawPayloadId, dryRun: false,
      mappings: [{ legacyRkAnggotaId: legacy.rk.id, aktivitas: { [a1.id]: t1, [a2.id]: t2 } }],
    });
    expect(applied[0].status).toBe('APPLIED');
    const target1 = await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: t1 } });
    const target2 = await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: t2 } });
    expect(await prisma.aktivitas.findUniqueOrThrow({ where: { id: a1.id } })).toMatchObject({ rkAnggotaId: target1.rkAnggotaId, buktiUrl: 'https://bukti.test/x' });
    expect(await prisma.aktivitas.findUniqueOrThrow({ where: { id: a2.id } })).toMatchObject({ rkAnggotaId: target2.rkAnggotaId, deletedAt: expect.any(Date) });
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).toMatchObject({ deletedAt: expect.any(Date) });
  });

  it('collision kode aktivitas di tujuan membatalkan seluruh kelompok', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const target = `${fresh.prefix}921`;
    expect((await importRows(fresh, 'pre', [fresh.rkRow({ rkproyekid: target, pegawai: 2 })])).status).toBe('OK');
    const targetRk = await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: target } });
    await prisma.aktivitas.create({ data: { rkAnggotaId: targetRk.rkAnggotaId, code: 'DUP', name: 'Sudah ada' } });
    const legacy = await createLegacyRk(fresh, 2, [{ code: 'DUP' }]);
    const blocked = await importRows(fresh, 'collide', [fresh.rkRow({ rkproyekid: target, pegawai: 2 })]);

    const result = await applyLegacyCutover(prisma, {
      rawPayloadId: blocked.rawPayloadId, dryRun: false,
      mappings: [{ legacyRkAnggotaId: legacy.rk.id, aktivitas: { [legacy.aktivitas[0].id]: target } }],
    });
    expect(result[0]).toMatchObject({ status: 'FAILED', code: 'AKTIVITAS_CODE_COLLISION' });
    expect(await prisma.aktivitas.findUniqueOrThrow({ where: { id: legacy.aktivitas[0].id } })).toMatchObject({ rkAnggotaId: legacy.rk.id });
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).toMatchObject({ deletedAt: null });
  });

  it('anchor kipappRkId lama yang tidak terbukti memblokir kelompok', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const legacy = await createLegacyRk(fresh, 0, []);
    await prisma.anggotaRKAnggota.updateMany({ where: { rkAnggotaId: legacy.rk.id }, data: { kipappRkId: `${fresh.prefix}999` } });
    const result = await importRows(fresh, 'unproven', [fresh.rkRow({ rkproyekid: `${fresh.prefix}931`, pegawai: 0 })]);
    expect(result.errorDetails[0]).toMatchObject({ code: 'LEGACY_RK_MAPPING_REQUIRED', message: expect.stringMatching(/tidak terbukti/) });
    expect((await inventoryLegacyRk(prisma)).unprovenAnchors).toContainEqual(expect.objectContaining({ kipappRkId: `${fresh.prefix}999` }));
  });

  it('RK berkode lama yang tidak terdeteksi (anggotaid null) gagal tanpa menulis apa pun', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const legacy = await createLegacyRk(fresh, 0, [{ code: 'U1' }]);
    const target = `${fresh.prefix}941`;
    const blocked = await importRows(fresh, 'undetected', [fresh.rkRow({ rkproyekid: target, pegawai: 0 })]);
    await prisma.anggotaRKAnggota.updateMany({ where: { rkAnggotaId: legacy.rk.id }, data: { kipappAnggotaId: null } });

    const result = await applyLegacyCutover(prisma, { rawPayloadId: blocked.rawPayloadId, dryRun: false, mappings: [{ legacyRkAnggotaId: legacy.rk.id, reuseFor: target }] });
    expect(result[0]).toMatchObject({ status: 'FAILED', code: 'LEGACY_RK_MAPPING_REQUIRED' });
    expect(await prisma.rKAnggota.count({ where: { code: rkAnggotaCode(target) } })).toBe(0);
    expect(await prisma.aktivitas.count({ where: { rkAnggotaId: legacy.rk.id } })).toBe(1);
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).toMatchObject({ deletedAt: null });
  });

  it('apply ulang multi-tujuan setelah sukses (legacy terarsip) melapor APPLIED tanpa perubahan', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const legacy = await createLegacyRk(fresh, 1, [{ code: 'R1' }]);
    const target = `${fresh.prefix}951`;
    const blocked = await importRows(fresh, 'reapply', [fresh.rkRow({ rkproyekid: target, pegawai: 1 })]);
    const input = { rawPayloadId: blocked.rawPayloadId, dryRun: false, mappings: [{ legacyRkAnggotaId: legacy.rk.id, aktivitas: { [legacy.aktivitas[0].id]: target } }] };
    expect((await applyLegacyCutover(prisma, input))[0].status).toBe('APPLIED');
    expect((await applyLegacyCutover(prisma, input))[0]).toMatchObject({ status: 'APPLIED', counters: { inserted: 0, updated: 0, skipped: 0 } });
  });

  it('pemetaan untuk RK lama yang pasangannya tidak punya baris di payload gagal; RK lama tetap aktif', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const legacy = await createLegacyRk(fresh, 0, []);
    const other = await importRows(fresh, 'norows', [fresh.rkRow({ rkproyekid: `${fresh.prefix}961`, pegawai: 1 })]);
    const result = await applyLegacyCutover(prisma, { rawPayloadId: other.rawPayloadId, dryRun: false, mappings: [{ legacyRkAnggotaId: legacy.rk.id }] });
    expect(result[0]).toMatchObject({ status: 'FAILED', code: 'LEGACY_RK_MAPPING_REQUIRED' });
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).toMatchObject({ deletedAt: null });
  });

  it('reuseFor yang anchor-nya sudah dipakai RK lain gagal; RK lama tidak berubah', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const target = `${fresh.prefix}971`;
    expect((await importRows(fresh, 'taken', [fresh.rkRow({ rkproyekid: target, pegawai: 2 })])).status).toBe('OK');
    const legacy = await createLegacyRk(fresh, 0, [{ code: 'T1' }]);
    const blocked = await importRows(fresh, 'taken2', [fresh.rkRow({ rkproyekid: target, pegawai: 0 })]);
    const result = await applyLegacyCutover(prisma, { rawPayloadId: blocked.rawPayloadId, dryRun: false, mappings: [{ legacyRkAnggotaId: legacy.rk.id, reuseFor: target }] });
    expect(result[0]).toMatchObject({ status: 'FAILED', code: 'LEGACY_RK_MAPPING_REQUIRED' });
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).toMatchObject({ code: legacyRkCode(fresh.ids.proyek1, fresh.pegawai[0].pegawaiid), deletedAt: null });
  });
});
