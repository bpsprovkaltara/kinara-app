import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { noFence } from '@/application/services/kipapp/kipapp-entry';
import { rkAnggotaCode } from '@/application/services/kipapp/kipapp-rk-anggota';
import { runScope } from '@/application/services/kipapp/kipapp-scopes';
import { RK_PROYEK_CAPTURE_KEYS, buildM1Graph, seedM1Graph, releaseM1Periodes } from './m1-graph';

const prisma = new PrismaClient();
const graph = buildM1Graph();
const p = graph.prefix;
const rk = (n: number) => `${p}8${String(n).padStart(2, '0')}`;
const run = (payload: unknown) => runScope(prisma, 'rk_proyek', payload, noFence);

describe('scope rk_proyek (M1)', () => {
  beforeAll(async () => { await seedM1Graph(prisma, graph); });
  afterAll(async () => { await releaseM1Periodes(prisma); await prisma.$disconnect(); });

  it('baris sintetis memakai 31 key capture /rk/proyek', () => {
    expect(Object.keys(graph.rkRow({ rkproyekid: rk(0), pegawai: 0 }))).toEqual([...RK_PROYEK_CAPTURE_KEYS]);
  });

  it('dua rkproyekid dengan anggotaid sama → dua RK dan dua association', async () => {
    const result = await run([graph.rkRow({ rkproyekid: rk(1), pegawai: 0 }), graph.rkRow({ rkproyekid: rk(2), pegawai: 0 })]);
    expect(result.status).toBe('OK');
    const links = await prisma.anggotaRKAnggota.findMany({ where: { kipappRkId: { in: [rk(1), rk(2)] } }, include: { rkAnggota: true } });
    expect(links).toHaveLength(2);
    expect(new Set(links.map((l) => l.kipappAnggotaId))).toEqual(new Set([graph.anggotaId(1, 0)]));
    expect(links.map((l) => l.rkAnggota.code).sort()).toEqual([rkAnggotaCode(rk(1)), rkAnggotaCode(rk(2))]);
  });

  it('level 2 dengan rktimid null diterima; impor ulang tanpa duplikasi', async () => {
    const rows = [graph.rkRow({ rkproyekid: rk(3), pegawai: 1, level: 2 }), graph.rkRow({ rkproyekid: rk(4), pegawai: 2, level: 2 })];
    expect((await run(rows)).status).toBe('OK');
    const again = await run(rows);
    expect(again.counters).toMatchObject({ inserted: 0, updated: 0, failed: 0 });
    expect(await prisma.anggotaRKAnggota.count({ where: { kipappRkId: { in: [rk(3), rk(4)] } } })).toBe(2);
  });

  it('nama RK > 500 karakter dipotong; impor ulang skipped', async () => {
    const row = graph.rkRow({ rkproyekid: rk(5), pegawai: 1, rencanakinerja: 'x'.repeat(600) });
    expect((await run([row])).status).toBe('OK');
    const link = await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: rk(5) }, include: { rkAnggota: true } });
    expect(link.rkAnggota.name).toHaveLength(500);
    expect((await run([row])).counters.updated).toBe(0);
  });

  it('duplikat identik dilipat; duplikat berbeda gagal tanpa write, entri lain lanjut', async () => {
    const same = graph.rkRow({ rkproyekid: rk(6), pegawai: 0 });
    const diffA = graph.rkRow({ rkproyekid: rk(7), pegawai: 0, rencanakinerja: 'A' });
    const diffB = graph.rkRow({ rkproyekid: rk(7), pegawai: 0, rencanakinerja: 'B' });
    const result = await run([same, diffA, same, diffB]);
    expect(result.status).toBe('PARTIAL');
    expect(result.errorDetails.map((d) => [d.entryIndex, d.code])).toEqual([[1, 'DUPLICATE_ID_CONFLICT'], [3, 'DUPLICATE_ID_CONFLICT']]);
    expect(await prisma.anggotaRKAnggota.count({ where: { kipappRkId: rk(6) } })).toBe(1);
    expect(await prisma.anggotaRKAnggota.count({ where: { kipappRkId: rk(7) } })).toBe(0);
  });

  it('induk hilang atau tidak konsisten gagal terarah', async () => {
    const result = await run([
      { ...graph.rkRow({ rkproyekid: rk(10), pegawai: 0 }), proyekid: `${p}3999` },
      { ...graph.rkRow({ rkproyekid: rk(11), pegawai: 0 }), rkketuaid: graph.ids.rkKetua2 },
      { ...graph.rkRow({ rkproyekid: rk(12), pegawai: 0 }), timkerjaid: graph.ids.tim2 },
      { ...graph.rkRow({ rkproyekid: rk(13), pegawai: 0 }), pegawaiid: `${p}4999`, nipbaru: '1' },
    ]);
    expect(result.status).toBe('ERROR');
    expect(result.errorDetails.map((d) => d.code)).toEqual(['PARENT_MISSING', 'HIERARCHY_CONFLICT', 'HIERARCHY_CONFLICT', 'PEGAWAI_UNRESOLVED']);
    expect(result.errorDetails[0].message).toMatch(/scope tim_matriks lalu proyek/);
  });

  it('RK lokal berkode mirip ingest tidak diambil alih', async () => {
    const proyek = await prisma.proyek.findUniqueOrThrow({ where: { kipappProyekId: graph.ids.proyek1 } });
    const local = await prisma.rKAnggota.create({ data: { proyekId: proyek.id, code: rkAnggotaCode(rk(20)), name: 'RK lokal' } });
    const result = await run([graph.rkRow({ rkproyekid: rk(20), pegawai: 0 })]);
    expect(result.errorDetails[0].code).toBe('OWNERSHIP_CONFLICT');
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: local.id } })).toMatchObject({ name: 'RK lokal', deletedAt: null });
  });

  it('anchor RK milik pegawai lain → OWNERSHIP_CONFLICT', async () => {
    expect((await run([graph.rkRow({ rkproyekid: rk(21), pegawai: 0 })])).status).toBe('OK');
    const result = await run([graph.rkRow({ rkproyekid: rk(21), pegawai: 1 })]);
    expect(result.errorDetails[0].code).toBe('OWNERSHIP_CONFLICT');
  });

  it('association soft-deleted → KIPAPP_ID_SOFT_DELETED tanpa RK baru', async () => {
    const row = graph.rkRow({ rkproyekid: rk(22), pegawai: 2 });
    expect((await run([row])).status).toBe('OK');
    await prisma.anggotaRKAnggota.update({ where: { kipappRkId: rk(22) }, data: { deletedAt: new Date() } });
    const result = await run([{ ...row, rencanakinerja: 'versi baru' }]);
    expect(result.errorDetails[0].code).toBe('KIPAPP_ID_SOFT_DELETED');
    expect(await prisma.rKAnggota.count({ where: { code: rkAnggotaCode(rk(22)) } })).toBe(1);
  });

  it('scope tak dikenal → ERROR tanpa write', async () => {
    const result = await runScope(prisma, 'skp', [{}], noFence);
    expect(result).toMatchObject({ status: 'ERROR', committedUnits: 0 });
  });
});
