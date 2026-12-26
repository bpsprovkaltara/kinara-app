/**
 * Modul: Kelas gerak khas Kinara (motion standard BPS Kaltara, tier T6/T7).
 * Tanggung jawab: satu sumber kelas tw-animate-css untuk konten yang masuk
 * (skeleton/spinner → isi, item daftar baru, status yang berganti), memakai nilai
 * token DS: base 200ms, ease-out DS (Tailwind `ease-out` dipetakan ulang di bps-tokens.css).
 * Hanya animasi masuk; keluar instan. Aturan reduced-motion global di bps-tokens.css berlaku.
 */

/** Isi yang baru dimuat: pudar saja, tanpa geser (aman untuk tabel dan grid). */
export const FADE_IN = "animate-in fade-in-0 duration-200 ease-out";

/** Item yang ditambahkan ke daftar atau panel yang terbuka ke bawah: pudar + turun 4px. */
export const FADE_IN_DOWN = "animate-in fade-in-0 slide-in-from-top-1 duration-200 ease-out";

/** Banner atau kartu yang muncul dari bawah: pudar + naik 8px. */
export const FADE_IN_UP = "animate-in fade-in-0 slide-in-from-bottom-2 duration-200 ease-out";

/** Badge/hitungan yang baru muncul atau berubah: pudar + membesar dari 50%. */
export const POP_IN = "animate-in fade-in-0 zoom-in-50 duration-200 ease-out";

const STAGGER_STEP_MS = 40;
const STAGGER_MAX_ITEMS = 6;

/**
 * Jeda bertahap untuk daftar: 40ms per item, maksimal 6 item (item ke-7 dst. tanpa
 * jeda tambahan). Pakai bersama kelas `fill-mode-backwards` agar item belum tampil
 * sebelum gilirannya.
 */
export function staggerStyle(index: number): { animationDelay: string } {
  const step = Math.min(Math.max(index, 0), STAGGER_MAX_ITEMS - 1);
  return { animationDelay: `${step * STAGGER_STEP_MS}ms` };
}
