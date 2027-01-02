/**
 * Modul: Alur Kirim dan hapus Pelaksanaan (spec #223), tanpa React.
 * Tanggung jawab: Memeriksa daftar Pelaksanaan KIPAPP sebelum kirim, menyusun peringatan, lalu
 * menyimpan atau menghapus satu per satu dan mencatat resinya. Dipakai kirim satuan dan massal.
 */

import type {
  KipappRencanaKirim,
  KipappRencanaSegmen,
  KipappResi,
} from '@/application/services/kipapp/kipapp-kirim-service';
import { labelTriwulan, triwulanKey, type KipappDeliverySummary } from '@/core/services/kipapp-kirim';
import type { KipappIdentityGuardCheckResult } from '@/presentation/hooks/use-kipapp-identity-guard';
import type { KipappBridge } from '@/shared/kipapp-bridge/bridge';
import {
  normalizeNama,
  type KipappBridgeErrorCode,
  type KipappPelaksanaan,
  type ListPelaksanaanResponseData,
} from '@/shared/kipapp-bridge/protocol';
import { ApiError } from '@/shared/lib/api-client';
import type { KipappKirimReceiptInput } from '@/shared/validations/kipapp-kirim.validation';

export interface KirimApi {
  prepare(aktivitasIds: string[]): Promise<KipappRencanaKirim>;
  recordReceipt(body: KipappKirimReceiptInput): Promise<unknown>;
  closeReceipt(receiptId: string): Promise<unknown>;
}

export interface KirimDeps {
  bridge: Pick<KipappBridge, 'listPelaksanaan' | 'savePelaksanaan' | 'deletePelaksanaan'>;
  api: KirimApi;
}

interface ItemDasar {
  key: string;
  aktivitasId: string;
  nama: string;
}

export interface ItemKirim extends ItemDasar {
  segmen: KipappRencanaSegmen;
  peringatan: string[];
  /** Pelaksanaan yang pernah dikirim sudah hilang; hanya dikirim lagi bila pegawai memilihnya. */
  hilang: boolean;
  /** Hasil kiriman sebelumnya belum pasti: pegawai memilih Pelaksanaan yang benar, atau kirim baru. */
  kandidat: KipappPelaksanaan[] | null;
}

export interface ItemHapus extends ItemDasar {
  resi: KipappResi;
}

export interface ItemTertahan extends ItemDasar {
  alasan: string;
}

export interface TinjauanKirim {
  kirim: ItemKirim[];
  hapus: ItemHapus[];
  tertahan: ItemTertahan[];
}

/** Nilai pilihan untuk `kandidat` bila tidak ada Pelaksanaan yang cocok di KIPAPP. */
export const KIRIM_BARU = 'baru';

/** Keputusan pegawai per item: `false` berarti tidak ikut, teks berarti ID Pelaksanaan yang dipilih. */
export type PilihanKirim = Record<string, boolean | string>;

export interface HasilKirim extends ItemDasar {
  /** `perlu_dicek`: KIPAPP mungkin atau pasti sudah menyimpan, tetapi Kinara tidak punya resinya. */
  status: 'berhasil' | 'gagal' | 'perlu_dicek';
  pesan: string;
}

export interface ProgresKirim {
  selesai: number;
  total: number;
  nama: string | null;
}

/** KIPAPP mungkin sudah menyimpan walaupun jawabannya tidak sampai ke Kinara. */
const HASIL_BELUM_PASTI = new Set<KipappBridgeErrorCode>(['UNKNOWN_OUTCOME', 'TIMEOUT', 'EXTENSION_UNAVAILABLE']);

const PERINGATAN_GANDA = 'Pelaksanaan serupa sudah ada di KIPAPP. Bila tetap dikirim, isinya menjadi ganda.';

const pesanGalat = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/** Aktivitas pada daftar aktif yang punya sesuatu untuk dikirim. */
export function selectSiapDikirim<Task extends { id: string; kipappDelivery?: KipappDeliverySummary | null }>(
  tasks: readonly Task[],
): string[] {
  return tasks
    .filter(({ kipappDelivery: delivery }) => delivery?.eligible && delivery.status !== 'terkirim')
    .map((task) => task.id);
}

function isSerupa(row: KipappPelaksanaan, segmen: KipappRencanaSegmen): boolean {
  return (
    row.rkId === segmen.kipappRkId &&
    row.tanggal <= segmen.segmentEnd &&
    segmen.segmentStart <= row.tanggalSelesai &&
    normalizeNama(row.kegiatan) === normalizeNama(segmen.kegiatan)
  );
}

/** Baca rencana dan daftar KIPAPP, lalu susun satu tinjauan untuk semua aktivitas. Tidak menulis. */
export async function periksaKirim({ bridge, api }: KirimDeps, aktivitasIds: string[]): Promise<TinjauanKirim> {
  const rencana = await api.prepare(aktivitasIds);
  const dariKinara = new Set(rencana.externalIdKinara);
  const daftarSkp = new Map<string, ReturnType<KipappBridge['listPelaksanaan']>>();
  const bacaSkp = (tahun: number, skpId: string) => {
    const existing = daftarSkp.get(skpId);
    if (existing) return existing;
    const request = bridge.listPelaksanaan({ tahun, skpId });
    daftarSkp.set(skpId, request);
    return request;
  };

  const tinjauan: TinjauanKirim = { kirim: [], hapus: [], tertahan: [] };
  for (const aktivitas of rencana.aktivitas) {
    const { aktivitasId } = aktivitas;
    const nama = aktivitas.nama || 'Aktivitas';
    const dasar = { key: aktivitasId, aktivitasId, nama };

    for (const resi of aktivitas.resi) {
      if (resi.tidakTerpakai && !resi.dikirimDinilai) {
        tinjauan.hapus.push({ key: `hapus:${resi.id}`, aktivitasId, nama, resi });
      }
    }
    if (aktivitas.alasan) {
      tinjauan.tertahan.push({ ...dasar, alasan: aktivitas.alasan });
      continue;
    }
    for (const triwulan of aktivitas.triwulanTanpaRk) {
      tinjauan.tertahan.push({
        key: `${aktivitasId}:${triwulanKey(triwulan)}`, aktivitasId, nama,
        alasan: `Pilih RK di SKP ${labelTriwulan(triwulan)} dulu.`,
      });
    }

    if (
      aktivitas.adaBelumPasti &&
      aktivitas.triwulanTanpaRk.length === 0 &&
      !aktivitas.segmen.some((segmen) => segmen.action === 'check')
    ) {
      tinjauan.tertahan.push({
        key: `${aktivitasId}:belum-pasti`, aktivitasId, nama,
        alasan: 'Kiriman lama belum pasti tersimpan, dan tanggal aktivitas sudah pindah triwulan. Periksa di KIPAPP, atau kembalikan tanggalnya untuk menyelesaikannya di sini.',
      });
    }

    for (const segmen of aktivitas.segmen) {
      if (segmen.action === 'skip') continue;
      const item = { key: `${aktivitasId}:${triwulanKey(segmen)}`, aktivitasId, nama };
      const daftar = await bacaSkp(segmen.tahun, segmen.kipappSkpId);
      const alasan = alasanTertahan(segmen, daftar.ok ? daftar.data : daftar.error.message);
      if (alasan !== null || !daftar.ok) {
        tinjauan.tertahan.push({ ...item, alasan: alasan ?? 'Daftar Pelaksanaan gagal dibaca.' });
        continue;
      }

      const rows = daftar.data.pelaksanaan;
      const bukanDariKinara = rows.filter((row) => !dariKinara.has(row.id));
      const hilang = segmen.action === 'update' && !rows.some((row) => row.id === segmen.externalId);
      const peringatan: string[] = [];
      if (hilang) {
        peringatan.push('Pelaksanaan yang pernah dikirim sudah tidak ada di KIPAPP. Centang untuk mengirimnya lagi sebagai data baru.');
      }
      if (segmen.action !== 'check' && (hilang || !segmen.externalId) && bukanDariKinara.some((row) => isSerupa(row, segmen))) {
        peringatan.push(PERINGATAN_GANDA);
      }
      if (aktivitas.hasUncheckedEvidence) peringatan.push('Bukti dukung belum diperiksa ketua.');
      if (aktivitas.hasLocalOnlyEvidence) {
        peringatan.push('Bukti dukung berupa berkas di Kinara. Penilai perlu akses Kinara untuk membukanya.');
      }
      tinjauan.kirim.push({
        ...item,
        segmen,
        peringatan,
        hilang,
        kandidat:
          segmen.action === 'check'
            ? bukanDariKinara
                .filter((row) => !row.sudahDikirim)
                .sort((a, b) => Number(isSerupa(b, segmen)) - Number(isSerupa(a, segmen)))
            : null,
      });
    }
  }
  return tinjauan;
}

/** Akibat pilihan pegawai pada kiriman yang perlu dicek. Daftarnya juga memuat Pelaksanaan yang diketik sendiri. */
export function peringatanPilihan({ kandidat, segmen }: ItemKirim, pilihan: boolean | string): string | null {
  if (pilihan === KIRIM_BARU) {
    return kandidat?.some((row) => isSerupa(row, segmen)) ? PERINGATAN_GANDA : null;
  }
  const row = kandidat?.find((item) => item.id === pilihan);
  if (!row) return null;
  return isSerupa(row, segmen)
    ? 'Isi Pelaksanaan ini di KIPAPP akan diganti dengan isi dari Kinara.'
    : 'Pelaksanaan ini berbeda dari aktivitas ini. Bila dikirim, isinya di KIPAPP akan diganti dan tidak bisa dikembalikan.';
}

function alasanTertahan(segmen: KipappRencanaSegmen, daftar: ListPelaksanaanResponseData | string): string | null {
  if (typeof daftar === 'string') return daftar;
  if (!daftar.bisaDiubah) {
    return `SKP ${labelTriwulan(segmen)} berstatus "${daftar.status}" di KIPAPP, jadi tidak bisa diubah dari Kinara.`;
  }
  return daftar.pelaksanaan.some((row) => row.id === segmen.externalId && row.sudahDikirim)
    ? 'Pelaksanaan ini sudah dikirim untuk dinilai, jadi tidak bisa diubah dari Kinara.'
    : null;
}

/** Pilihan awal: semua ikut, kecuali yang butuh keputusan pegawai atau menghapus data. */
export function pilihanAwal({ kirim, hapus }: TinjauanKirim): PilihanKirim {
  return Object.fromEntries([
    ...kirim.map((item) => [item.key, !item.hilang && !item.kandidat]),
    ...hapus.map((item) => [item.key, false]),
  ]);
}

/** Tanpa peringatan dan tanpa keputusan, kiriman berjalan langsung. */
export function perluDitinjau({ kirim, hapus, tertahan }: TinjauanKirim): boolean {
  return (
    kirim.length === 0 ||
    hapus.length > 0 ||
    tertahan.length > 0 ||
    kirim.some((item) => item.peringatan.length > 0 || item.kandidat)
  );
}

type AlasanBerhenti = 'sesi_berakhir' | 'tidak_tercatat';
type HasilItem = Pick<HasilKirim, 'status' | 'pesan'> & { alasanBerhenti?: AlasanBerhenti };

const sesiBerakhir = (error: unknown) => error instanceof ApiError && error.status === 401;

async function kirimSatu({ bridge, api }: KirimDeps, item: ItemKirim, pilihan: boolean | string): Promise<HasilItem> {
  const { segmen, aktivitasId } = item;
  const externalId = item.kandidat
    ? pilihan === KIRIM_BARU ? null : String(pilihan)
    : item.hilang ? null : segmen.externalId;

  const saved = await bridge.savePelaksanaan({
    tahun: segmen.tahun,
    skpId: segmen.kipappSkpId,
    rkId: segmen.kipappRkId,
    kegiatan: segmen.kegiatan,
    tanggal: segmen.segmentStart,
    tanggalSelesai: segmen.segmentEnd,
    progres: segmen.progres,
    capaian: segmen.capaian,
    dataDukung: segmen.dataDukung,
    masukCapaianSkp: segmen.masukCapaianSkp,
    externalId,
  });
  const resi = {
    aktivitasId,
    rkSkpId: segmen.rkSkpId,
    segmentStart: segmen.segmentStart,
    segmentEnd: segmen.segmentEnd,
    payloadHash: segmen.payloadHash,
  };

  const hasil = saved.ok ? 'terkirim' : HASIL_BELUM_PASTI.has(saved.error.code) ? 'perlu_dicek' : 'gagal';
  const pesan = saved.ok ? `Tersimpan di KIPAPP, ${labelTriwulan(segmen)}.` : saved.error.message;
  const catat = () => api.recordReceipt({
    ...resi,
    hasil,
    externalId: saved.ok ? saved.data.externalId : externalId,
    pesan: saved.ok ? undefined : pesan,
  });

  try {
    // Ulangi hanya pencatatan resi jika KIPAPP mungkin sudah menyimpan.
    await catat().catch((error) => {
      if (sesiBerakhir(error) || hasil === 'gagal') throw error;
      return catat();
    });
    return { status: hasil === 'terkirim' ? 'berhasil' : hasil, pesan };
  } catch (error) {
    if (hasil === 'gagal') {
      return { status: 'gagal', pesan, alasanBerhenti: sesiBerakhir(error) ? 'sesi_berakhir' : undefined };
    }
    const keterangan = saved.ok ? 'Sudah tersimpan di KIPAPP.' : pesan;
    return {
      status: 'perlu_dicek',
      pesan: sesiBerakhir(error)
        ? `${keterangan} Kinara belum mencatatnya karena sesi berakhir.`
        : `${keterangan} Kinara gagal mencatat resi: ${pesanGalat(error, 'galat tidak dikenal')}`,
      alasanBerhenti: sesiBerakhir(error) ? 'sesi_berakhir' : 'tidak_tercatat',
    };
  }
}

async function hapusSatu({ bridge, api }: KirimDeps, resi: KipappResi): Promise<HasilItem> {
  const deleted = await bridge.deletePelaksanaan({
    tahun: resi.tahun,
    skpId: resi.kipappSkpId,
    externalId: resi.externalId,
  });
  if (!deleted.ok) return { status: 'gagal', pesan: deleted.error.message };
  const pesan = `Pelaksanaan lama pada ${labelTriwulan(resi)} sudah dihapus dari KIPAPP.`;
  try {
    await api.closeReceipt(resi.id);
    return { status: 'berhasil', pesan };
  } catch (error) {
    return {
      status: 'perlu_dicek',
      pesan: `${pesan} Resinya belum ditutup di Kinara. ${pesanGalat(error, '')}`,
      alasanBerhenti: sesiBerakhir(error) ? 'sesi_berakhir' : 'tidak_tercatat',
    };
  }
}

/**
 * Jalankan item yang dipilih satu per satu. Kegagalan satu item tidak menghentikan yang lain, kecuali
 * sesi Kinara berakhir atau hasil dari KIPAPP gagal dicatat: meneruskannya bisa menggandakan kiriman.
 */
export async function jalankanKirim(
  deps: KirimDeps & { shouldCancel?: () => boolean; onProgress?: (progres: ProgresKirim) => void },
  { kirim, hapus }: TinjauanKirim,
  pilihan: PilihanKirim,
): Promise<{ hasil: HasilKirim[]; dibatalkan: number; alasanBerhenti?: AlasanBerhenti }> {
  const antrean = [...kirim, ...hapus].filter((item) => pilihan[item.key]);
  const hasil: HasilKirim[] = [];
  for (const item of antrean) {
    if (deps.shouldCancel?.()) break;
    deps.onProgress?.({ selesai: hasil.length, total: antrean.length, nama: item.nama });
    const { key, aktivitasId, nama } = item;
    const { alasanBerhenti, ...result } = 'segmen' in item
      ? await kirimSatu(deps, item, pilihan[key])
      : await hapusSatu(deps, item.resi);
    hasil.push({ key, aktivitasId, nama, ...result });
    if (alasanBerhenti) return { hasil, dibatalkan: antrean.length - hasil.length, alasanBerhenti };
  }
  return { hasil, dibatalkan: antrean.length - hasil.length };
}

/** Hapus semua Pelaksanaan milik satu aktivitas. Melempar galat bila ada yang gagal, supaya aktivitasnya tetap ada. */
export async function hapusPelaksanaanAktivitas(
  deps: KirimDeps & { assertCanProceed: () => Promise<KipappIdentityGuardCheckResult> },
  aktivitasId: string,
): Promise<void> {
  const guard = await deps.assertCanProceed();
  if (!guard.ok) throw new Error(guard.message);
  const { aktivitas } = await deps.api.prepare([aktivitasId]);
  const rencana = aktivitas[0];
  if (rencana?.adaBelumPasti) {
    throw new Error('Kiriman terakhir aktivitas ini belum pasti. Tekan Periksa dulu, lalu hapus.');
  }
  for (const resi of rencana?.resi ?? []) {
    if (resi.dikirimDinilai) {
      throw new Error(`Pelaksanaan ${labelTriwulan(resi)} sudah dikirim untuk dinilai, jadi tidak bisa dihapus dari Kinara.`);
    }
    const result = await hapusSatu(deps, resi);
    if (result.status !== 'berhasil') throw new Error(result.pesan);
  }
}
