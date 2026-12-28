/**
 * Modul: Komponen: stat-strip.tsx
 * Tanggung jawab: Ringkasan angka satu baris di atas daftar, tanpa kartu dan ikon.
 */

import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

export interface StatStripItem {
  label: string;
  value: ReactNode;
  /** Keterangan pendek setelah angka, mis. persentase. */
  detail?: string;
}

interface StatStripProps {
  /** Nama ringkasan untuk pembaca layar. */
  label: string;
  items: StatStripItem[];
  /** Cakupan angka bila bukan seluruh daftar, mis. "di halaman ini". */
  note?: string;
  className?: string;
}

/** Komponen: StatStrip. */
export function StatStrip({ label, items, note, className }: StatStripProps) {
  return (
    <section
      aria-label={label}
      className={cn("flex flex-wrap items-baseline gap-x-4 gap-y-1 sm:gap-x-6 text-sm", className)}
    >
      <dl className="contents">
        {items.map((item) => (
          <div key={item.label} className="flex items-baseline gap-1.5">
            <dt className="text-content-secondary">{item.label}</dt>
            <dd className="font-semibold tabular-nums text-content-primary">
              {item.value}
              {item.detail && (
                <span className="ml-1 font-normal text-content-secondary">({item.detail})</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {note && <p className="text-xs text-content-secondary">{note}</p>}
    </section>
  );
}
