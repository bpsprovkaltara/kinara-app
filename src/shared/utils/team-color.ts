/**
 * Modul: Utilitas: team-color.ts
 * Tanggung jawab: Menghasilkan palet warna deterministik per tim berdasarkan nama/id tim.
 * Warna dikodekan sebagai string literal penuh agar Tailwind JIT dapat mendeteksinya saat build.
 */

/** Satu entri palet warna tim. Semua nilai adalah string literal kelas Tailwind lengkap. */
export interface TeamColorEntry {
  /** Titik warna (dot) penanda tim */
  dot: string;
  /** Border kiri berwarna sebagai "spine" pada baris/kartu */
  spine: string;
  /** Warna latar chip tim */
  chipBg: string;
  /** Warna teks chip tim */
  chipText: string;
  /** Warna border chip tim */
  chipBorder: string;
  /** Ring berwarna untuk avatar pelaksana tugas sendiri */
  ring: string;
}

/**
 * Palet 10 keluarga warna — setiap entri menggunakan string literal penuh
 * sehingga Tailwind JIT dapat mendeteksinya secara statis.
 */
const PALETTE: TeamColorEntry[] = [
  {
    dot: "bg-blue-500",
    spine: "border-blue-400",
    chipBg: "bg-blue-50",
    chipText: "text-blue-700",
    chipBorder: "border-blue-200",
    ring: "ring-blue-400",
  },
  {
    dot: "bg-emerald-500",
    spine: "border-emerald-400",
    chipBg: "bg-emerald-50",
    chipText: "text-emerald-700",
    chipBorder: "border-emerald-200",
    ring: "ring-emerald-400",
  },
  {
    dot: "bg-amber-500",
    spine: "border-amber-400",
    chipBg: "bg-amber-50",
    chipText: "text-amber-700",
    chipBorder: "border-amber-200",
    ring: "ring-amber-400",
  },
  {
    dot: "bg-purple-500",
    spine: "border-purple-400",
    chipBg: "bg-purple-50",
    chipText: "text-purple-700",
    chipBorder: "border-purple-200",
    ring: "ring-purple-400",
  },
  {
    dot: "bg-rose-500",
    spine: "border-rose-400",
    chipBg: "bg-rose-50",
    chipText: "text-rose-700",
    chipBorder: "border-rose-200",
    ring: "ring-rose-400",
  },
  {
    dot: "bg-cyan-500",
    spine: "border-cyan-400",
    chipBg: "bg-cyan-50",
    chipText: "text-cyan-700",
    chipBorder: "border-cyan-200",
    ring: "ring-cyan-400",
  },
  {
    dot: "bg-orange-500",
    spine: "border-orange-400",
    chipBg: "bg-orange-50",
    chipText: "text-orange-700",
    chipBorder: "border-orange-200",
    ring: "ring-orange-400",
  },
  {
    dot: "bg-indigo-500",
    spine: "border-indigo-400",
    chipBg: "bg-indigo-50",
    chipText: "text-indigo-700",
    chipBorder: "border-indigo-200",
    ring: "ring-indigo-400",
  },
  {
    dot: "bg-teal-500",
    spine: "border-teal-400",
    chipBg: "bg-teal-50",
    chipText: "text-teal-700",
    chipBorder: "border-teal-200",
    ring: "ring-teal-400",
  },
  {
    dot: "bg-pink-500",
    spine: "border-pink-400",
    chipBg: "bg-pink-50",
    chipText: "text-pink-700",
    chipBorder: "border-pink-200",
    ring: "ring-pink-400",
  },
];

/**
 * Algoritma hash DJB2 — sama dengan implementasi di avatar-initials.tsx
 * agar urutan warna konsisten di seluruh aplikasi.
 */
function djb2Hash(str: string): number {
  const safe = str?.trim() || "?";
  let hash = 0;
  for (let i = 0; i < safe.length; i++) {
    hash = safe.charCodeAt(i) + ((hash << 5) - hash);
  }
  return hash;
}

/**
 * Mengembalikan entri palet warna deterministik berdasarkan kunci tim (id atau nama).
 * Kunci yang sama selalu menghasilkan warna yang sama; tidak bergantung pada urutan render.
 *
 * @param key - id atau nama tim sebagai kunci hash
 */
export function getTeamColor(key: string): TeamColorEntry {
  return PALETTE[Math.abs(djb2Hash(key)) % PALETTE.length];
}
