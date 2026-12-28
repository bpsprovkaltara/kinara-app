/**
 * Komponen: ProyekStats
 * Tanggung jawab: Jumlah proyek per status dalam satu baris di atas daftar.
 * Menerima nilai hitungan dari page — tidak ada state/query di sini.
 */

import { StatStrip } from "@/presentation/components/shared/stat-strip";

interface ProyekStatsProps {
  /** Total seluruh proyek (termasuk semua status). */
  total: number;
  /** Jumlah proyek berstatus BERJALAN. */
  berjalan: number;
  /** Jumlah proyek berstatus DRAFT. */
  draft: number;
  /** Jumlah proyek berstatus SELESAI. */
  selesai: number;
}

/** Baris ringkasan status di halaman proyek. */
export function ProyekStats({ total, berjalan, draft, selesai }: ProyekStatsProps) {
  return (
    <StatStrip
      label="Ringkasan status proyek"
      items={[
        { label: "Total Proyek", value: total },
        { label: "Berjalan", value: berjalan },
        { label: "Draft", value: draft },
        { label: "Selesai", value: selesai },
      ]}
    />
  );
}
