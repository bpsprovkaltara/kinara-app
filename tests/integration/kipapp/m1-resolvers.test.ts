import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { emptyEntityCounters } from '@/application/services/kipapp/kipapp-entry';
import {
  ensureRkKetuaChain, resolveOrganisasi, resolvePegawai, resolvePeriode, upsertProyek, upsertProyekPic, upsertTim,
} from '@/application/services/kipapp/kipapp-resolvers';
import { buildM1Graph } from './m1-graph';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = new PrismaClient();
const graph = buildM1Graph();
const [linkable, conflicting, tombstoned] = graph.pegawai;

describe('resolver KIPAPP M1', () => {
  beforeAll(async () => {
    await seedMenaraEmployees(prisma, graph.pegawai);
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it('menautkan Pegawai Menara lewat NIP tanpa menimpa NIP, role, atau atasan', async () => {
    const before = await prisma.pegawai.findUniqueOrThrow({ where: { nip: linkable.nipbaru } });
    const c = emptyEntityCounters();
    await prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: linkable.pegawaiid, nip: linkable.nipbaru }, c));
    const after = await prisma.pegawai.findUniqueOrThrow({ where: { nip: linkable.nipbaru } });
    expect(after.kipappPegawaiId).toBe(linkable.pegawaiid);
    expect({ nip: after.nip, role: after.role, atasanId: after.atasanId }).toEqual({ nip: before.nip, role: before.role, atasanId: before.atasanId });
    expect(c.updated).toBe(1);

    const again = emptyEntityCounters();
    await prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: linkable.pegawaiid, nip: linkable.nipbaru }, again));
    expect(again).toEqual({ inserted: 0, updated: 0, skipped: 1 });
  });

  it('ID KIPAPP kedua untuk NIP yang sama → pegawai yang sama, tautan pertama tidak ditimpa', async () => {
    const before = await prisma.pegawai.update({ where: { nip: conflicting.nipbaru }, data: { kipappPegawaiId: `lain-${graph.prefix}` } });
    const c = emptyEntityCounters();
    const found = await prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: conflicting.pegawaiid, nip: conflicting.nipbaru }, c));
    expect(found.id).toBe(before.id);
    expect(c).toEqual({ inserted: 0, updated: 0, skipped: 1 });
    expect((await prisma.pegawai.findUniqueOrThrow({ where: { id: before.id } })).kipappPegawaiId).toBe(`lain-${graph.prefix}`);
  });

  it('NIP tidak valid atau belum ada di Menara → PEGAWAI_UNRESOLVED', async () => {
    for (const nip of ['123', `1980${graph.prefix.padStart(10, '0')}9999`]) {
      await expect(
        prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: `x${graph.prefix}`, nip }, emptyEntityCounters())),
      ).rejects.toMatchObject({ code: 'PEGAWAI_UNRESOLVED', message: expect.stringMatching(/belum terdaftar di Kinara/) });
    }
  });

  it('ID KIPAPP Pegawai soft-deleted → KIPAPP_ID_SOFT_DELETED', async () => {
    await prisma.pegawai.update({ where: { nip: tombstoned.nipbaru }, data: { kipappPegawaiId: tombstoned.pegawaiid, deletedAt: new Date() } });
    await expect(
      prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: tombstoned.pegawaiid, nip: tombstoned.nipbaru }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'KIPAPP_ID_SOFT_DELETED' });
  });

  it('periode: tautan per tahun hanya mengisi anchor, status lokal tidak berubah; anchor lain → konflik', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const kipappPeriodeId = 800_000 + Math.floor(Math.random() * 100_000);
    const local = await prisma.periodeKinerja.create({
      data: { name: `Lokal ${year}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) },
    });
    const c = emptyEntityCounters();
    await prisma.$transaction((tx) => resolvePeriode(tx, { periodeid: kipappPeriodeId, tahun: year }, c));
    const linked = await prisma.periodeKinerja.findUniqueOrThrow({ where: { id: local.id } });
    expect(linked).toMatchObject({ kipappPeriodeId, isActive: local.isActive, status: local.status });
    expect(c.updated).toBe(1);

    await expect(
      prisma.$transaction((tx) => resolvePeriode(tx, { periodeid: kipappPeriodeId + 1, tahun: year }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'OWNERSHIP_CONFLICT' });
  });

  it('rantai IKU stub → RK Ketua: buat, segarkan nama, fallback tidak menimpa, induk beda → konflik', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const periode = await prisma.periodeKinerja.create({ data: { name: `RKK ${year}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) } });
    const unit = await prisma.unitKerja.findUniqueOrThrow({ where: { slug: 'kipapp-menara-test' } });
    const tim = await prisma.tim.create({ data: { name: `Tim RKK ${graph.prefix}` } });
    const otherTim = await prisma.tim.create({ data: { name: `Tim lain ${graph.prefix}` } });
    const base = { kipappRkKetuaId: `${graph.prefix}99`, fallbackName: 'fallback', timId: tim.id, periodeId: periode.id, unitKerjaId: unit.id };

    const created = emptyEntityCounters();
    await prisma.$transaction((tx) => ensureRkKetuaChain(tx, { ...base, name: 'Nama A' }, created));
    expect(created.inserted).toBe(2);

    const renamed = emptyEntityCounters();
    const rk = await prisma.$transaction((tx) => ensureRkKetuaChain(tx, { ...base, name: 'Nama B' }, renamed));
    expect(renamed.updated).toBe(2);
    expect(rk.name).toBe('Nama B');

    const fallbackOnly = emptyEntityCounters();
    const kept = await prisma.$transaction((tx) => ensureRkKetuaChain(tx, base, fallbackOnly));
    expect(kept.name).toBe('Nama B');
    expect(fallbackOnly.skipped).toBe(2);

    await expect(
      prisma.$transaction((tx) => ensureRkKetuaChain(tx, { ...base, timId: otherTim.id }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'HIERARCHY_CONFLICT' });
  });

  it('organisasi: UnitKerja berjangkar tidak di-rename; crosswalk kode mengisi anchor; anchor lain → konflik', async () => {
    const rnd = `${graph.prefix}${Math.floor(Math.random() * 1000)}`;
    const anchorId = `uk-${rnd}`;
    const unit = await prisma.unitKerja.create({ data: { name: 'Nama Lokal', code: `UKA-${rnd}`, kipappUnitKerjaId: anchorId } });
    // Panggilan pertama hanya boleh mengisi wilayahId yang kosong; panggilan kedua murni skipped.
    await prisma.$transaction((tx) => resolveOrganisasi(tx, { unitkerjaid: anchorId, namaunitkerja: 'Nama Lain' }, emptyEntityCounters()));
    const skipped = emptyEntityCounters();
    await prisma.$transaction((tx) => resolveOrganisasi(tx, { unitkerjaid: anchorId, namaunitkerja: 'Nama Lain' }, skipped));
    expect((await prisma.unitKerja.findUniqueOrThrow({ where: { id: unit.id } })).name).toBe('Nama Lokal');
    expect(skipped).toMatchObject({ inserted: 0, updated: 0 });
    expect(skipped.skipped).toBeGreaterThanOrEqual(1);

    const code = `UKC-${rnd}`;
    const local = await prisma.unitKerja.create({ data: { name: 'Nama Crosswalk', code } });
    const newId = `uk-new-${rnd}`;
    const c = emptyEntityCounters();
    await prisma.$transaction((tx) => resolveOrganisasi(tx, { unitkerjaid: newId, kodeunitkerja: code, namaunitkerja: 'Nama Sumber' }, c));
    const linked = await prisma.unitKerja.findUniqueOrThrow({ where: { id: local.id } });
    expect(linked).toMatchObject({ kipappUnitKerjaId: newId, name: 'Nama Crosswalk' });
    expect(c.updated).toBeGreaterThanOrEqual(1);

    await expect(
      prisma.$transaction((tx) => resolveOrganisasi(tx, { unitkerjaid: `uk-lain-${rnd}`, kodeunitkerja: code }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'OWNERSHIP_CONFLICT' });
  });

  it.each([
    ['tanpa kode (tim_matriks)', {}],
    ['dengan kode KIPAPP (proyek)', { kodeunitkerja: '92000' }],
  ])('organisasi: satker BPS-KALTARA lokal yang belum berjangkar ditautkan, bukan diduplikasi — %s', async (_label, extra) => {
    class Rollback extends Error {}
    // Unit `100` dipakai bersama tes lain, jadi seluruh skenario dibatalkan di akhir.
    await expect(prisma.$transaction(async (tx) => {
      await tx.unitKerja.updateMany({ where: { kipappUnitKerjaId: '100' }, data: { kipappUnitKerjaId: null } });
      const local =
        (await tx.unitKerja.findFirst({ where: { code: 'BPS-KALTARA', deletedAt: null } })) ??
        (await tx.unitKerja.create({ data: { name: 'Satker Lokal', code: 'BPS-KALTARA' } }));
      const before = await tx.unitKerja.count();

      const { unitKerja } = await resolveOrganisasi(tx, { unitkerjaid: '100', ...extra }, emptyEntityCounters());

      expect(unitKerja).toMatchObject({ id: local.id, name: local.name, kipappUnitKerjaId: '100' });
      expect(await tx.unitKerja.count()).toBe(before);
      throw new Rollback();
    })).rejects.toBeInstanceOf(Rollback);
  });

  it.each([
    ['unit kerja selain provinsi', { unitkerjaid: '777', kodewilayah: '6571' }],
    ['unit kerja selain provinsi, dengan kode', { unitkerjaid: '777', kodewilayah: '6571', kodeunitkerja: '92800', namaunitkerja: 'BPS Kabupaten/Kota' }],
  ])('organisasi: satker kab/kota yang belum tertaut ditolak jelas, bukan dibuat sebagai BPS provinsi — %s', async (_label, entry) => {
    const before = await prisma.unitKerja.count();
    await expect(prisma.$transaction((tx) => resolveOrganisasi(tx, entry, emptyEntityCounters()))).rejects.toMatchObject({
      code: 'PARENT_MISSING',
      message: expect.stringMatching(/6571.*belum didukung/),
    });
    expect(await prisma.unitKerja.count()).toBe(before);
  });

  it('rantai RK Ketua: IKU stub dengan periode berbeda → HIERARCHY_CONFLICT', async () => {
    const mk = async (label: string) => {
      const year = 3000 + Math.floor(Math.random() * 6000);
      return prisma.periodeKinerja.create({ data: { name: `${label} ${year}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) } });
    };
    const [p1, p2] = [await mk('P1'), await mk('P2')];
    const unit = await prisma.unitKerja.findUniqueOrThrow({ where: { slug: 'kipapp-menara-test' } });
    const tim = await prisma.tim.create({ data: { name: `Tim periode ${graph.prefix}` } });
    const base = { kipappRkKetuaId: `${graph.prefix}98`, fallbackName: 'f', name: 'N', timId: tim.id, unitKerjaId: unit.id };
    await prisma.$transaction((tx) => ensureRkKetuaChain(tx, { ...base, periodeId: p1.id }, emptyEntityCounters()));
    await expect(
      prisma.$transaction((tx) => ensureRkKetuaChain(tx, { ...base, periodeId: p2.id }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'HIERARCHY_CONFLICT' });
  });

  it('proyek: induk beda → HIERARCHY_CONFLICT; soft-deleted → KIPAPP_ID_SOFT_DELETED', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const periode = await prisma.periodeKinerja.create({ data: { name: `PRY ${year}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) } });
    const unit = await prisma.unitKerja.findUniqueOrThrow({ where: { slug: 'kipapp-menara-test' } });
    const tim = await prisma.tim.create({ data: { name: `Tim PRY ${graph.prefix}` } });
    const chain = async (suffix: string) => prisma.$transaction((tx) => ensureRkKetuaChain(tx, {
      kipappRkKetuaId: `${graph.prefix}${suffix}`, fallbackName: 'f', timId: tim.id, periodeId: periode.id, unitKerjaId: unit.id,
    }, emptyEntityCounters()));
    const [rk1, rk2] = [await chain('71'), await chain('72')];
    const kipappProyekId = `${graph.prefix}73`;
    const proyek = await prisma.$transaction((tx) => upsertProyek(tx, { kipappProyekId, name: 'Proyek', rkKetuaId: rk1.id }, emptyEntityCounters()));
    await expect(
      prisma.$transaction((tx) => upsertProyek(tx, { kipappProyekId, name: 'Proyek', rkKetuaId: rk2.id }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'HIERARCHY_CONFLICT' });
    await prisma.proyek.update({ where: { id: proyek.id }, data: { deletedAt: new Date() } });
    await expect(
      prisma.$transaction((tx) => upsertProyek(tx, { kipappProyekId, name: 'Proyek', rkKetuaId: rk1.id }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'KIPAPP_ID_SOFT_DELETED' });
  });

  it('PIC: primary baru mendemosi primary lama tanpa menimpa peran lokal', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const periode = await prisma.periodeKinerja.create({ data: { name: `PIC ${year}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) } });
    const unit = await prisma.unitKerja.findUniqueOrThrow({ where: { slug: 'kipapp-menara-test' } });
    const tim = await prisma.tim.create({ data: { name: `Tim PIC ${graph.prefix}` } });
    const rk = await prisma.$transaction((tx) => ensureRkKetuaChain(tx, {
      kipappRkKetuaId: `${graph.prefix}81`, fallbackName: 'f', timId: tim.id, periodeId: periode.id, unitKerjaId: unit.id,
    }, emptyEntityCounters()));
    const proyek = await prisma.$transaction((tx) => upsertProyek(tx, { kipappProyekId: `${graph.prefix}82`, name: 'P', rkKetuaId: rk.id }, emptyEntityCounters()));
    const [a, b] = await Promise.all([linkable, conflicting].map((p) => prisma.pegawai.findUniqueOrThrow({ where: { nip: p.nipbaru } })));
    await prisma.proyekPIC.create({ data: { proyekId: proyek.id, pegawaiId: a.id, isPrimary: true, peran: 'Peran Lokal' } });
    await prisma.$transaction((tx) => upsertProyekPic(tx, proyek.id, b.id, true, emptyEntityCounters()));
    const picA = await prisma.proyekPIC.findUniqueOrThrow({ where: { proyekId_pegawaiId: { proyekId: proyek.id, pegawaiId: a.id } } });
    const picB = await prisma.proyekPIC.findUniqueOrThrow({ where: { proyekId_pegawaiId: { proyekId: proyek.id, pegawaiId: b.id } } });
    expect(picA).toMatchObject({ isPrimary: false, peran: 'Peran Lokal' });
    expect(picB.isPrimary).toBe(true);
  });

  it('tim: soft-deleted → KIPAPP_ID_SOFT_DELETED; name undefined mempertahankan nama', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const periode = await prisma.periodeKinerja.create({ data: { name: `TIM ${year}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) } });
    const unit = await prisma.unitKerja.findUniqueOrThrow({ where: { slug: 'kipapp-menara-test' } });
    const input = { kipappTimId: `${graph.prefix}91`, fallbackName: 'Fallback', unitKerjaId: unit.id, periodeId: periode.id };
    // `upsertTim` membuffer event TIM_DIUBAH (issue #58) alih-alih mencatatnya
    // segera (lihat kipapp-resolvers.ts) — tim ini tidak punya keanggotaan,
    // jadi buffer di sini selalu kosong; diteruskan apa adanya tanpa di-flush.
    await prisma.$transaction((tx) => upsertTim(tx, { ...input, name: 'Nama Tim' }, emptyEntityCounters(), []));
    const kept = await prisma.$transaction((tx) => upsertTim(tx, input, emptyEntityCounters(), []));
    expect(kept.name).toBe('Nama Tim');
    await prisma.tim.update({ where: { id: kept.id }, data: { deletedAt: new Date() } });
    await expect(
      prisma.$transaction((tx) => upsertTim(tx, input, emptyEntityCounters(), [])),
    ).rejects.toMatchObject({ code: 'KIPAPP_ID_SOFT_DELETED' });
  });
});
