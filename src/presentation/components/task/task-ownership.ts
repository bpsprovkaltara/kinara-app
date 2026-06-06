/**
 * Modul: Helper: task-ownership.ts
 * Tanggung jawab: Aturan tampilan penanda kepemilikan aktivitas.
 */

interface ShouldShowMineBadgeInput {
  /** Apakah pengguna saat ini adalah ketua tim pada konteks aktivitas. */
  isKetuaTim: boolean;
  /** Apakah aktivitas diampu oleh pegawai yang sedang login. */
  isMine: boolean;
}

/**
 * Badge "Saya" hanya relevan ketika ketua tim melihat campuran tugas pribadi
 * dan tugas anggota lain dalam satu daftar.
 */
export function shouldShowMineBadge({
  isKetuaTim,
  isMine,
}: ShouldShowMineBadgeInput): boolean {
  return isKetuaTim && isMine;
}
