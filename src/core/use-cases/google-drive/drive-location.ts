/**
 * Modul: Lokasi bukti dukung di Google Drive.
 * Tanggung jawab: Folder `Tahun / Bulan / Proyek / Kegiatan` dan awalan nama berkas.
 *   Bulan memakai aturan yang sama dengan laporan bulanan (LaporanBulananBuilder):
 *   `dueDate` aktivitas, atau `createdAt` bila tanpa tenggat, agar bukti berada di folder
 *   bulan yang sama dengan laporan yang menghitungnya. Tanggal dibaca dalam UTC
 *   (kolom `due_date` bertipe DATE).
 */

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
] as const;

export const TANPA_PROYEK = 'Tanpa proyek';
export const TANPA_KEGIATAN = 'Tanpa kegiatan';

export interface DriveLocationInput {
  dueDate: Date | null;
  createdAt: Date;
  proyekName: string | null;
  kegiatanName: string | null;
  aktivitasName: string;
}

export interface DriveLocation {
  folderPath: string[];
  /** `YYYY-MM - <nama aktivitas>`; judul bukti ditambahkan oleh use case. */
  fileNamePrefix: string;
}

export function buildDriveLocation(input: DriveLocationInput): DriveLocation {
  const date = input.dueDate ?? input.createdAt;
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const mm = String(month).padStart(2, '0');
  return {
    // Awalan angka bulan membuat folder terurut Januari..Desember di Drive.
    folderPath: [
      String(year),
      `${mm} - ${NAMA_BULAN[month - 1]}`,
      input.proyekName?.trim() || TANPA_PROYEK,
      input.kegiatanName?.trim() || TANPA_KEGIATAN,
    ],
    fileNamePrefix: `${year}-${mm} - ${input.aktivitasName.trim()}`,
  };
}
