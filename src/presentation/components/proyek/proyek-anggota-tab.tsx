"use client";

/**
 * Modul: Komponen: proyek-anggota-tab.tsx
 * Tanggung jawab: Konten tab "Anggota Proyek" di halaman detail proyek.
 * Menampilkan daftar anggota proyek beserta tombol tambah dan hapus anggota.
 */

import { UserPlus, Users2, Trash2 } from "lucide-react";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { Button } from "@/presentation/components/registry-ui/button";
import { Badge } from "@/presentation/components/registry-ui/badge";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import { ListTable } from "@/presentation/components/shared/list-table";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { EmptyState } from "@/presentation/components/shared/empty-state";

/** Props untuk ProyekAnggotaTab */
interface ProyekAnggotaTabProps {
  anggotaProyekList: any[];
  readOnly?: boolean;
  onAddMember: () => void;
  onRemoveMember: (anggotaId: string) => void;
  removeMemberIsPending: boolean;
}

/**
 * Konten tab Anggota Proyek.
 * Mendukung tampilan kosong dan tabel anggota dengan aksi hapus per baris.
 */
export function ProyekAnggotaTab({
  anggotaProyekList,
  readOnly = false,
  onAddMember,
  onRemoveMember,
  removeMemberIsPending,
}: ProyekAnggotaTabProps) {
  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {anggotaProyekList.length} anggota proyek
        </p>
        {!readOnly && (
          <Button onClick={onAddMember} size="sm">
            <UserPlus className="h-4 w-4 mr-2" />
            Tambah Anggota
          </Button>
        )}
      </div>

      {anggotaProyekList.length === 0 ? (
        <SectionCard noPadding>
          <EmptyState
            icon={Users2}
            title="Belum ada anggota proyek"
            description={readOnly ? undefined : "Tambahkan anggota tim ke dalam proyek ini."}
            action={!readOnly && (
              <Button
                size="sm"
                onClick={onAddMember}
              >
                <UserPlus className="h-4 w-4 mr-2" />
                Tambah Anggota
              </Button>
            )}
          />
        </SectionCard>
      ) : (
        <SectionCard noPadding>
          <ListTable>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-4">
                  Pegawai
                </TableHead>
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-4">
                  Jabatan
                </TableHead>
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-4">
                  Role
                </TableHead>
                <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-4 text-right">
                  Aksi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {anggotaProyekList.map((anggota: any) => (
                <TableRow key={anggota.id} className="hover:bg-muted/30">
                  <TableCell className="px-4 py-3.5">
                    <div className="flex min-w-44 items-center gap-3">
                      <AvatarInitials
                        name={anggota.pegawai?.namaLengkap || "?"}
                        size="sm"
                      />
                      <div>
                        <p className="font-medium text-foreground">
                          {anggota.pegawai?.namaLengkap}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {anggota.pegawai?.nip}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell data-label="Jabatan" className="px-4 py-3.5 text-sm text-muted-foreground">
                    {anggota.pegawai?.jabatan || "-"}
                  </TableCell>
                  <TableCell data-label="Role" className="px-4 py-3.5">
                    <Badge
                      variant="outline"
                      className={
                        anggota.role === "PIC"
                          ? "bg-warning-bg text-content-accent border-warning/40"
                          : "bg-muted text-muted-foreground border-border-strong"
                      }
                    >
                      {anggota.role}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-4 py-3.5 text-right">
                    {!readOnly && <Button
                      variant="ghost"
                      aria-label={`Hapus anggota ${anggota.pegawai?.namaLengkap ?? ""}`}
                      size="sm"
                      className="text-destructive hover:text-destructive hover:bg-error-bg"
                      onClick={() => onRemoveMember(anggota.id)}
                      disabled={removeMemberIsPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </ListTable>
        </SectionCard>
      )}
    </>
  );
}
