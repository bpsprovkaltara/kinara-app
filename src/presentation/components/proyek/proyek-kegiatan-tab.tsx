"use client";

/**
 * Modul: Komponen: proyek-kegiatan-tab.tsx
 * Tanggung jawab: Konten tab "Kegiatan" di halaman detail proyek.
 * Menampilkan tabel kegiatan dengan expand row (KegiatanExpandedRow)
 * untuk melihat RK Anggota dan aktivitas per kegiatan.
 */

import React from "react";
import { FileText, ClipboardList, ChevronDown, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { Card } from "@/presentation/components/registry-ui/card";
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
import { KegiatanExpandedRow } from "@/presentation/components/proyek/kegiatan-expanded-row";

/** Props untuk ProyekKegiatanTab */
interface ProyekKegiatanTabProps {
  kegiatanList: any[];
  rkAnggotaList: any[];
  expandedKegiatanId: string | null;
  onToggleExpand: (kegiatanId: string) => void;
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
  onCreateKegiatan,
  onEditKegiatan,
  onDeleteKegiatan,
}: ProyekKegiatanTabProps) {
  return (
    <>
      <div className="flex justify-end">
        <Button onClick={onCreateKegiatan} size="sm">
          <FileText className="h-4 w-4 mr-2" />
          Tambah Kegiatan
        </Button>
      </div>
      {kegiatanList.length === 0 ? (
        <Card className="border-warm-200">
          <EmptyState icon={ClipboardList} title="Belum ada kegiatan" description="Tambahkan kegiatan untuk proyek ini." />
        </Card>
      ) : (
        <Card className="border-warm-200 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-warm-50 hover:bg-warm-50">
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-8" />
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">Kegiatan</TableHead>
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">Tanggal</TableHead>
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {kegiatanList.map((keg: any) => (
                <React.Fragment key={keg.id}>
                  <TableRow className="hover:bg-warm-50/50">
                    <TableCell className="px-4 py-3">
                      <Button
                        variant="ghost" size="sm" className="h-6 w-6 p-0"
                        onClick={() => onToggleExpand(keg.id)}
                      >
                        {expandedKegiatanId === keg.id
                          ? <ChevronDown className="h-4 w-4 text-navy-500" />
                          : <ChevronRight className="h-4 w-4 text-navy-400" />}
                      </Button>
                    </TableCell>
                    <TableCell className="px-6 py-3.5">
                      <p className="font-medium text-navy-900">{keg.name}</p>
                      {keg.code && <p className="text-xs font-mono text-navy-400 mt-0.5">{keg.code}</p>}
                      {keg.description && <p className="text-xs text-navy-400 mt-0.5">{keg.description}</p>}
                    </TableCell>
                    <TableCell className="px-6 py-3.5 text-sm text-navy-500">
                      {keg.startDate ? new Date(keg.startDate).toLocaleDateString("id-ID") : "-"}
                      {keg.endDate ? ` – ${new Date(keg.endDate).toLocaleDateString("id-ID")}` : ""}
                    </TableCell>
                    <TableCell className="px-6 py-3.5 text-right">
                      <Button variant="ghost" size="sm" className="mr-1"
                        onClick={() => onEditKegiatan(keg)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        onClick={() => onDeleteKegiatan(keg)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                  {expandedKegiatanId === keg.id && (
                    <TableRow>
                      <TableCell colSpan={4} className="p-0 border-b border-warm-100">
                        <KegiatanExpandedRow kegiatan={keg} rkAnggotaList={rkAnggotaList} />
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </>
  );
}
