/**
 * Modul: Util: siapkan-berkas-bukti.ts
 * Tanggung jawab: Menyiapkan berkas bukti dukung di peramban sebelum diunggah.
 * Foto JPEG diperkecil dan digambar ulang, sehingga lokasi GPS dan metadata lain
 * tidak ikut ke tautan Drive yang bisa dibuka siapa pun. Berkas lain tidak diubah.
 */

export const FOTO_SISI_MAKS = 1920;
const FOTO_KUALITAS = 0.85;

/** Ukuran foto setelah sisi terpanjangnya dibatasi; foto kecil tidak diperbesar. */
export function ukuranFoto(width: number, height: number): { width: number; height: number } {
  const skala = Math.min(1, FOTO_SISI_MAKS / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * skala)), height: Math.max(1, Math.round(height * skala)) };
}

/** Melempar galat bila JPEG gagal diproses: berkas asli berisi lokasi, jadi tidak boleh dikirim diam-diam. */
export async function siapkanBerkasBukti(file: File): Promise<File> {
  if (file.type !== "image/jpeg") return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    // <img> (bukan createImageBitmap) karena orientasi EXIF diterapkan di semua peramban yang didukung.
    const image = new Image();
    image.src = objectUrl;
    await image.decode();

    const canvas = document.createElement("canvas");
    Object.assign(canvas, ukuranFoto(image.naturalWidth, image.naturalHeight));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas tidak tersedia");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", FOTO_KUALITAS));
    if (!blob) throw new Error("Canvas gagal menghasilkan JPEG");
    return new File([blob], file.name, { type: "image/jpeg" });
  } catch {
    throw new Error("Foto gagal diproses, jadi tidak diunggah. Coba lagi atau pilih foto lain.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
