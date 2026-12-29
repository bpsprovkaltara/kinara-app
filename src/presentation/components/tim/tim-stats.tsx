/**
 * Komponen: TimStats
 * Tanggung jawab: Ringkasan jumlah tim dalam satu baris di atas daftar.
 * Menerima nilai hitungan dari page — tidak ada state/query di sini.
 */

import { StatStrip } from "@/presentation/components/shared/stat-strip";

interface TimStatsProps {
  /** Jumlah tim yang berstatus aktif. */
  active: number;
  /** Jumlah total anggota dari tim yang dimuat. */
  totalAnggota: number;
  /** Jumlah total RK Ketua dari tim yang dimuat. */
  totalRK: number;
  /** True bila angka hanya mencakup halaman yang tampil. */
  halamanIni: boolean;
}

/** Baris ringkasan di halaman tim. */
export function TimStats({ active, totalAnggota, totalRK, halamanIni }: TimStatsProps) {
  return (
    <StatStrip
      label="Ringkasan tim"
      items={[
        { label: "Tim Aktif", value: active },
        { label: "Total Anggota", value: totalAnggota },
        { label: "RK Ketua", value: totalRK },
      ]}
      note={halamanIni ? "di halaman ini" : undefined}
      className="mb-6"
    />
  );
}
