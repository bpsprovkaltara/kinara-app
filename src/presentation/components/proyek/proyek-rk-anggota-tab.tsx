"use client";

/**
 * Modul: Komponen: proyek-rk-anggota-tab.tsx
 * Tanggung jawab: Konten tab "RK Anggota" di halaman detail proyek.
 * Menampilkan daftar Rencana Kinerja Anggota beserta tombol assign task,
 * tambah, edit, dan hapus per baris.
 */

import { FileText, ListTodo, Pencil, Trash2 } from "lucide-react";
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
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { EmptyState } from "@/presentation/components/shared/empty-state";

/** Props untuk ProyekRkAnggotaTab */
interface ProyekRkAnggotaTabProps {
  rkAnggotaList: any[];
  readOnly?: boolean;
  onCreateRK: () => void;
  onEditRK: (rk: any) => void;
  onDeleteRK: (rk: any) => void;
  onAssignTaskBulk: () => void;
  onAssignTaskIndividual: (rkAnggotaId: string) => void;
}

/**
 * Konten tab RK Anggota.
 * Mendukung tampilan kosong dan tabel RK Anggota dengan aksi per baris.
 */
export function ProyekRkAnggotaTab({
  rkAnggotaList,
  readOnly = false,
  onCreateRK,
  onEditRK,
  onDeleteRK,
  onAssignTaskBulk,
  onAssignTaskIndividual,
}: ProyekRkAnggotaTabProps) {
  return (
    <>
      {!readOnly && (
        <div className="flex justify-end gap-2">
          {rkAnggotaList.length > 0 && (
            <Button
              onClick={onAssignTaskBulk}
              size="sm"
              variant="outline"
              className="border-border-strong text-foreground hover:bg-muted"
            >
              <ListTodo className="h-4 w-4 mr-2" />
              Assign Task
            </Button>
          )}
          <Button onClick={onCreateRK} size="sm">
            <FileText className="h-4 w-4 mr-2" />
            Tambah RK Anggota
          </Button>
        </div>
      )}
      {rkAnggotaList.length === 0 ? (
        <SectionCard noPadding>
          <EmptyState
            icon={FileText}
            title="Belum ada RK Anggota"
            description="Rencana Kinerja Anggota untuk proyek ini belum dibuat."
          />
        </SectionCard>
      ) : (
        <SectionCard noPadding>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">

                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-6">
                  Nama
                </TableHead>
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-6">
                  Pegawai
                </TableHead>
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-6">
                  Status
                </TableHead>
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-6 text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rkAnggotaList.map((rk: any) => (
                <TableRow key={rk.id} className="hover:bg-muted/30">
                  <TableCell className="px-6 py-3.5">
                    <p className="font-medium text-foreground">{rk.name}</p>
                    <p className="font-mono text-xs text-muted-foreground mt-0.5">{rk.code}</p>
                    {rk.description && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {rk.description}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="px-6 py-3.5">
                    {rk.pegawai ? (
                      <div className="flex items-center gap-2">
                        <AvatarInitials
                          name={rk.pegawai.namaLengkap}
                          size="sm"
                        />
                        <span className="text-sm text-foreground">
                          {rk.pegawai.namaLengkap}
                        </span>
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="px-6 py-3.5">
                    <StatusBadge status={rk.status} />
                  </TableCell>
                  <TableCell className="px-6 py-3.5 text-right">
                    {!readOnly && (
                      <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onAssignTaskIndividual(rk.id)}
                        className="mr-1 text-muted-foreground hover:text-foreground hover:bg-muted"
                        aria-label={`Tambah aktivitas untuk ${rk.name}`}
                      >
                        <ListTodo className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Edit RK Anggota ${rk.name}`}
                        onClick={() => onEditRK(rk)}
                        className="mr-1"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive hover:bg-error-bg"
                        aria-label={`Hapus RK Anggota ${rk.name}`}
                        onClick={() => onDeleteRK(rk)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionCard>
      )}
    </>
  );
}
