/**
 * Modul: Util: kegiatan-list-state.ts
 * Tanggung jawab: Membaca dan menulis posisi daftar /kegiatan (kata cari, filter proyek,
 *   halaman) di URL, supaya pengguna kembali ke tempat yang sama setelah mengelola Bahan.
 */

export interface KegiatanListState {
  search: string;
  /** "" = semua proyek. */
  proyekId: string;
  page: number;
}

/** Nilai `dari` di halaman Bahan bila dibuka dari detail proyek. */
export const FROM_PROYEK = "proyek";

type ReadableParams = { get(name: string): string | null } | null;

/** Baca posisi daftar; halaman yang tidak sah dianggap halaman 1. */
export function readKegiatanListState(params: ReadableParams): KegiatanListState {
  const page = Number(params?.get("halaman"));
  return {
    search: params?.get("q") ?? "",
    proyekId: params?.get("proyek") ?? "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** Kueri untuk posisi daftar, termasuk `?`; "" bila semuanya masih bawaan. */
export function kegiatanListQuery({ search, proyekId, page }: KegiatanListState): string {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (proyekId) params.set("proyek", proyekId);
  if (page > 1) params.set("halaman", String(page));
  const query = params.toString();
  return query ? `?${query}` : "";
}
