/**
 * HTTP Kirim Pelaksanaan (spec #223): saklar, kepemilikan, siap kirim, pilihan RK SKP, rencana per
 * triwulan, resi, hasil yang belum pasti, pemindahan ke RK tim, dan siapa yang bisa melihat catatan.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createActor, createOrgFixture, invoke, sessionFor, uniq, type Actor, type OrgFixture } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
const auth = (await import('@/infrastructure/auth/auth')).auth as unknown as ReturnType<typeof vi.fn>;
const { POST: PREPARE } = await import('@/app/api/v1/integrations/kipapp/kirim/prepare/route');
const { POST: RECEIPT } = await import('@/app/api/v1/integrations/kipapp/kirim/receipt/route');
const { DELETE: CLOSE } = await import('@/app/api/v1/integrations/kipapp/kirim/receipt/[id]/route');
const { PATCH: ISIAN } = await import('@/app/api/v1/aktivitas/[id]/isian-kirim/route');
const { GET: RK_LIST, PATCH: RK_PICK } = await import('@/app/api/v1/aktivitas/[id]/rk-skp/route');
const { PATCH: PASANGAN } = await import('@/app/api/v1/integrations/kipapp/skp/pasangan/route');
const { GET: SKP_SAYA, POST: SYNC } = await import('@/app/api/v1/integrations/kipapp/skp/route');
const { GET: LIST } = await import('@/app/api/v1/aktivitas/route');
const { GET: DETAIL } = await import('@/app/api/v1/aktivitas/[id]/route');
const { POST: VERIFY } = await import('@/app/api/v1/aktivitas/[id]/verify/route');
const { POST: TAUTKAN } = await import('@/app/api/v1/aktivitas/[id]/tautkan/route');
const { POST: REJECT } = await import('@/app/api/v1/aktivitas/[id]/lampiran/[lampiranId]/reject/route');

const SAKLAR = ['KIPAPP_SKP_SYNC', 'KIPAPP_KIRIM'] as const;
const asli = SAKLAR.map((key) => process.env[key]);
const HASH = 'a'.repeat(64);
let fx: OrgFixture;
let saya: Actor;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);
const prepare = async (...aktivitasIds: string[]) => {
  const res = await invoke(PREPARE, { method: 'POST', body: { aktivitasIds } });
  return { ...res, rencana: res.json?.data?.aktivitas?.[0] };
};
const receipt = (body: Record<string, unknown>) =>
  invoke(RECEIPT, { method: 'POST', body: { payloadHash: HASH, hasil: 'terkirim', ...body } });
const isian = (id: string, body: unknown) => invoke(ISIAN, { method: 'PATCH', params: { id }, body });
const pilih = (id: string, triwulan: number, rkSkpId: string | null, tahun = 2026) =>
  invoke(RK_PICK, { method: 'PATCH', params: { id }, body: { tahun, triwulan, rkSkpId } });
const tautkan = (id: string, rkAnggotaId: string) =>
  invoke(TAUTKAN, { method: 'POST', params: { id }, body: { rkAnggotaId } });

async function buatRk(pegawaiId: string, triwulan: number, extra: Record<string, unknown> = {}) {
  const key = uniq();
  const skp = await prisma.skpPegawai.create({
    data: {
      pegawaiId, kipappSkpId: `skp-${key}`, tahun: 2026, triwulan, status: 'Sedang dibuat', syncedAt: new Date(),
      rk: { create: { kipappRkId: `rk-${key}`, jenis: 'UTAMA', nama: `RK ${key}`, ...extra } },
    },
    include: { rk: true },
  });
  return { ...skp.rk[0], skp };
}
const buatCatatan = (pegawaiId: string, extra: Record<string, unknown> = {}) =>
  prisma.aktivitas.create({
    data: {
      code: `CAT-${uniq()}`, name: 'Menyusun notula', status: 'IN_PROGRESS', pegawaiId,
      startDate: new Date('2026-10-05'), dueDate: new Date('2026-10-06'), ...extra,
    },
  });
const kirimSemua = async (id: string) => {
  const { rencana } = await prepare(id);
  for (const s of rencana.segmen) {
    const res = await receipt({
      aktivitasId: id, rkSkpId: s.rkSkpId, segmentStart: s.segmentStart, segmentEnd: s.segmentEnd,
      payloadHash: s.payloadHash, externalId: s.externalId ?? `keg-${uniq()}`,
    });
    expect(res.status).toBe(200);
  }
};

describe('Kirim Pelaksanaan mandiri', () => {
  beforeAll(async () => {
    fx = await createOrgFixture(prisma);
    saya = fx.anggota;
  });
  beforeEach(() => {
    for (const key of SAKLAR) process.env[key] = 'all';
    as(saya);
  });
  afterEach(async () => {
    await prisma.skpPegawai.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.aktivitas.deleteMany({ where: { id: { not: fx.aktivitas.id } } });
    await prisma.aktivitasIsianKirim.deleteMany();
    await prisma.aktivitasLampiran.deleteMany();
    await prisma.aktivitas.update({
      where: { id: fx.aktivitas.id },
      data: { status: 'TODO', autoAssessedAt: null, startDate: new Date('2026-10-05'), dueDate: new Date('2026-10-06') },
    });
  });
  afterAll(async () => {
    SAKLAR.forEach((key, index) => {
      if (asli[index] === undefined) delete process.env[key];
      else process.env[key] = asli[index];
    });
    await deleteAllTestData(prisma);
    await prisma.$disconnect();
  });

  it('saklar Kirim mati secara bawaan di semua endpoint, dan daftar aktivitas tidak memuat status kirim', async () => {
    const catatan = await buatCatatan(saya.id);
    const rk = await buatRk(saya.id, 4);
    delete process.env.KIPAPP_KIRIM;
    const segmen = { aktivitasId: catatan.id, rkSkpId: rk.id, segmentStart: '2026-10-05', segmentEnd: '2026-10-06', externalId: '1' };
    const statuses = [
      await prepare(catatan.id), await receipt(segmen), await isian(catatan.id, { siapKirim: true }),
      await pilih(catatan.id, 4, rk.id), await invoke(RK_LIST, { params: { id: catatan.id } }),
      await invoke(PASANGAN, { method: 'PATCH', body: { rkSkpId: rk.id, rkAnggotaId: null } }),
      await invoke(CLOSE, { method: 'DELETE', params: { id: catatan.id } }),
    ].map((res) => res.status);
    expect(new Set(statuses)).toEqual(new Set([403]));
    const list = await invoke(LIST, { path: '/api/v1/aktivitas?statusTautan=BELUM_TERTAUT' });
    expect(list.json.data.every((row: { kipappDelivery?: unknown }) => !row.kipappDelivery)).toBe(true);
    const dibuka = async () => (await invoke(SKP_SAYA, { path: '/api/v1/integrations/kipapp/skp?tahun=2026' })).json.kirimDibuka;
    expect(await dibuka()).toBe(false);
    process.env.KIPAPP_KIRIM = 'all';
    expect(await dibuka()).toBe(true);
  });

  it('dua pegawai pada satu RK tim punya tanda, isian, dan resi masing-masing', async () => {
    const rekan = await createActor(prisma, fx.anggota.unitKerja, 'PEGAWAI');
    await prisma.anggotaRKAnggota.create({ data: { rkAnggotaId: fx.rkAnggota.id, pegawaiId: rekan.id } });
    await buatRk(saya.id, 4, { rkAnggotaId: fx.rkAnggota.id });
    await buatRk(rekan.id, 4, { rkAnggotaId: fx.rkAnggota.id });
    expect((await isian(fx.aktivitas.id, { siapKirim: true, progres: 40 })).status).toBe(200);
    await kirimSemua(fx.aktivitas.id);

    as(rekan);
    expect((await prepare(fx.aktivitas.id)).rencana.alasan).toMatch(/Tandai siap kirim/);
    const milikRekan = await isian(fx.aktivitas.id, { siapKirim: true });
    expect(milikRekan.json.data).toMatchObject({ status: 'belum_dikirim', isian: { progres: 100 } });

    // Pengingat tenggat berhenti hanya untuk yang sudah menandai.
    await prisma.unitKerja.update({ where: { id: fx.anggota.unitKerja.id }, data: { timezone: 'Asia/Jakarta' } });
    await prisma.aktivitas.update({ where: { id: fx.aktivitas.id }, data: { dueDate: new Date('2026-10-20') } });
    await prisma.aktivitasIsianKirim.updateMany({ where: { pegawaiId: rekan.id }, data: { siapKirimAt: null } });
    const { PrismaDeadlineDeliveryStore } = await import('@/infrastructure/database/services/PrismaDeadlineDeliveryStore');
    const claims = await new PrismaDeadlineDeliveryStore(prisma).claimDueDeliveries(new Date('2026-10-19T01:00:00Z'));
    expect(claims.map((claim) => claim.pegawaiId)).toEqual([rekan.id]);
    await prisma.anggotaRKAnggota.deleteMany({ where: { pegawaiId: rekan.id } });
  });

  it('401 tanpa sesi, 403 untuk auditor, 400 untuk isi yang salah', async () => {
    as(null);
    expect((await prepare(fx.aktivitas.id)).status).toBe(401);
    as(await createActor(prisma, fx.unitKerja, 'AUDITOR'));
    expect((await isian(fx.aktivitas.id, { siapKirim: true })).status).toBe(403);
    as(saya);
    expect((await isian(fx.aktivitas.id, {})).status).toBe(400);
    expect((await isian(fx.aktivitas.id, { progres: 101 })).status).toBe(400);
    expect((await prepare('bukan-uuid')).status).toBe(400);
    const tanpaId = { aktivitasId: fx.aktivitas.id, rkSkpId: fx.aktivitas.id, segmentStart: '2026-10-05', segmentEnd: '2026-10-06' };
    expect((await receipt(tanpaId)).status).toBe(400);
  });

  it('catatan tanpa RK tim: tandai, pilih RK SKP, kirim, lalu perlu kirim ulang saat isinya berubah', async () => {
    const catatan = await buatCatatan(saya.id);
    const rk = await buatRk(saya.id, 4, { jenis: 'TAMBAHAN' });
    expect((await prepare(catatan.id)).rencana.alasan).toMatch(/Tandai siap kirim/);

    const ditandai = await isian(catatan.id, { siapKirim: true, capaian: 'Notula 1 dokumen' });
    expect(ditandai.json.data).toMatchObject({ siapKirim: true, eligible: false, status: 'belum_dikirim' });
    expect(ditandai.json.data.ineligibilityReason).toMatch(/Pilih RK di SKP triwulan IV 2026/);

    const pilihan = await invoke(RK_LIST, { params: { id: catatan.id } });
    expect(pilihan.json.data).toMatchObject({ jenis: 'TAUTAN', triwulan: [{ triwulan: 4, dipilihId: null, pilihan: [{ id: rk.id }] }] });
    expect((await pilih(catatan.id, 4, rk.id)).json.data).toMatchObject({ eligible: true, triwulan: [{ rkSkp: { id: rk.id } }] });

    const { rencana, json } = await prepare(catatan.id);
    expect(json.data.externalIdKinara).toEqual([]);
    expect(rencana.segmen).toEqual([
      expect.objectContaining({
        tahun: 2026, triwulan: 4, segmentStart: '2026-10-05', segmentEnd: '2026-10-06', action: 'create', externalId: null,
        kipappSkpId: rk.skp.kipappSkpId, kipappRkId: rk.kipappRkId, kegiatan: 'Menyusun notula',
        capaian: 'Notula 1 dokumen', progres: 100, masukCapaianSkp: false, dataDukung: null,
      }),
    ]);

    await kirimSemua(catatan.id);
    const terkirim = await prepare(catatan.id);
    expect(terkirim.rencana.segmen[0].action).toBe('skip');
    expect(terkirim.json.data.externalIdKinara).toHaveLength(1);
    expect((await isian(catatan.id, { siapKirim: false })).status).toBe(409);

    const berubah = await isian(catatan.id, { progres: 50 });
    expect(berubah.json.data.status).toBe('perlu_kirim_ulang');
    expect((await prepare(catatan.id)).rencana.segmen[0]).toMatchObject({ action: 'update', externalId: terkirim.rencana.segmen[0].externalId });
  });

  it('triwulan dinilai sendiri-sendiri: RK yang kurang di satu triwulan tidak menahan yang lain', async () => {
    const catatan = await buatCatatan(saya.id, { startDate: new Date('2026-09-29') });
    const q4 = await buatRk(saya.id, 4);
    await isian(catatan.id, { siapKirim: true });
    await pilih(catatan.id, 4, q4.id);
    const { rencana } = await prepare(catatan.id);
    expect(rencana.alasan).toBeNull();
    expect(rencana.segmen.map((s: { triwulan: number; segmentStart: string }) => [s.triwulan, s.segmentStart])).toEqual([[4, '2026-10-01']]);
    expect(rencana.triwulanTanpaRk).toEqual([{ tahun: 2026, triwulan: 3 }]);

    await kirimSemua(catatan.id);
    await prisma.aktivitas.update({ where: { id: catatan.id }, data: { startDate: new Date('2026-09-01'), dueDate: new Date('2026-09-02') } });
    const pindah = (await prepare(catatan.id)).rencana;
    expect(pindah.resi).toEqual([expect.objectContaining({ triwulan: 4, tidakTerpakai: true })]);
    expect((await invoke(CLOSE, { method: 'DELETE', params: { id: pindah.resi[0].id } })).status).toBe(204);
    expect((await prepare(catatan.id)).rencana.resi).toEqual([]);
  });

  it('aktivitas RK tim: pasangan disarankan dari nama dan tim, berlaku per pegawai, RK Tambahan ditolak', async () => {
    await prisma.tim.update({ where: { id: fx.tim.id }, data: { kipappTimId: 'tim-1' } });
    const cocok = await buatRk(saya.id, 4, { nama: `  ${fx.rkAnggota.name.toUpperCase()} `, kipappTimId: 'tim-1' });
    await prisma.rkSkp.createMany({
      data: [
        { skpPegawaiId: cocok.skpPegawaiId, kipappRkId: 'lain', jenis: 'UTAMA', nama: fx.rkAnggota.name, kipappTimId: 'tim-2' },
        { skpPegawaiId: cocok.skpPegawaiId, kipappRkId: 'tambahan', jenis: 'TAMBAHAN', nama: fx.rkAnggota.name },
      ],
    });
    const data = (await invoke(RK_LIST, { params: { id: fx.aktivitas.id } })).json.data;
    expect(data.jenis).toBe('PASANGAN');
    expect(data.triwulan[0].pilihan.filter((p: { disarankan: boolean }) => p.disarankan).map((p: { id: string }) => p.id)).toEqual([cocok.id]);
    expect(data.triwulan[0].pilihan).toHaveLength(2);

    const tambahan = await prisma.rkSkp.findFirstOrThrow({ where: { kipappRkId: 'tambahan' } });
    expect((await pilih(fx.aktivitas.id, 4, tambahan.id)).status).toBe(400);
    expect((await pilih(fx.aktivitas.id, 4, cocok.id)).status).toBe(200);
    expect((await prisma.rkSkp.findUniqueOrThrow({ where: { id: cocok.id } })).rkAnggotaId).toBe(fx.rkAnggota.id);
    expect(await prisma.aktivitasRkSkp.count()).toBe(0);

    await isian(fx.aktivitas.id, { siapKirim: true });
    expect((await prepare(fx.aktivitas.id)).rencana.segmen).toHaveLength(1);
    expect((await pilih(fx.aktivitas.id, 4, null)).json.data.eligible).toBe(false);
  });

  it('DONE dari ketua siap tanpa tanda; DONE otomatis dari sistem tidak', async () => {
    await buatRk(saya.id, 4, { rkAnggotaId: fx.rkAnggota.id });
    await prisma.aktivitas.update({ where: { id: fx.aktivitas.id }, data: { status: 'DONE' } });
    expect((await prepare(fx.aktivitas.id)).rencana.segmen).toHaveLength(1);
    await prisma.aktivitas.update({ where: { id: fx.aktivitas.id }, data: { autoAssessedAt: new Date() } });
    expect((await prepare(fx.aktivitas.id)).rencana.alasan).toMatch(/Tandai siap kirim/);

    // Penilaian ketua sesudahnya menggantikan penilaian sistem.
    await prisma.aktivitas.update({ where: { id: fx.aktivitas.id }, data: { status: 'REVIEW' } });
    await prisma.aktivitasLampiran.create({
      data: {
        aktivitasId: fx.aktivitas.id, judul: 'Notula', jenis: 'LINK', url: 'https://drive.test/n',
        uploadedById: saya.id, status: 'APPROVED',
      },
    });
    as(fx.ketua);
    const nilai = await invoke(VERIFY, { method: 'POST', params: { id: fx.aktivitas.id }, body: { rentangNilai: 'NILAI_90_95' } });
    expect(nilai.status).toBe(200);
    as(saya);
    expect((await prepare(fx.aktivitas.id)).rencana.segmen).toHaveLength(1);
  });

  it('milik orang lain dijawab seperti tidak ada, termasuk untuk ketua, Kepala, dan RK SKP orang lain', async () => {
    const catatan = await buatCatatan(saya.id);
    const rkSaya = await buatRk(saya.id, 4);
    const rkKetua = await buatRk(fx.ketua.id, 4);
    for (const actor of [fx.ketua, fx.kepala, fx.outsider]) {
      as(actor);
      expect((await isian(catatan.id, { siapKirim: true })).status).toBe(404);
      expect((await pilih(catatan.id, 4, rkKetua.id)).status).toBe(404);
      expect((await prepare(catatan.id)).rencana).toMatchObject({ nama: '', segmen: [], alasan: expect.stringMatching(/bukan milik Anda/) });
    }
    as(saya);
    expect((await pilih(catatan.id, 4, rkKetua.id)).status).toBe(404);
    expect((await pilih(catatan.id, 3, rkSaya.id)).status).toBe(404);
    const dasar = { aktivitasId: catatan.id, segmentStart: '2026-10-05', segmentEnd: '2026-10-06', externalId: 'x' };
    expect((await receipt({ ...dasar, rkSkpId: rkKetua.id })).status).toBe(404);
    expect((await receipt({ ...dasar, rkSkpId: rkSaya.id, segmentEnd: '2027-01-02' })).status).toBe(400);
    expect(await prisma.kipappPelaksanaanReceipt.count()).toBe(0);
  });

  it('hasil yang belum pasti menahan pengiriman ulang sampai dipastikan, dan ID tidak dipakai dua aktivitas', async () => {
    const catatan = await buatCatatan(saya.id);
    const lain = await buatCatatan(saya.id);
    const rk = await buatRk(saya.id, 4);
    for (const { id } of [catatan, lain]) {
      await isian(id, { siapKirim: true });
      await pilih(id, 4, rk.id);
    }
    const dasar = { aktivitasId: catatan.id, rkSkpId: rk.id, segmentStart: '2026-10-05', segmentEnd: '2026-10-06' };
    const ragu = await receipt({ ...dasar, hasil: 'perlu_dicek', pesan: 'Waktu habis' });
    expect(ragu.json.data.status).toBe('perlu_dicek');
    expect((await prepare(catatan.id)).rencana.segmen[0].action).toBe('check');
    expect((await isian(catatan.id, { siapKirim: false })).status).toBe(409);
    // Gagal biasa sesudahnya tidak membuktikan kiriman pertama tidak tersimpan.
    for (const externalId of [null, 'pilihan-pegawai']) {
      const gagal = await receipt({ ...dasar, hasil: 'gagal', externalId, pesan: 'Sesi KIPAPP habis' });
      expect(gagal.json.data.status).toBe('perlu_dicek');
    }
    expect((await prepare(catatan.id)).rencana.segmen[0].action).toBe('check');

    expect((await receipt({ ...dasar, externalId: 'keg-1' })).json.data.status).not.toBe('perlu_dicek');
    // Perubahan pada ID yang dikenal aman diulang, jadi tidak kembali menjadi "perlu dicek".
    expect((await receipt({ ...dasar, hasil: 'perlu_dicek', externalId: 'keg-1' })).json.data.status).toBe('perlu_kirim_ulang');
    expect((await receipt({ ...dasar, aktivitasId: lain.id, externalId: 'keg-1' })).status).toBe(409);
    expect(await prisma.kipappPelaksanaanReceipt.count({ where: { aktivitasId: catatan.id } })).toBe(1);

    await prisma.aktivitas.update({ where: { id: catatan.id }, data: { deletedAt: new Date() } });
    expect((await prepare(lain.id)).json.data.externalIdKinara).toEqual([]);
  });

  it('mengirim ulang Pelaksanaan yang hilang: gagal biasa tidak mengubah resi, hasil yang belum pasti harus dicek', async () => {
    const catatan = await buatCatatan(saya.id);
    const rk = await buatRk(saya.id, 4);
    await isian(catatan.id, { siapKirim: true });
    await pilih(catatan.id, 4, rk.id);
    const dasar = { aktivitasId: catatan.id, rkSkpId: rk.id, segmentStart: '2026-10-05', segmentEnd: '2026-10-06' };
    await receipt({ ...dasar, externalId: 'keg-hilang' });

    await receipt({ ...dasar, hasil: 'gagal', externalId: null });
    expect((await prepare(catatan.id)).rencana.segmen[0]).toMatchObject({ action: 'update', externalId: 'keg-hilang' });

    expect((await receipt({ ...dasar, hasil: 'perlu_dicek', externalId: null })).json.data.status).toBe('perlu_dicek');
    const { rencana, json } = await prepare(catatan.id);
    expect(rencana).toMatchObject({ adaBelumPasti: true, resi: [], segmen: [{ action: 'check', externalId: null }] });
    expect(json.data.externalIdKinara).toEqual([]);
  });

  it('aktivitas yang dihapus hanya di Kinara tidak menyembunyikan Pelaksanaannya dari peringatan serupa', async () => {
    const lama = await buatCatatan(saya.id);
    const rk = await buatRk(saya.id, 4);
    await isian(lama.id, { siapKirim: true });
    await pilih(lama.id, 4, rk.id);
    await kirimSemua(lama.id);
    const baru = await buatCatatan(saya.id);
    expect((await prepare(baru.id)).json.data.externalIdKinara).toHaveLength(1);
    await prisma.aktivitas.update({ where: { id: lama.id }, data: { deletedAt: new Date() } });
    expect((await prepare(baru.id)).json.data.externalIdKinara).toEqual([]);
  });

  it('kiriman belum pasti tetap dilaporkan walau RK atau tanggalnya sudah berubah', async () => {
    const catatan = await buatCatatan(saya.id);
    const rk = await buatRk(saya.id, 4);
    await isian(catatan.id, { siapKirim: true });
    await pilih(catatan.id, 4, rk.id);
    const gagal = await receipt({
      aktivitasId: catatan.id, rkSkpId: rk.id, segmentStart: '2026-10-05', segmentEnd: '2026-10-06', hasil: 'perlu_dicek',
    });
    expect(gagal.status).toBe(200);
    await prisma.aktivitas.update({
      where: { id: catatan.id }, data: { startDate: new Date('2026-08-03'), dueDate: new Date('2026-08-04') },
    });
    expect((await prepare(catatan.id)).rencana).toMatchObject({ adaBelumPasti: true, resi: [] });
  });

  it('kiriman bersamaan untuk triwulan yang sama hanya membuat satu resi', async () => {
    const catatan = await buatCatatan(saya.id);
    const rk = await buatRk(saya.id, 4);
    const dasar = { aktivitasId: catatan.id, rkSkpId: rk.id, segmentStart: '2026-10-05', segmentEnd: '2026-10-06' };
    const hasil = await Promise.all([1, 2, 3].map((n) => receipt({ ...dasar, externalId: `keg-${n}` })));
    expect(hasil.map((res) => res.status)).toEqual([200, 200, 200]);
    expect(await prisma.kipappPelaksanaanReceipt.count()).toBe(1);
  });

  it('catatan pada RK SKP tidak terlihat ketua, punya keadaan sendiri, dan pindah ke RK tim hanya lewat pasangannya', async () => {
    const catatan = await buatCatatan(saya.id);
    const idDaftar = async (query: string) =>
      (await invoke(LIST, { path: `/api/v1/aktivitas?${query}` })).json.data.map((row: { id: string }) => row.id);
    as(fx.ketua);
    expect(await idDaftar('statusTautan=BELUM_TERTAUT')).toContain(catatan.id);

    as(saya);
    const rk = await buatRk(saya.id, 4);
    await pilih(catatan.id, 4, rk.id);
    expect(await idDaftar('statusTautan=BELUM_TERTAUT')).not.toContain(catatan.id);
    expect(await idDaftar('statusTautan=TERTAUT_RK_SKP')).toEqual([catatan.id]);
    as(fx.ketua);
    expect(await idDaftar('statusTautan=TERTAUT_RK_SKP')).toEqual([]);
    expect(await idDaftar('statusTautan=BELUM_TERTAUT')).not.toContain(catatan.id);
    expect((await invoke(DETAIL, { params: { id: catatan.id } })).status).toBe(404);
    as(fx.kepala);
    expect((await invoke(DETAIL, { params: { id: catatan.id } })).status).toBe(200);

    as(saya);
    expect((await tautkan(catatan.id, fx.rkAnggota.id)).status).toBe(409);
    const pasangan = (rkAnggotaId: string | null) =>
      invoke(PASANGAN, { method: 'PATCH', body: { rkSkpId: rk.id, rkAnggotaId } });
    as(fx.outsider);
    expect((await pasangan(null)).status).toBe(404);
    as(saya);
    await isian(catatan.id, { siapKirim: true });
    await kirimSemua(catatan.id);
    expect((await pasangan(fx.rkAnggota.id)).status).toBe(204);
    expect((await tautkan(catatan.id, fx.rkAnggota.id)).status).toBe(200);
    expect(await prisma.aktivitasRkSkp.count({ where: { deletedAt: null } })).toBe(0);
    const sesudah = (await prepare(catatan.id)).rencana;
    expect(sesudah.segmen[0].action).toBe('skip');
    expect(sesudah.resi).toHaveLength(1);
  });

  it('sinkron menandai yang sudah dikirim untuk dinilai dan melepas pasangan RK yang hilang', async () => {
    const rk = await buatRk(saya.id, 4, { rkAnggotaId: fx.rkAnggota.id });
    await isian(fx.aktivitas.id, { siapKirim: true });
    await kirimSemua(fx.aktivitas.id);
    const { externalId } = (await prepare(fx.aktivitas.id)).rencana.resi[0];
    const sinkron = (pelaksanaanDikirim: string[], rows = [rk]) =>
      invoke(SYNC, {
        method: 'POST',
        body: {
          tahun: 2026,
          skp: [{
            skpId: rk.skp.kipappSkpId, triwulan: 4, status: 'Dikirim', nip: saya.nip, nipBps: null, pelaksanaanDikirim,
            rk: rows.map((row) => ({
              rkId: row.kipappRkId, jenis: 'UTAMA', nama: row.nama, rkAtasan: null, kipappTimId: null, namaTim: null,
              jumlahCapaian: 1, jumlahBuktiDukung: 2, nip: saya.nip, nipBps: null, iki: [],
            })),
          }],
        },
      });
    const res = await sinkron([externalId]);
    expect(res.json.data[0].rk[0]).toMatchObject({ jumlahBuktiDukung: 2, rkTim: { id: fx.rkAnggota.id } });
    expect((await isian(fx.aktivitas.id, { progres: 10 })).json.data).toMatchObject({ status: 'terkirim', dikirimDinilai: true });
    await sinkron([]);
    expect((await isian(fx.aktivitas.id, { progres: 10 })).json.data).toMatchObject({ status: 'perlu_kirim_ulang', dikirimDinilai: false });
    await sinkron([], []);
    expect((await prisma.rkSkp.findUniqueOrThrow({ where: { id: rk.id } })).rkAnggotaId).toBeNull();
  });

  it('bukti pada catatan RK SKP tidak diperingatkan, karena ketua tidak bisa memeriksanya', async () => {
    const rk = await buatRk(saya.id, 4);
    const catatan = await buatCatatan(saya.id);
    await prisma.aktivitasLampiran.create({
      data: { aktivitasId: catatan.id, judul: 'Notula', jenis: 'LINK', url: 'https://drive.test/n', uploadedById: saya.id },
    });
    await pilih(catatan.id, 4, rk.id);
    expect((await isian(catatan.id, { siapKirim: true })).json.data).toMatchObject({ eligible: true, hasUncheckedEvidence: false });
    expect((await prepare(catatan.id)).rencana).toMatchObject({
      hasUncheckedEvidence: false, segmen: [{ dataDukung: 'https://drive.test/n' }],
    });
  });

  it('bukti terkirim yang ditolak ketua memberi tahu pengirimnya; bukti yang tidak terpakai tidak', async () => {
    await buatRk(saya.id, 4, { rkAnggotaId: fx.rkAnggota.id });
    const lampiran = (url: string, createdAt: string) =>
      prisma.aktivitasLampiran.create({
        data: { aktivitasId: fx.aktivitas.id, judul: url, jenis: 'LINK', url, uploadedById: saya.id, createdAt: new Date(createdAt) },
      });
    const dipakai = await lampiran('https://drive.test/a', '2026-10-01');
    const cadangan = await lampiran('https://drive.test/b', '2026-10-02');
    await isian(fx.aktivitas.id, { siapKirim: true });
    expect((await prepare(fx.aktivitas.id)).rencana).toMatchObject({ hasUncheckedEvidence: true, segmen: [{ dataDukung: 'https://drive.test/a' }] });
    await kirimSemua(fx.aktivitas.id);

    const tolak = (lampiranId: string) =>
      invoke(REJECT, { method: 'POST', params: { id: fx.aktivitas.id, lampiranId }, body: { catatanRevisi: 'Kurang lengkap' } });
    as(fx.ketua);
    expect((await tolak(cadangan.id)).status).toBe(200);
    expect(await prisma.notification.count({ where: { title: 'Pelaksanaan perlu dikirim ulang' } })).toBe(0);
    expect((await tolak(dipakai.id)).status).toBe(200);
    const notifikasi = await prisma.notification.findMany({ where: { title: 'Pelaksanaan perlu dikirim ulang' } });
    expect(notifikasi.map((row) => row.userId)).toEqual([saya.userId]);
  });
});
