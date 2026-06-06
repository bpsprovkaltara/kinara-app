/**
 * Modul: Komponen: tim-tag.tsx
 * Tanggung jawab: Chip kecil yang menampilkan identitas tim dengan warna deterministik.
 * Warna dihasilkan oleh getTeamColor berdasarkan colorKey (id atau nama tim).
 */

import { cn } from "@/shared/utils/cn";
import { getTeamColor } from "@/shared/utils/team-color";

interface TimTagProps {
  /** Nama tim yang ditampilkan */
  name: string;
  /** Kunci hash untuk warna — biasanya id tim; fallback ke name bila id tidak tersedia */
  colorKey: string;
  size?: "sm" | "md";
  className?: string;
}

/** Chip warna tim: titik berwarna + nama tim, berat visual setara StatusBadge. */
export function TimTag({ name, colorKey, size = "sm", className }: TimTagProps) {
  const color = getTeamColor(colorKey);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-medium",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs",
        color.chipBg,
        color.chipText,
        color.chipBorder,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", color.dot)} />
      {name}
    </span>
  );
}
