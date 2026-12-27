import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { noFence, runEntries } from '@/application/services/kipapp/kipapp-entry';
import { proyekHandler } from '@/application/services/kipapp/kipapp-scope-proyek';
import { timMatriksHandler } from '@/application/services/kipapp/kipapp-scope-tim-matriks';
import { buildM1Graph, seedM1Graph, releaseM1Periodes } from './m1-graph';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = new PrismaClient();
const graph = buildM1Graph();

describe('scope tim_matriks & proyek (M1)', () => {
  beforeAll(async () => { await seedM1Graph(prisma, graph); });
  afterAll(async () => { await releaseM1Periodes(prisma); await prisma.$disconnect(); });

  it('graf awal: Tim berlevel, roster+ketua, RK Ketua, Proyek+PIC, tanpa RKAnggota', async () => {
    const tim1 = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 }, include: { anggota: { where: { deletedAt: null } } } });
    expect(tim1).toMatchObject({ name: `Tim Uji ${graph.prefix} L1`, kipappLevel: 1 });
    expect(tim1.anggota).toHaveLength(3);
    expect(tim1.anggota.filter((a) => a.isKetua)).toHaveLength(1);
    const proyek = await prisma.proyek.findUniqueOrThrow({ where: { kipappProyekId: graph.ids.proyek1 }, include: { pics: true, rkAnggota: true, rkKetua: true } });
    expect(proyek.pics).toHaveLength(3);
    expect(proyek.rkAnggota).toHaveLength(0);
    expect(proyek.rkKetua.name).toBe(`RK Ketua Uji ${graph.prefix} 1`);
  });

  it('last-sync-wins: nama & level tim disegarkan, deskripsi lokal tetap; impor identik → skipped', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    await prisma.tim.update({ where: { id: tim.id }, data: { description: 'catatan lokal' } });
    const changed = [{ ...graph.timMatriks[0], namatim: 'Nama Baru', leveltim: 2 }];
    const run = await runEntries(prisma, timMatriksHandler, changed, noFence);
    expect(run.status).toBe('OK');
    expect(run.counters.updated).toBeGreaterThanOrEqual(1);
    expect(await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } })).toMatchObject({ name: 'Nama Baru', kipappLevel: 2, description: 'catatan lokal' });

    const again = await runEntries(prisma, timMatriksHandler, changed, noFence);
    expect(again.counters).toMatchObject({ inserted: 0, updated: 0, failed: 0 });
  });

  it('pegawai ganda dalam roster satu entri tidak menggagalkan entri', async () => {
    const entry = graph.timMatriks[1];
    const run = await runEntries(prisma, timMatriksHandler, [{ ...entry, anggota: [...entry.anggota, entry.anggota[0]] }], noFence);
    expect(run.status).toBe('OK');
    const tim2 = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim2 }, include: { anggota: { where: { deletedAt: null } } } });
    expect(tim2.anggota).toHaveLength(3);
  });

  it('tim_matriks: tim level 1 tidak membuat RK Ketua dari ID proyek; tim level 2 tetap membuatnya', async () => {
    const extra = buildM1Graph();
    await seedM1Graph(prisma, extra);
    expect(await prisma.rKKetua.count({ where: { kipappRkKetuaId: extra.ids.proyek1 } })).toBe(0);
    expect(await prisma.iKU.count({ where: { kipappRkKetuaId: extra.ids.proyek1 } })).toBe(0);
    const [rk1, rk2] = await Promise.all([extra.ids.rkKetua1, extra.ids.rkKetua2].map((id) => prisma.rKKetua.count({ where: { kipappRkKetuaId: id } })));
    expect([rk1, rk2]).toEqual([1, 1]);
  });

  it.each([['ID ketua lebih dulu', false], ['ID ketua belakangan', true]])(
    'satu orang dengan dua ID KIPAPP di tim/proyek yang sama tetap ketua dan PIC utama; impor ulang idempoten — %s',
    async (_label, reversed) => {
      const extra = buildM1Graph();
      await seedM1Graph(prisma, extra);
      const [orang] = extra.pegawai;
      const idKedua = `${extra.prefix}77`;
      const ganda = <T extends object>(ketua: T) => {
        const rows = [ketua, { ...ketua, pegawaiid: idKedua, isketua: 0, isadmin: 0, anggotaid: `${extra.prefix}78` }];
        return reversed ? rows.reverse() : rows;
      };
      const tim = [{ ...extra.timMatriks[0], anggota: [...ganda(extra.timMatriks[0].anggota[0]), ...extra.timMatriks[0].anggota.slice(1)] }];
      const proyek = [{ ...extra.proyek[0], anggota: [...ganda({ ...extra.proyek[0].anggota[0], isadmin: 1 }), ...extra.proyek[0].anggota.slice(1)] }];

      expect((await runEntries(prisma, timMatriksHandler, tim, noFence)).errorDetails).toEqual([]);
      expect((await runEntries(prisma, proyekHandler, proyek, noFence)).errorDetails).toEqual([]);

      const pegawai = await prisma.pegawai.findUniqueOrThrow({ where: { nip: orang.nipbaru } });
      expect(pegawai.kipappPegawaiId).toBe(orang.pegawaiid);
      const anggota = await prisma.anggotaTim.findMany({ where: { tim: { kipappTimId: extra.ids.tim1 }, deletedAt: null } });
      expect(anggota).toHaveLength(3);
      expect(anggota.filter((a) => a.isKetua).map((a) => a.pegawaiId)).toEqual([pegawai.id]);
      const pics = await prisma.proyekPIC.findMany({ where: { proyek: { kipappProyekId: extra.ids.proyek1 } } });
      expect(pics).toHaveLength(3);
      expect(pics.filter((p) => p.isPrimary).map((p) => p.pegawaiId)).toEqual([pegawai.id]);

      for (const [handler, payload] of [[timMatriksHandler, tim], [proyekHandler, proyek]] as const) {
        const again = await runEntries(prisma, handler as typeof timMatriksHandler, payload, noFence);
        expect(again.counters).toMatchObject({ inserted: 0, updated: 0, failed: 0 });
      }
    },
  );

  it('tim_matriks: nama RK Ketua diambil dari baris ketua, bukan RK milik anggota yang tercantum lebih dulu', async () => {
    const extra = buildM1Graph();
    await seedM1Graph(prisma, extra);
    const [contoh] = extra.timMatriks[1].anggota;
    const rkBaru = `${extra.prefix}88`;
    const rkTanpaKetua = `${extra.prefix}89`;
    const baris = (i: number, isketua: number, rkketuaid: string, rencanakinerja: string) => ({ ...contoh, ...extra.pegawai[i], isketua, rencanakinerja: [{ id: `${rkketuaid}${i}`, rkketuaid, rencanakinerja }] });
    const anggota = baris(1, 0, rkBaru, 'RK milik anggota');
    const ketua = baris(0, 1, rkBaru, 'RK Ketua asli');
    const nama = async (id: string) => [
      (await prisma.rKKetua.findUniqueOrThrow({ where: { kipappRkKetuaId: id } })).name,
      (await prisma.iKU.findUniqueOrThrow({ where: { kipappRkKetuaId: id } })).name,
    ];
    const impor = (rows: unknown[]) => runEntries(prisma, timMatriksHandler, [{ ...extra.timMatriks[1], anggota: rows }], noFence);

    expect((await impor([anggota, ketua])).errorDetails).toEqual([]);
    expect(await nama(rkBaru)).toEqual(['RK Ketua asli', 'RK Ketua asli']);
    expect((await impor([anggota, ketua])).counters).toMatchObject({ inserted: 0, updated: 0, failed: 0 });

    // Tanpa baris ketua, teks anggota hanya nama awal dan tidak menimpa nama yang sudah ada.
    expect((await impor([baris(1, 0, rkBaru, 'RK milik anggota'), baris(0, 0, rkTanpaKetua, 'Nama awal')])).errorDetails).toEqual([]);
    expect(await nama(rkBaru)).toEqual(['RK Ketua asli', 'RK Ketua asli']);
    expect(await nama(rkTanpaKetua)).toEqual(['Nama awal', 'Nama awal']);
  });

  it('leveltim non-integer tidak menggagalkan impor: level diabaikan, entri lain tetap commit', async () => {
    const fractional = { ...graph.timMatriks[0], leveltim: 1.5 };
    const run = await runEntries(prisma, timMatriksHandler, [fractional, graph.timMatriks[1]], noFence);
    expect(run.status).not.toBe('ERROR');
    expect(run.errorDetails).toEqual([]);
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    expect(Number.isInteger(tim.kipappLevel ?? 0)).toBe(true);
  });

  it('entri invalid gagal sendiri; pegawai belum terdaftar dilewati dan dilaporkan tanpa menggagalkan timnya', async () => {
    const newTimId = `${graph.prefix}19`;
    const tanpaNip = { ...graph.timMatriks[0], timkerjaid: newTimId, anggota: [{ pegawaiid: `${graph.prefix}49`, nipbaru: '123', nama: 'Tanpa Menara' }] };
    const run = await runEntries(prisma, timMatriksHandler, [tanpaNip, { namatim: 'tanpa id' }, graph.timMatriks[1]], noFence);
    expect(run).toMatchObject({ status: 'PARTIAL', counters: { failed: 1 } });
    expect(run.errorDetails.map((d) => [d.entryIndex, d.code])).toEqual([[0, 'PEGAWAI_UNRESOLVED'], [1, 'VALIDATION_ERROR']]);
    // Ringkasan mendahulukan entri yang benar-benar gagal.
    expect(run.errorMessage).toBe(run.errorDetails[1].message);
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: newTimId }, include: { anggota: true } });
    expect(tim.anggota).toHaveLength(0);
  });

  describe('pegawai belum terdaftar', () => {
    const siapkan = async () => {
      const extra = buildM1Graph();
      await seedM1Graph(prisma, extra);
      const baru = { pegawaiid: `${extra.prefix}49`, nipbaru: extra.pegawai[0].nipbaru.replace(/.{4}$/, '9999'), nama: 'Orang Baru' };
      const anggotaAktif = async () => (await prisma.anggotaTim.findMany({
        where: { tim: { kipappTimId: extra.ids.tim1 }, deletedAt: null }, include: { pegawai: true },
      })).map((a) => a.pegawai.nip).sort();
      const imporTim = (anggota: unknown[]) => runEntries(prisma, timMatriksHandler, [{ ...extra.timMatriks[0], anggota }], noFence);
      return { extra, baru, anggotaAktif, imporTim, roster: extra.timMatriks[0].anggota, nips: extra.pegawai.map((p) => p.nipbaru).sort() };
    };

    it('tim: anggota lain masuk, yang keluar tetap diakhiri, dan impor setelah didaftarkan melengkapi data', async () => {
      const { extra, baru, anggotaAktif, imporTim, roster, nips } = await siapkan();
      // Dua ID KIPAPP untuk orang yang sama dilaporkan sekali.
      const run = await imporTim([...roster.slice(0, 2), { ...baru, isketua: 0 }, { ...baru, pegawaiid: `${extra.prefix}48`, isketua: 0 }]);
      expect(run).toMatchObject({ status: 'PARTIAL', counters: { failed: 0 } });
      expect(run.errorDetails).toEqual([
        { entryIndex: 0, externalId: extra.ids.tim1, code: 'PEGAWAI_UNRESOLVED', message: `Orang Baru (NIP ${baru.nipbaru}) belum terdaftar di Kinara` },
      ]);
      expect(run.errorMessage).toMatch(/1 pegawai belum terdaftar.*sync Menara/);
      expect(await anggotaAktif()).toEqual(nips.slice(0, 2));

      await seedMenaraEmployees(prisma, [baru]);
      const lengkap = [...roster, { ...baru, isketua: 0 }];
      expect((await imporTim(lengkap)).status).toBe('OK');
      expect(await anggotaAktif()).toEqual([...nips, baru.nipbaru].sort());
      expect((await imporTim(lengkap)).counters).toMatchObject({ inserted: 0, updated: 0, failed: 0 });
    });

    it('tim: ketua belum terdaftar tetap menjadi sumber nama RK Ketua', async () => {
      const { extra, baru } = await siapkan();
      const rkkBaru = `${extra.prefix}87`;
      const rk = (rencanakinerja: string) => [{ id: `${extra.prefix}86`, rkketuaid: rkkBaru, rencanakinerja }];
      const anggota = [{ ...extra.timMatriks[1].anggota[0], isketua: 0, rencanakinerja: rk('RK anggota') }, { ...baru, isketua: 1, rencanakinerja: rk('RK ketua') }];
      expect((await runEntries(prisma, timMatriksHandler, [{ ...extra.timMatriks[1], anggota }], noFence)).status).toBe('PARTIAL');
      expect((await prisma.rKKetua.findUniqueOrThrow({ where: { kipappRkKetuaId: rkkBaru } })).name).toBe('RK ketua');
    });

    it.each([
      ['seluruh roster belum terdaftar', (_roster: unknown[], baru: object) => [baru]],
      ['ada baris tanpa NIP valid', (roster: unknown[], baru: object) => [roster[0], { ...baru, nipbaru: '' }]],
    ])('tim: %s → tidak ada keanggotaan yang diakhiri', async (_label, susun) => {
      const { baru, anggotaAktif, imporTim, roster, nips } = await siapkan();
      const run = await imporTim(susun(roster, baru));
      expect(run.status).toBe('PARTIAL');
      expect(run.warnings).toEqual([expect.stringMatching(/keanggotaan tidak diakhiri/)]);
      expect(await anggotaAktif()).toEqual(nips);
    });

    it('proyek: anggota lain masuk; admin belum terdaftar tidak menggeser PIC pilihan Kinara', async () => {
      const { extra, baru } = await siapkan();
      const proyek = await prisma.proyek.findUniqueOrThrow({ where: { kipappProyekId: extra.ids.proyek1 } });
      const pilihan = await prisma.proyekPIC.findFirstOrThrow({ where: { proyekId: proyek.id } });
      await prisma.proyekPIC.update({ where: { id: pilihan.id }, data: { isPrimary: true } });
      const admin = { ...baru, anggotaid: `${extra.prefix}59`, isadmin: 1 };
      const run = await runEntries(prisma, proyekHandler, [{ ...extra.proyek[0], namaproyek: 'Nama Baru', anggota: [admin, ...extra.proyek[0].anggota] }], noFence);
      expect(run).toMatchObject({ status: 'PARTIAL', counters: { failed: 0 } });
      expect(run.errorDetails.map((d) => d.code)).toEqual(['PEGAWAI_UNRESOLVED']);
      expect((await prisma.proyek.findUniqueOrThrow({ where: { id: proyek.id } })).name).toBe('Nama Baru');
      const pics = await prisma.proyekPIC.findMany({ where: { proyekId: proyek.id, isPrimary: true } });
      expect(pics.map((p) => p.pegawaiId)).toEqual([pilihan.pegawaiId]);
    });
  });

  it('proyek: nama RK Ketua disegarkan dari rencanakinerjaketua; induk berbeda → HIERARCHY_CONFLICT', async () => {
    const renamed = [{ ...graph.proyek[0], rencanakinerjaketua: 'RK Ketua Diperbarui' }];
    expect((await runEntries(prisma, proyekHandler, renamed, noFence)).status).toBe('OK');
    const rkKetua = await prisma.rKKetua.findUniqueOrThrow({ where: { kipappRkKetuaId: graph.ids.rkKetua1 } });
    expect(rkKetua.name).toBe('RK Ketua Diperbarui');

    const moved = [{ ...graph.proyek[0], rkketuaid: graph.ids.rkKetua2, timkerjaid: graph.ids.tim2 }];
    const run = await runEntries(prisma, proyekHandler, moved, noFence);
    expect(run.status).toBe('ERROR');
    expect(run.errorDetails[0].code).toBe('HIERARCHY_CONFLICT');
  });

  it('metadata periode dibaca per entri, bukan disalin dari entri pertama', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const kipappPeriodeId = 700_000 + Math.floor(Math.random() * 100_000);
    try {
      const run = await runEntries(prisma, timMatriksHandler, [
        { timkerjaid: `${graph.prefix}17`, namatim: 'Tim periode default', ...graph.periode },
        { timkerjaid: `${graph.prefix}18`, namatim: 'Tim periode lain', periodeid: kipappPeriodeId, tahun: year },
      ], noFence);
      expect(run.status).toBe('OK');
      const first = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: `${graph.prefix}17` }, include: { periode: true } });
      const second = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: `${graph.prefix}18` }, include: { periode: true } });
      expect(first.periode?.kipappPeriodeId).toBe(graph.periode.periodeid);
      expect(second.periode).toMatchObject({ kipappPeriodeId, year });
    } finally {
      // Data uji periode acak tidak boleh menumpuk di kinara_test bersama.
      const timIds = [`${graph.prefix}17`, `${graph.prefix}18`];
      await prisma.anggotaTim.deleteMany({ where: { tim: { kipappTimId: { in: timIds } } } });
      await prisma.tim.deleteMany({ where: { kipappTimId: { in: timIds } } });
      await prisma.periodeKinerja.deleteMany({ where: { kipappPeriodeId } });
    }
  });

  it('proyek tanpa timkerjaid → PARENT_MISSING', async () => {
    const { timkerjaid: _t, ...noTim } = graph.proyek[1];
    const run = await runEntries(prisma, proyekHandler, [noTim], noFence);
    expect(run.errorDetails[0].code).toBe('PARENT_MISSING');
  });

  it('Tim soft-deleted ditolak tanpa membuat pengganti', async () => {
    const extra = buildM1Graph();
    await seedM1Graph(prisma, extra);
    await prisma.tim.update({ where: { kipappTimId: extra.ids.tim1 }, data: { deletedAt: new Date() } });
    const run = await runEntries(prisma, timMatriksHandler, [extra.timMatriks[0]], noFence);
    expect(run.errorDetails[0].code).toBe('KIPAPP_ID_SOFT_DELETED');
    expect(await prisma.tim.count({ where: { kipappTimId: extra.ids.tim1 } })).toBe(1);
  });

  it('last-sync-wins: isKetua anggota tim berpindah mengikuti sumber', async () => {
    const entry = graph.timMatriks[1];
    const pegawaiOf = async (kipappPegawaiId: string) => (await prisma.pegawai.findUniqueOrThrow({ where: { kipappPegawaiId } })).id;
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim2 } });
    const current = await prisma.anggotaTim.findFirstOrThrow({ where: { timId: tim.id, isKetua: true, deletedAt: null } });
    const newKetua = entry.anggota[0];
    const target = (await pegawaiOf(newKetua.pegawaiid)) === current.pegawaiId ? entry.anggota[1] : newKetua;
    const flipped = { ...entry, anggota: entry.anggota.map((a) => ({ ...a, isketua: a.pegawaiid === target.pegawaiid ? 1 : 0 })) };
    const run = await runEntries(prisma, timMatriksHandler, [flipped], noFence);
    expect(run.status).toBe('OK');
    expect(run.counters.updated).toBeGreaterThanOrEqual(1);
    const rows = await prisma.anggotaTim.findMany({ where: { timId: tim.id, deletedAt: null } });
    expect(rows.filter((r) => r.isKetua).map((r) => r.pegawaiId)).toEqual([await pegawaiOf(target.pegawaiid)]);
    expect(rows.find((r) => r.pegawaiId === current.pegawaiId)?.isKetua).toBe(false);
  });

  it('last-sync-wins: ProyekPIC primary berpindah via isadmin; nama proyek disegarkan, deskripsi lokal tetap', async () => {
    const entry = graph.proyek[1];
    const proyek = await prisma.proyek.findUniqueOrThrow({ where: { kipappProyekId: graph.ids.proyek2 } });
    await prisma.proyek.update({ where: { id: proyek.id }, data: { description: 'deskripsi lokal' } });
    const adminPegawai = entry.anggota[2];
    const changed = {
      ...entry,
      namaproyek: `Proyek Baru ${graph.prefix}`,
      anggota: entry.anggota.map((a) => ({ ...a, isadmin: a.pegawaiid === adminPegawai.pegawaiid ? 1 : 0 })),
    };
    const run = await runEntries(prisma, proyekHandler, [changed], noFence);
    expect(run.status).toBe('OK');
    const pics = await prisma.proyekPIC.findMany({ where: { proyekId: proyek.id }, include: { pegawai: true } });
    expect(pics.filter((p) => p.isPrimary).map((p) => p.pegawai.kipappPegawaiId)).toEqual([adminPegawai.pegawaiid]);
    expect(await prisma.proyek.findUniqueOrThrow({ where: { id: proyek.id } })).toMatchObject({ name: `Proyek Baru ${graph.prefix}`, description: 'deskripsi lokal' });
  });

  it('proyek dengan dua admin KIPAPP: satu PIC utama yang tidak berpindah antar-impor selama masih admin', async () => {
    const extra = buildM1Graph();
    await seedM1Graph(prisma, extra);
    const [entry] = extra.proyek;
    const [a, b] = entry.anggota.map((x) => x.pegawaiid);
    const proyek = await prisma.proyek.findUniqueOrThrow({ where: { kipappProyekId: extra.ids.proyek1 } });
    const impor = async (admins: string[], reversed = false) => {
      const anggota = entry.anggota.map((x) => ({ ...x, isadmin: admins.includes(x.pegawaiid) ? 1 : 0 }));
      const run = await runEntries(prisma, proyekHandler, [{ ...entry, anggota: reversed ? anggota.reverse() : anggota }], noFence);
      expect(run.errorDetails).toEqual([]);
      const pics = await prisma.proyekPIC.findMany({ where: { proyekId: proyek.id, isPrimary: true }, include: { pegawai: true } });
      return { updated: run.counters.updated, utama: pics.map((p) => p.pegawai.kipappPegawaiId) };
    };

    expect((await impor([a, b])).utama).toEqual([a]);
    expect(await impor([a, b])).toEqual({ updated: 0, utama: [a] });
    expect(await impor([a, b], true)).toEqual({ updated: 0, utama: [a] });

    // Pilihan di Kinara dihormati selama orangnya masih admin di KIPAPP.
    await prisma.proyekPIC.updateMany({ where: { proyekId: proyek.id }, data: { isPrimary: false } });
    await prisma.proyekPIC.updateMany({ where: { proyekId: proyek.id, pegawai: { kipappPegawaiId: b } }, data: { isPrimary: true } });
    expect(await impor([a, b])).toEqual({ updated: 0, utama: [b] });

    expect((await impor([a])).utama).toEqual([a]);
  });

  it('proyek tanpa admin KIPAPP: PIC utama pilihan di Kinara tidak dihapus impor', async () => {
    const extra = buildM1Graph();
    await seedM1Graph(prisma, extra);
    const where = { proyek: { kipappProyekId: extra.ids.proyek1 } };
    const utama = async () => (await prisma.proyekPIC.findMany({ where: { ...where, isPrimary: true }, include: { pegawai: true } })).map((p) => p.pegawai.kipappPegawaiId);
    expect(await utama()).toEqual([]);

    const pilihan = extra.proyek[0].anggota[1].pegawaiid;
    await prisma.proyekPIC.updateMany({ where: { ...where, pegawai: { kipappPegawaiId: pilihan } }, data: { isPrimary: true } });
    const run = await runEntries(prisma, proyekHandler, [extra.proyek[0]], noFence);
    expect(run.counters).toMatchObject({ inserted: 0, updated: 0, failed: 0 });
    expect(await utama()).toEqual([pilihan]);
  });

  it('proyek tidak pernah membuat RKAnggota (setelah semua re-run)', async () => {
    const count = await prisma.rKAnggota.count({ where: { proyek: { kipappProyekId: { in: [graph.ids.proyek1, graph.ids.proyek2] } } } });
    expect(count).toBe(0);
  });
});
