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
 * Palet 10 warna dari token `chart-1..10` registry BPS — setiap entri memakai
 * string literal penuh agar Tailwind JIT dapat mendeteksinya secara statis.
 * Teks chip memakai `content-primary` karena warna chart pada latar tint
 * tidak lolos kontras 4.5:1 untuk teks kecil.
 */
const PALETTE: TeamColorEntry[] = [
  {
    dot: "bg-chart-1",
    spine: "border-chart-1",
    chipBg: "bg-chart-1/10",
    chipText: "text-content-primary",
    chipBorder: "border-chart-1/40",
    ring: "ring-chart-1",
  },
  {
    dot: "bg-chart-2",
    spine: "border-chart-2",
    chipBg: "bg-chart-2/10",
    chipText: "text-content-primary",
    chipBorder: "border-chart-2/40",
    ring: "ring-chart-2",
  },
  {
    dot: "bg-chart-3",
    spine: "border-chart-3",
    chipBg: "bg-chart-3/10",
    chipText: "text-content-primary",
    chipBorder: "border-chart-3/40",
    ring: "ring-chart-3",
  },
  {
    dot: "bg-chart-4",
    spine: "border-chart-4",
    chipBg: "bg-chart-4/10",
    chipText: "text-content-primary",
    chipBorder: "border-chart-4/40",
    ring: "ring-chart-4",
  },
  {
    dot: "bg-chart-5",
    spine: "border-chart-5",
    chipBg: "bg-chart-5/10",
    chipText: "text-content-primary",
    chipBorder: "border-chart-5/40",
    ring: "ring-chart-5",
  },
  {
    dot: "bg-chart-6",
    spine: "border-chart-6",
    chipBg: "bg-chart-6/10",
    chipText: "text-content-primary",
    chipBorder: "border-chart-6/40",
    ring: "ring-chart-6",
  },
  {
    dot: "bg-chart-7",
    spine: "border-chart-7",
    chipBg: "bg-chart-7/10",
    chipText: "text-content-primary",
    chipBorder: "border-chart-7/40",
    ring: "ring-chart-7",
  },
  {
    dot: "bg-chart-8",
    spine: "border-chart-8",
    chipBg: "bg-chart-8/10",
    chipText: "text-content-primary",
    chipBorder: "border-chart-8/40",
    ring: "ring-chart-8",
  },
  {
    dot: "bg-chart-9",
    spine: "border-chart-9",
    chipBg: "bg-chart-9/10",
    chipText: "text-content-primary",
    chipBorder: "border-chart-9/40",
    ring: "ring-chart-9",
  },
  {
    dot: "bg-chart-10",
    spine: "border-chart-10",
    chipBg: "bg-chart-10/10",
    chipText: "text-content-primary",
    chipBorder: "border-chart-10/40",
    ring: "ring-chart-10",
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
