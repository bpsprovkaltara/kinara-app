import type { CSSProperties } from 'react';

/**
 * Urutan muncul untuk kelas `.enter` di `landing.css`: setiap langkah menunda 0,14 detik.
 * Gerak pembuka sengaja CSS, bukan Motion, supaya teks di layar pertama ikut terlihat di HTML awal
 * dan tidak menunggu skrip Motion selesai diunduh.
 */
export function step(index: number): CSSProperties {
  return { '--step': index } as CSSProperties;
}
