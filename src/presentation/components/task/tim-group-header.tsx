"use client";

/**
 * Modul: Komponen: tim-group-header.tsx
 * Tanggung jawab: Header grup per tim pada tampilan tabel aktivitas saat mode "Group by tim" aktif.
 * Menampilkan dot warna tim, nama tim, jumlah aktivitas, dan chevron collapsible.
 *
 * Catatan implementasi: Radix CollapsibleContent menghasilkan <div> yang tidak valid di dalam
 * <tbody>. Oleh karena itu komponen ini mengontrol collapsed state secara mandiri melalui prop
 * open/onOpenChange dan merender children langsung bila open === true.
 */

import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { getTeamColor } from "@/shared/utils/team-color";

interface TimGroupHeaderProps {
  /** Nama tim */
  timName: string;
  /** Kunci hash warna (biasanya id tim) */
  colorKey: string;
  /** Jumlah aktivitas dalam grup */
  count: number;
  /** State terbuka/tertutup; dikontrol dari luar agar mudah di-reset */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Baris tabel aktivitas dalam grup (TableRow elements) */
  children: React.ReactNode;
  /** Jumlah kolom tabel — untuk full-width colspan pada baris header */
  colSpan: number;
}

/**
 * Header baris collapse untuk grup tim dalam tabel.
 * Merender satu baris header + rows anak secara kondisional tanpa wrapper DOM tambahan,
 * agar tetap valid sebagai child dari <tbody>.
 */
export function TimGroupHeader({
  timName,
  colorKey,
  count,
  open,
  onOpenChange,
  children,
  colSpan,
}: TimGroupHeaderProps) {
  const color = getTeamColor(colorKey);

  return (
    <>
      {/* Baris header grup — full-width colspan, berfungsi sebagai trigger */}
      <tr
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpenChange(!open);
          }
        }}
        className={cn(
          "cursor-pointer select-none border-b border-border",
          "hover:bg-muted/30 transition-colors focus-visible:outline-none focus-visible:bg-muted/40",
        )}
      >
        <td colSpan={colSpan} className="px-6 py-2">
          <div className="flex items-center gap-2">
            {/* Indikator buka/tutup */}
            {open ? (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            )}
            {/* Dot warna tim */}
            <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", color.dot)} />
            {/* Nama tim */}
            <span className="text-xs font-semibold text-content-secondary uppercase tracking-wider">
              {timName}
            </span>
            {/* Jumlah aktivitas */}
            <span className="text-xs text-muted-foreground">({count})</span>
          </div>
        </td>
      </tr>

      {/* Baris aktivitas ditampilkan hanya bila grup terbuka */}
      {open && children}
    </>
  );
}
