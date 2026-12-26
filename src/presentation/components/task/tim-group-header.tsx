"use client";

/**
 * Modul: Komponen: tim-group-header.tsx
 * Tanggung jawab: Header grup per tim pada tampilan tabel aktivitas saat mode "Group by tim" aktif.
 * Menampilkan dot warna tim, nama tim, jumlah aktivitas, dan chevron collapsible.
 *
 * Catatan implementasi: Radix CollapsibleContent menghasilkan <div> yang tidak valid di dalam
 * <tbody>. Oleh karena itu komponen ini mengontrol collapsed state secara mandiri melalui prop
 * open/onOpenChange dan merender children langsung bila open === true.
 * Karena tinggi baris tabel tidak bisa dianimasikan, baris anak hanya memudar masuk
 * (200ms, tanpa geser) setelah pengguna membuka grup; muat awal tidak beranimasi.
 */

import { Children, cloneElement, isValidElement, useState, type ReactElement } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FADE_IN } from "@/presentation/components/shared/motion";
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
  // Animasi baris hanya setelah interaksi pengguna, bukan saat tabel pertama dirender.
  const [toggled, setToggled] = useState(false);
  const toggle = () => {
    setToggled(true);
    onOpenChange(!open);
  };
  const rows = toggled
    ? Children.map(children, (child) =>
        isValidElement<{ className?: string }>(child)
          ? cloneElement(child as ReactElement<{ className?: string }>, {
              className: cn(child.props.className, FADE_IN),
            })
          : child,
      )
    : children;

  return (
    <>
      {/* Baris header grup — full-width colspan, berfungsi sebagai trigger */}
      <tr
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggle();
          }
        }}
        className={cn(
          "cursor-pointer select-none border-b border-border",
          "hover:bg-muted/30 transition-colors duration-fast ease-out focus-visible:outline-none focus-visible:bg-muted/40",
        )}
      >
        <td colSpan={colSpan} className="px-6 py-2">
          <div className="flex items-center gap-2">
            {/* Indikator buka/tutup */}
            <ChevronRight
              className={cn(
                "h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform duration-200 ease-in-out",
                open && "rotate-90",
              )}
              aria-hidden="true"
            />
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
      {open && rows}
    </>
  );
}
