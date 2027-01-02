import { describe, expect, it, mock } from 'bun:test';
import type {
  KipappRencanaAktivitas,
  KipappRencanaKirim,
  KipappRencanaSegmen,
  KipappResi,
} from '@/application/services/kipapp/kipapp-kirim-service';
import type { KipappDeliverySummary } from '@/core/services/kipapp-kirim';
import {
  KIRIM_BARU,
  hapusPelaksanaanAktivitas,
  jalankanKirim,
  peringatanPilihan,
  periksaKirim,
  perluDitinjau,
  pilihanAwal,
  selectSiapDikirim,
  type KirimApi,
} from '@/presentation/hooks/kipapp-kirim-flow';
import { ApiError } from '@/shared/lib/api-client';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import type { KipappPelaksanaan } from '@/shared/kipapp-bridge/protocol';

const SKP = 'skp-4';

const segmen = (extra: Partial<KipappRencanaSegmen> = {}): KipappRencanaSegmen => ({
  tahun: 2026, triwulan: 4, segmentStart: '2026-11-02', segmentEnd: '2026-11-05', action: 'create', externalId: null,
  payloadHash: 'hash', rkSkpId: 'rk-skp-1', rkNama: 'RK uji', kipappSkpId: SKP, kipappRkId: 'rk-1',
  kegiatan: 'Rapat evaluasi', capaian: 'Rapat evaluasi', progres: 100, masukCapaianSkp: true, dataDukung: null, ...extra,
});
const aktivitas = (extra: Partial<KipappRencanaAktivitas> = {}): KipappRencanaAktivitas => ({
  aktivitasId: 'a1', nama: 'Rapat evaluasi', alasan: null, hasLocalOnlyEvidence: false, hasUncheckedEvidence: false,
  segmen: [segmen()], triwulanTanpaRk: [], adaBelumPasti: false, resi: [], ...extra,
});
const resi = (extra: Partial<KipappResi> = {}): KipappResi => ({
  id: 'resi-1', tahun: 2026, triwulan: 4, kipappSkpId: SKP, externalId: 'keg-1', tidakTerpakai: false, dikirimDinilai: false, ...extra,
});
const baris = (extra: Partial<KipappPelaksanaan> = {}): KipappPelaksanaan => ({
  id: 'keg-lain', rkId: 'rk-1', kegiatan: 'Rapat  Evaluasi', tanggal: '2026-11-03', tanggalSelesai: '2026-11-03', sudahDikirim: false, ...extra,
});

function setup(rencana: KipappRencanaAktivitas[], opts: { rows?: KipappPelaksanaan[]; externalIdKinara?: string[] } = {}) {
  const bridge = new FakeKipappBridge();
  bridge.pelaksanaan.set(SKP, opts.rows ?? []);
  const data: KipappRencanaKirim = { aktivitas: rencana, externalIdKinara: opts.externalIdKinara ?? [] };
  const api = {
    prepare: mock<KirimApi['prepare']>(async () => data),
    recordReceipt: mock<KirimApi['recordReceipt']>(async () => ({})),
    closeReceipt: mock<KirimApi['closeReceipt']>(async () => ({})),
  };
  return { bridge, api };
}

const bolehLanjut = async () => ({ ok: true as const, activeProfile: null }) as never;

describe('selectSiapDikirim', () => {
  it('memilih aktivitas layak yang belum terkirim, termasuk yang perlu dicek', () => {
    const task = (id: string, extra: Partial<KipappDeliverySummary>) => ({
      id,
      kipappDelivery: { eligible: true, status: 'belum_dikirim', ...extra } as KipappDeliverySummary,
    });
    expect(
      selectSiapDikirim([
        task('baru', {}),
        task('ulang', { status: 'perlu_kirim_ulang' }),
        task('cek', { status: 'perlu_dicek' }),
        task('sudah', { status: 'terkirim' }),
        task('belum-siap', { eligible: false, status: null }),
        { id: 'tanpa-ringkasan', kipappDelivery: null },
      ]),
    ).toEqual(['baru', 'ulang', 'cek']);
  });
});

describe('periksaKirim', () => {
  it('tanpa peringatan: semua terpilih dan boleh langsung dikirim, tanpa menulis apa pun', async () => {
    const deps = setup([aktivitas()]);
    const tinjauan = await periksaKirim(deps, ['a1']);
    expect(perluDitinjau(tinjauan)).toBe(false);
    expect(pilihanAwal(tinjauan)).toEqual({ 'a1:2026-4': true });
    expect(deps.bridge.pelaksanaan.get(SKP)).toEqual([]);
    expect(deps.api.recordReceipt).not.toHaveBeenCalled();
  });

  it('memperingatkan Pelaksanaan serupa yang bukan dari Kinara, tetapi tetap boleh dikirim', async () => {
    const serupa = await periksaKirim(setup([aktivitas()], { rows: [baris()] }), ['a1']);
    expect(serupa.kirim[0].peringatan.join()).toContain('serupa');
    expect(perluDitinjau(serupa)).toBe(true);
    expect(pilihanAwal(serupa)).toEqual({ 'a1:2026-4': true });

    for (const rows of [
      [baris({ rkId: 'rk-2' })],
      [baris({ tanggal: '2026-10-01', tanggalSelesai: '2026-10-02' })],
      [baris({ kegiatan: 'Hal lain' })],
    ]) {
      expect((await periksaKirim(setup([aktivitas()], { rows }), ['a1'])).kirim[0].peringatan).toEqual([]);
    }
    const milikKinara = setup([aktivitas()], { rows: [baris()], externalIdKinara: ['keg-lain'] });
    expect((await periksaKirim(milikKinara, ['a1'])).kirim[0].peringatan).toEqual([]);
  });

  it('Pelaksanaan yang hilang dari KIPAPP tidak terpilih sendiri, lalu dikirim sebagai data baru bila dipilih', async () => {
    const deps = setup([aktivitas({ segmen: [segmen({ action: 'update', externalId: 'keg-1' })] })]);
    const tinjauan = await periksaKirim(deps, ['a1']);
    expect(tinjauan.kirim[0].hilang).toBe(true);
    expect(pilihanAwal(tinjauan)).toEqual({ 'a1:2026-4': false });

    const { hasil } = await jalankanKirim(deps, tinjauan, { 'a1:2026-4': true });
    expect(hasil[0].status).toBe('berhasil');
    expect(deps.api.recordReceipt.mock.calls[0][0]).toMatchObject({ hasil: 'terkirim', externalId: 'fake-keg-1' });
  });

  it.each([
    ['mengubah yang masih ada', [baris({ id: 'keg-1' })], 'keg-1'],
    ['membuat lagi yang sudah hilang', [], null],
  ])('resi gagal menyebut Pelaksanaan tujuannya: %s', async (_nama, rows, externalId) => {
    const deps = setup([aktivitas({ segmen: [segmen({ action: 'update', externalId: 'keg-1' })] })], { rows });
    const tinjauan = await periksaKirim(deps, ['a1']);
    deps.bridge.failNextWrite('TIMEOUT', 'Waktu habis.');
    await jalankanKirim(deps, tinjauan, { 'a1:2026-4': true });
    expect(deps.api.recordReceipt.mock.calls[0][0]).toMatchObject({ hasil: 'perlu_dicek', externalId });
  });

  it('menahan SKP yang sudah dikirim, Pelaksanaan yang sudah dinilai, dan triwulan tanpa RK', async () => {
    const terkunci = setup([aktivitas()]);
    terkunci.bridge.skpStatus = 'Sudah dikirim';
    const skp = await periksaKirim(terkunci, ['a1']);
    expect(skp.kirim).toEqual([]);
    expect(skp.tertahan[0].alasan).toContain('Sudah dikirim');

    const dinilai = await periksaKirim(
      setup([aktivitas({ segmen: [segmen({ action: 'update', externalId: 'keg-1' })] })], {
        rows: [baris({ id: 'keg-1', sudahDikirim: true })],
      }),
      ['a1'],
    );
    expect(dinilai.tertahan[0].alasan).toContain('sudah dikirim untuk dinilai');

    const tanpaRk = await periksaKirim(
      setup([aktivitas({ segmen: [], triwulanTanpaRk: [{ tahun: 2026, triwulan: 4 }] })]),
      ['a1'],
    );
    expect(tanpaRk.tertahan[0].alasan).toContain('Pilih RK di SKP');
  });
});

it('kiriman belum pasti di triwulan yang sudah ditinggalkan tetap dijelaskan', async () => {
  const tinjauan = await periksaKirim(setup([aktivitas({ adaBelumPasti: true })]), ['a1']);
  expect(tinjauan.tertahan[0].alasan).toContain('pindah triwulan');
  expect(tinjauan.kirim).toHaveLength(1);
});

describe('jalankanKirim', () => {
  it('401 di tengah antrean menghentikan pengiriman tanpa mengulang resi', async () => {
    const ids = ['a1', 'a2', 'a3'];
    const deps = setup(ids.map((aktivitasId) => aktivitas({ aktivitasId })));
    deps.api.recordReceipt.mockResolvedValueOnce({}).mockRejectedValueOnce(new ApiError('Sesi habis', 401));
    const tinjauan = await periksaKirim(deps, ids);
    const result = await jalankanKirim(deps, tinjauan, pilihanAwal(tinjauan));
    expect(result).toMatchObject({ alasanBerhenti: 'sesi_berakhir', dibatalkan: 1 });
    expect(result.hasil.map((item) => item.status)).toEqual(['berhasil', 'perlu_dicek']);
    expect(deps.api.recordReceipt).toHaveBeenCalledTimes(2);
    expect(deps.bridge.pelaksanaan.get(SKP)).toHaveLength(2);
  });

  it.each(['berhasil', 'perlu_dicek', 'gagal'])('resi gagal dicatat setelah Kirim %s', async (status) => {
    const deps = setup([aktivitas(), aktivitas({ aktivitasId: 'a2' })]);
    if (status !== 'berhasil') deps.bridge.failNextWrite(status === 'gagal' ? 'INVALID_REQUEST' : 'TIMEOUT', 'Galat');
    deps.api.recordReceipt.mockRejectedValueOnce(new Error('putus'));
    if (status !== 'gagal') deps.api.recordReceipt.mockRejectedValueOnce(new Error('putus'));
    const tinjauan = await periksaKirim(deps, ['a1', 'a2']);
    const result = await jalankanKirim(deps, tinjauan, pilihanAwal(tinjauan));
    expect(result.alasanBerhenti).toBe(status === 'gagal' ? undefined : 'tidak_tercatat');
    expect(result.dibatalkan).toBe(status === 'gagal' ? 0 : 1);
    expect(result.hasil.map((item) => item.status)).toEqual(status === 'gagal' ? ['gagal', 'berhasil'] : ['perlu_dicek']);
    expect(deps.api.recordReceipt).toHaveBeenCalledTimes(2);
    expect(deps.bridge.pelaksanaan.get(SKP)).toHaveLength(status === 'perlu_dicek' ? 0 : 1);
  });

  it('401 saat mencatat penolakan tetap menghentikan antrean', async () => {
    const deps = setup([aktivitas(), aktivitas({ aktivitasId: 'a2' })]);
    deps.bridge.failNextWrite('INVALID_REQUEST', 'Ditolak');
    deps.api.recordReceipt.mockRejectedValue(new ApiError('Sesi habis', 401));
    const tinjauan = await periksaKirim(deps, ['a1', 'a2']);
    expect(await jalankanKirim(deps, tinjauan, pilihanAwal(tinjauan))).toMatchObject({
      alasanBerhenti: 'sesi_berakhir', dibatalkan: 1, hasil: [{ status: 'gagal', pesan: 'Ditolak' }],
    });
  });

  it('berhenti bila penghapusan berhasil tetapi resi tidak bisa ditutup', async () => {
    const deps = setup([aktivitas({ segmen: [], resi: [
      resi({ tidakTerpakai: true }), resi({ id: 'resi-2', externalId: 'keg-2', tidakTerpakai: true }),
    ] })]);
    deps.api.closeReceipt.mockRejectedValue(new Error('putus'));
    const tinjauan = await periksaKirim(deps, ['a1']);
    const result = await jalankanKirim(deps, tinjauan, { 'hapus:resi-1': true, 'hapus:resi-2': true });
    expect(result).toMatchObject({ alasanBerhenti: 'tidak_tercatat', dibatalkan: 1, hasil: [{ status: 'perlu_dicek' }] });
    expect(result.hasil[0].pesan).toContain('dihapus');
    expect(deps.api.closeReceipt).toHaveBeenCalledTimes(1);
  });

  it('hasil yang belum pasti dicatat perlu dicek; penolakan biasa dicatat gagal; antrean tetap jalan', async () => {
    const deps = setup([
      aktivitas(),
      aktivitas({ aktivitasId: 'a2', nama: 'Kedua' }),
      aktivitas({ aktivitasId: 'a3', nama: 'Ketiga' }),
    ]);
    const jawaban = ['UNKNOWN_OUTCOME', 'INVALID_REQUEST', null] as const;
    let ke = 0;
    deps.bridge.setSavePelaksanaanHandler(async () => {
      const code = jawaban[ke++];
      return code
        ? { ok: false, error: { code, message: `Galat ${code}` } }
        : { ok: true, data: { externalId: 'keg-9', operation: 'create' } };
    });
    const tinjauan = await periksaKirim(deps, ['a1', 'a2', 'a3']);
    const { hasil, dibatalkan } = await jalankanKirim(deps, tinjauan, pilihanAwal(tinjauan));

    expect(hasil.map((item) => item.status)).toEqual(['perlu_dicek', 'gagal', 'berhasil']);
    expect(dibatalkan).toBe(0);
    expect(deps.api.recordReceipt.mock.calls.map(([body]) => body.hasil)).toEqual(['perlu_dicek', 'gagal', 'terkirim']);
  });

  it('kiriman yang perlu dicek memakai Pelaksanaan pilihan pegawai, atau data baru bila memang belum ada', async () => {
    const rencana = [aktivitas({ segmen: [segmen({ action: 'check' })] })];
    const rows = [baris({ id: 'jauh', kegiatan: 'Hal lain' }), baris({ id: 'cocok' })];

    const pilih = setup(rencana, { rows });
    const tinjauan = await periksaKirim(pilih, ['a1']);
    expect(tinjauan.kirim[0].kandidat?.map((row) => row.id)).toEqual(['cocok', 'jauh']);
    expect(pilihanAwal(tinjauan)).toEqual({ 'a1:2026-4': false });
    await jalankanKirim(pilih, tinjauan, { 'a1:2026-4': 'cocok' });
    expect(pilih.bridge.pelaksanaan.get(SKP)).toHaveLength(2);
    expect(pilih.api.recordReceipt.mock.calls[0][0]).toMatchObject({ externalId: 'cocok' });

    const baru = setup(rencana, { rows });
    await jalankanKirim(baru, await periksaKirim(baru, ['a1']), { 'a1:2026-4': KIRIM_BARU });
    expect(baru.bridge.pelaksanaan.get(SKP)).toHaveLength(3);
  });

  it('memperingatkan bahwa pilihan menimpa Pelaksanaan yang ada, atau menggandakan yang serupa', async () => {
    const periksa = async (rows: KipappPelaksanaan[]) =>
      (await periksaKirim(setup([aktivitas({ segmen: [segmen({ action: 'check' })] })], { rows }), ['a1'])).kirim[0];
    const item = await periksa([baris({ id: 'jauh', kegiatan: 'Hal lain' }), baris({ id: 'cocok' })]);
    expect(peringatanPilihan(item, false)).toBeNull();
    expect(peringatanPilihan(item, 'cocok')).toContain('diganti');
    expect(peringatanPilihan(item, 'jauh')).toContain('berbeda');
    expect(peringatanPilihan(item, KIRIM_BARU)).toContain('ganda');
    expect(peringatanPilihan(await periksa([baris({ kegiatan: 'Hal lain' })]), KIRIM_BARU)).toBeNull();
  });

  it('resi dicoba dua kali, lalu melaporkan bahwa datanya sudah ada di KIPAPP', async () => {
    const deps = setup([aktivitas()]);
    deps.api.recordReceipt.mockRejectedValueOnce(new Error('putus'));
    const tinjauan = await periksaKirim(deps, ['a1']);
    expect((await jalankanKirim(deps, tinjauan, pilihanAwal(tinjauan))).hasil[0].status).toBe('berhasil');
    expect(deps.api.recordReceipt).toHaveBeenCalledTimes(2);

    const gagal = setup([aktivitas()]);
    gagal.api.recordReceipt.mockRejectedValue(new Error('putus'));
    const { hasil } = await jalankanKirim(gagal, tinjauan, pilihanAwal(tinjauan));
    expect(hasil[0].status).toBe('perlu_dicek');
    expect(hasil[0].pesan).toContain('Sudah tersimpan di KIPAPP');
  });

  it('pembatalan berhenti sebelum item berikutnya', async () => {
    const deps = setup([aktivitas(), aktivitas({ aktivitasId: 'a2', nama: 'Kedua' })]);
    const tinjauan = await periksaKirim(deps, ['a1', 'a2']);
    let batal = false;
    const { hasil, dibatalkan } = await jalankanKirim(
      { ...deps, shouldCancel: () => batal, onProgress: () => { batal = true; } },
      tinjauan,
      pilihanAwal(tinjauan),
    );
    expect(hasil).toHaveLength(1);
    expect(dibatalkan).toBe(1);
  });

  it('Pelaksanaan lama hanya dihapus bila dicentang, lalu resinya ditutup', async () => {
    const deps = setup([aktivitas({ segmen: [], resi: [resi({ tidakTerpakai: true })] })], { rows: [baris({ id: 'keg-1' })] });
    const tinjauan = await periksaKirim(deps, ['a1']);
    expect(pilihanAwal(tinjauan)).toEqual({ 'hapus:resi-1': false });
    await jalankanKirim(deps, tinjauan, pilihanAwal(tinjauan));
    expect(deps.bridge.pelaksanaan.get(SKP)).toHaveLength(1);

    await jalankanKirim(deps, tinjauan, { 'hapus:resi-1': true });
    expect(deps.bridge.pelaksanaan.get(SKP)).toEqual([]);
    expect(deps.api.closeReceipt).toHaveBeenCalledWith('resi-1');
  });
});

describe('hapusPelaksanaanAktivitas', () => {
  const hapus = (deps: ReturnType<typeof setup>, assertCanProceed = bolehLanjut) =>
    hapusPelaksanaanAktivitas({ ...deps, assertCanProceed }, 'a1');

  it('menghapus di KIPAPP dulu, baru menutup resi', async () => {
    const deps = setup([aktivitas({ segmen: [], resi: [resi()] })], { rows: [baris({ id: 'keg-1' })] });
    await hapus(deps);
    expect(deps.bridge.pelaksanaan.get(SKP)).toEqual([]);
    expect(deps.api.closeReceipt).toHaveBeenCalledWith('resi-1');
  });

  it('gagal menghapus: resi tidak ditutup dan galat dilempar supaya aktivitas tetap ada', async () => {
    const deps = setup([aktivitas({ segmen: [], resi: [resi()] })]);
    deps.bridge.failNextWrite('LOCKED', 'SKP terkunci.');
    await expect(hapus(deps)).rejects.toThrow('SKP terkunci.');
    expect(deps.api.closeReceipt).not.toHaveBeenCalled();
  });

  it('menolak bila akun tidak cocok, sudah dinilai, atau kiriman terakhir belum pasti', async () => {
    const akun = setup([aktivitas({ resi: [resi()] })]);
    await expect(
      hapus(akun, async () => ({ ok: false, status: 'mismatch', message: 'Akun tidak cocok', activeProfile: null }) as never),
    ).rejects.toThrow('Akun tidak cocok');
    expect(akun.api.prepare).not.toHaveBeenCalled();

    await expect(hapus(setup([aktivitas({ segmen: [], resi: [resi({ dikirimDinilai: true })] })]))).rejects.toThrow('dinilai');
    await expect(hapus(setup([aktivitas({ segmen: [], adaBelumPasti: true })]))).rejects.toThrow('belum pasti');
  });
});
