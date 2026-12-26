/**
 * Repository Interface: Search
 *
 * Mendefinisikan kontrak akses data untuk pencarian global lintas domain.
 * Implementasi ada di infrastructure layer.
 */

/** Scope otorisasi domain untuk pencarian global (bebas tipe Prisma). */
export interface SearchScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

/** Item pencarian dengan id, name, dan code. */
export interface SearchItemCodeName {
  id: string;
  name: string;
  code: string;
}

/** Item pencarian Pegawai. */
export interface SearchPegawaiItem {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
}

/** Item pencarian Aktivitas. */
export interface SearchAktivitasItem {
  id: string;
  name: string;
  code: string;
  status: string;
  /** Pemilik aktivitas; aktivitas milik sendiri dibuka di Aktivitas Saya. */
  pegawaiId: string | null;
  /** Nama pemilik, untuk membedakan aktivitas anggota tim. */
  pegawaiNama: string | null;
  /** Kode RK Anggota tertaut; aktivitas anggota lain dibuka lewat RK ini. */
  rkAnggotaCode: string | null;
}

/** Item pencarian Tim (hanya id dan name, tanpa code). */
export interface SearchTimItem {
  id: string;
  name: string;
}

/** Item pencarian Bahan: tautan atau berkas yang bisa langsung dibuka. */
export interface SearchBahanItem {
  id: string;
  judul: string;
  url: string | null;
  filePath: string | null;
  tags: string[];
}

/** Hasil pencarian global lintas domain. */
export interface GlobalSearchResult {
  proyek: SearchItemCodeName[];
  kegiatan: SearchItemCodeName[];
  rkAnggota: SearchItemCodeName[];
  rkKetua: SearchItemCodeName[];
  tim: SearchTimItem[];
  pegawai: SearchPegawaiItem[];
  aktivitas: SearchAktivitasItem[];
  bahan: SearchBahanItem[];
}

/** Parameter input pencarian global. */
export interface GlobalSearchParams {
  q: string;
  limit: number;
  scope: SearchScope;
}

/** Kontrak repository untuk operasi pencarian global (read-only). */
export interface ISearchRepository {
  globalSearch(params: GlobalSearchParams): Promise<GlobalSearchResult>;
}
