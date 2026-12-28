/**
 * Modul: Komponen: list-table.tsx
 * Tanggung jawab: Tabel daftar yang muat di wadahnya tanpa digeser ke kanan.
 *
 * Di wadah lebar, sel membungkus teks. Di wadah sempit (< 52rem: ponsel, atau kartu
 * setengah layar) tiap baris menjadi blok bertumpuk; aturannya di `globals.css`
 * (`.list-table`). Sel dengan `data-label` memakai setengah lebar dengan labelnya di
 * atas; sel tanpa label (nama, aksi) memakai lebar penuh.
 */

import type { ComponentProps } from "react";
import { cn } from "@/shared/utils/cn";
import { Table } from "@/presentation/components/registry-ui/table";

/** Komponen: ListTable. */
export function ListTable({ className, ...props }: ComponentProps<typeof Table>) {
  return (
    <div className="list-table-container">
      <Table className={cn("list-table", className)} {...props} />
    </div>
  );
}
