"use client";

/**
 * Modul: Komponen: proyek-kegiatan-tab.tsx
 * Tanggung jawab: Konten tab "Kegiatan" di halaman detail proyek.
 * Menampilkan tabel kegiatan dengan expand row (KegiatanExpandedRow)
 * untuk melihat RK Anggota dan aktivitas per kegiatan.
 */

import React from "react";
import { FileText, ClipboardList, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ClampedText } from "@/presentation/components/shared/clamped-text";
import { ListTable } from "@/presentation/components/shared/list-table";
import { KegiatanBahanLink } from "@/presentation/components/kegiatan/kegiatan-bahan-link";
import { FROM_PROYEK } from "@/presentation/components/kegiatan/kegiatan-list-state";
import { KegiatanExpandedRow } from "@/presentation/components/proyek/kegiatan-expanded-row";

/** Props untuk ProyekKegiatanTab */
interface ProyekKegiatanTabProps {
  kegiatanList: any[];
  rkAnggotaList: any[];
  expandedKegiatanId: string | null;
  onToggleExpand: (kegiatanId: string) => void;
  readOnly?: boolean;
  onCreateKegiatan: () => void;
  onEditKegiatan: (keg: any) => void;
  onDeleteKegiatan: (keg: any) => void;
}

/**
 * Konten tab Kegiatan.
 * Mendukung tampilan kosong dan tabel kegiatan dengan baris ekspansi
 * yang menampilkan RK Anggota dan daftar aktivitas.
 */
export function ProyekKegiatanTab({
  kegiatanList,
  rkAnggotaList,
  expandedKegiatanId,
  onToggleExpand,
  readOnly = false,
  onCreateKegiatan,
  onEditKegiatan,
  onDeleteKegiatan,
}: ProyekKegiatanTabProps) {
  return (
    <>
      {!readOnly && (
        <div className="flex justify-end">
          <Button onClick={onCreateKegiatan} size="sm">
            <FileText className="h-4 w-4 mr-2" />
            Tambah Kegiatan
          </Button>
        </div>
      )}
      {kegiatanList.length === 0 ? (
        <SectionCard noPadding>
          <EmptyState icon={ClipboardList} title="Belum ada kegiatan" description={readOnly ? undefined : "Tambahkan kegiatan untuk proyek ini."} />
        </SectionCard>
      ) : (
        <SectionCard noPadding>
          <ListTable>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-3 w-8" />
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-3">Kegiatan</TableHead>
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-3">Tanggal</TableHead>
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-3 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {kegiatanList.map((keg: any) => (
                <React.Fragment key={keg.id}>
                  <TableRow data-stack="lead" className="hover:bg-muted/30">
                    <TableCell className="px-3 py-3">
                      <Button
                        variant="ghost" size="sm" className="h-6 w-6 p-0"
                        aria-label={`Rincian kegiatan ${keg.name}`}
                        aria-expanded={expandedKegiatanId === keg.id}
                        onClick={() => onToggleExpand(keg.id)}
                      >
                        <ChevronRight
                          className={cn(
                            "h-4 w-4 text-muted-foreground transition-transform duration-200 ease-in-out",
                            expandedKegiatanId === keg.id && "rotate-90",
                          )}
                          aria-hidden="true"
                        />
                      </Button>
                    </TableCell>
                    <TableCell className="px-3 py-3.5">
                      <div className="min-w-48">
                        <ClampedText textClassName="font-medium text-foreground">
                          {keg.name}
                          {keg.description && (
                            <span className="mt-0.5 block text-xs font-normal text-content-secondary">{keg.description}</span>
                          )}
                        </ClampedText>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3">
                          {keg.code && <span className="text-xs font-mono text-content-secondary">{keg.code}</span>}
                          <KegiatanBahanLink
                            kegiatan={keg}
                            query={`?dari=${FROM_PROYEK}`}
                            returnTo={`/proyek/${keg.proyekId}?tab=kegiatan`}
                          />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell data-label="Tanggal" className="px-3 py-3.5 text-sm text-muted-foreground">
                      {keg.startDate ? new Date(keg.startDate).toLocaleDateString("id-ID") : "-"}
                      {keg.endDate ? ` – ${new Date(keg.endDate).toLocaleDateString("id-ID")}` : ""}
                    </TableCell>
                    <TableCell className="px-3 py-3.5 text-right">
                      {!readOnly && (
                        <div className="flex justify-end">
                        <Button variant="ghost" size="sm" className="mr-1"
                          aria-label={`Edit kegiatan ${keg.name}`}
                          onClick={() => onEditKegiatan(keg)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-error-bg"
                          aria-label={`Hapus kegiatan ${keg.name}`}
                          onClick={() => onDeleteKegiatan(keg)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                  {expandedKegiatanId === keg.id && (
                    <TableRow data-stack="bare">
                      <TableCell colSpan={4} className="p-0 border-b border-border-subtle">
                        {/* Tinggi baris tabel tidak bisa dianimasikan: isi rincian memudar dan turun 4px saja. */}
                        <div className="animate-in fade-in-0 slide-in-from-top-1 duration-200 ease-out">
                          <KegiatanExpandedRow kegiatan={keg} rkAnggotaList={rkAnggotaList} readOnly={readOnly} />
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))}
            </TableBody>
          </ListTable>
        </SectionCard>
      )}
    </>
  );
}
