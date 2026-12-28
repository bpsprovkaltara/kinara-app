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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import { EmptyState } from "@/presentation/components/shared/empty-state";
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
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-6 w-8" />
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-6">Kegiatan</TableHead>
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-6">Tanggal</TableHead>
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-6 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {kegiatanList.map((keg: any) => (
                <React.Fragment key={keg.id}>
                  <TableRow className="hover:bg-muted/30">
                    <TableCell className="px-4 py-3">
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
                    <TableCell className="px-6 py-3.5">
                      <p className="font-medium text-foreground">{keg.name}</p>
                      {keg.code && <p className="text-xs font-mono text-muted-foreground mt-0.5">{keg.code}</p>}
                      {keg.description && <p className="text-xs text-muted-foreground mt-0.5">{keg.description}</p>}
                      <KegiatanBahanLink
                        kegiatan={keg}
                        query={`?dari=${FROM_PROYEK}`}
                        returnTo={`/proyek/${keg.proyekId}?tab=kegiatan`}
                      />
                    </TableCell>
                    <TableCell className="px-6 py-3.5 text-sm text-muted-foreground">
                      {keg.startDate ? new Date(keg.startDate).toLocaleDateString("id-ID") : "-"}
                      {keg.endDate ? ` – ${new Date(keg.endDate).toLocaleDateString("id-ID")}` : ""}
                    </TableCell>
                    <TableCell className="px-6 py-3.5 text-right">
                      {!readOnly && (
                        <>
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
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                  {expandedKegiatanId === keg.id && (
                    <TableRow>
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
          </Table>
        </SectionCard>
      )}
    </>
  );
}
