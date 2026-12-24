/**
 * Modul: Komponen: kinara-mark.tsx
 * Tanggung jawab: Simbol logo Kinara — tiga jenjang rencana kinerja
 * (organisasi, tim, pegawai) yang tumbuh dari satu garis dasar.
 */

import { cn } from "@/shared/utils/cn";

/**
 * Komponen: KinaraMark.
 *
 * SVG ditulis inline, bukan berkas di `public/`, karena proxy autentikasi
 * mengalihkan permintaan aset publik dari pengunjung yang belum login.
 * Dua jenjang pertama mengikuti `currentColor` agar cocok di latar gelap dan terang.
 */
export function KinaraMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" aria-hidden="true" className={cn("shrink-0", className)}>
      <g transform="translate(0 2.1)">
        <path fill="currentColor" d="M16 11.68H36V112H16Z" />
        <path fill="currentColor" d="M44 112A108 108 0 0 1 112 11.68L112.00 33.62A88 88 0 0 0 64 112Z" />
        <path className="fill-brand-accent" d="M72 112A80 80 0 0 1 112 42.72L112.00 67.28A60 60 0 0 0 92 112Z" />
      </g>
    </svg>
  );
}
