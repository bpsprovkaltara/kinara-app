/**
 * Modul: upload.constants
 * Tanggung jawab: Batas upload file bahan/lampiran (client + API).
 *
 * Nilai ini dipakai bersama oleh FileDropzone (validasi awal) dan
 * POST /api/v1/upload agar pesan error konsisten.
 */

/** Batas ukuran file upload (selaras route upload). */
export const UPLOAD_MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

/** MIME types yang diterima server; harus sinkron dengan pengecekan di route upload. */
export const UPLOAD_ALLOWED_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/png",
  "image/jpeg",
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

/** Atribut `accept` untuk input file HTML. */
export const UPLOAD_ACCEPT =
  ".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.mp4,.webm,.mov";

/** Teks bantuan di UI dropzone. */
export const UPLOAD_HINT =
  "PDF, Word, Excel, PNG, JPEG, MP4 — maks. 10MB";

/**
 * Validasi file sebelum upload ke API.
 * @returns Pesan error bahasa Indonesia, atau `null` jika valid.
 */
export function validateUploadFile(file: File): string | null {
  if (!UPLOAD_ALLOWED_MIME_TYPES.includes(file.type as (typeof UPLOAD_ALLOWED_MIME_TYPES)[number])) {
    return "Format file tidak didukung. Gunakan PDF, Word, Excel, PNG, JPEG, atau MP4.";
  }
  if (file.size > UPLOAD_MAX_SIZE_BYTES) {
    return "Ukuran file maksimal 10MB.";
  }
  return null;
}
