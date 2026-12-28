"use client";

/**
 * Komponen: TimListCard
 * Tanggung jawab: Menampilkan tabel daftar tim beserta state loading dan empty.
 * Semua handler diterima via props — tidak ada state lokal di sini.
 */

import {
  Users2,
  Plus,
  Loader2,
  Crown,
  Pencil,
  Trash2,
  UserPlus,
  Download,
} from "lucide-react";
import { canUserImportKipappForTim } from "@/presentation/components/kipapp/kipapp-team-import-eligibility";
import { AvatarGroup } from "@/presentation/components/shared/avatar-group";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ClampedText } from "@/presentation/components/shared/clamped-text";
import { ListTable } from "@/presentation/components/shared/list-table";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { Button } from "@/presentation/components/registry-ui/button";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Card } from "@/presentation/components/registry-ui/card";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/registry-ui/tooltip";
import type { Tim } from "@/presentation/hooks/use-tim";

interface TimListCardProps {
  /** Daftar tim yang ditampilkan. */
  timList: Tim[];
  /** True saat data sedang dimuat. */
  isLoading: boolean;
  /** True jika kata kunci pencarian aktif (menentukan teks empty state). */
  hasSearch: boolean;
  /** True jika user adalah Kepala/Bagian Umum (menentukan visibilitas tombol edit/hapus). */
  isAdminUser: boolean;
  /** ID pegawai sesi aktif (menentukan visibilitas tombol Impor KIPAPP bagi Ketua Tim). */
  currentPegawaiId?: string | null;
  /** Halaman aktif untuk pagination. */
  page: number;
  /** Total seluruh tim (dipakai pagination). */
  totalTim: number;
  /** Total halaman. */
  totalPages: number;
  /** Callback ganti halaman. */
  onPageChange: (page: number) => void;
  /** Callback buka dialog edit. */
  onEdit: (tim: Tim) => void;
  /** Callback buka dialog hapus. */
  onDelete: (tim: Tim) => void;
  /** Callback buka dialog tambah anggota. */
  onAddMember: (tim: Tim) => void;
  /** Callback buka dialog kelola anggota. */
  onManageMembers: (tim: Tim) => void;
  /** Callback buka dialog create (dipakai di empty state). */
  onOpenCreate: () => void;
  /** Callback buka dialog impor KIPAPP kontekstual untuk satu tim. */
  onImportKipapp?: (tim: Tim) => void;
}

/** Card tabel daftar tim — termasuk loading skeleton dan empty state. */
export function TimListCard({
  timList,
  isLoading,
  hasSearch,
  isAdminUser,
  currentPegawaiId,
  page,
  totalTim,
  totalPages,
  onPageChange,
  onEdit,
  onDelete,
  onAddMember,
  onManageMembers,
  onOpenCreate,
  onImportKipapp,
}: TimListCardProps) {
  if (isLoading) {
    return (
      <Card className="border-border p-12">
        <div className="flex flex-col items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">Memuat data tim...</p>
        </div>
      </Card>
    );
  }

  if (timList.length === 0) {
    return (
      <Card className="border-border">
        <EmptyState
          icon={Users2}
          title={hasSearch ? "Tim tidak ditemukan" : "Belum ada tim"}
          description={
            hasSearch
              ? "Coba gunakan kata kunci lain"
              : "Buat tim pertama untuk mulai mengelola anggota"
          }
          action={
            !hasSearch && isAdminUser ? (
              <Button size="sm" onClick={onOpenCreate}>
                <Plus className="h-4 w-4" />
                Buat Tim Baru
              </Button>
            ) : undefined
          }
        />
      </Card>
    );
  }

  return (
    <Card className="border-border overflow-hidden">
      <div className="overflow-x-auto">
        <ListTable>
          <TableHeader>
            <TableRow className="bg-muted hover:bg-muted">
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
                Nama Tim
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3 w-28 text-center">
                Status
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
                Ketua
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
                Anggota
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3 w-28 text-center">
                RK Ketua
              </TableHead>
              <TableHead className="px-3 w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {timList.map((tim: Tim) => {
              const ketuaList = tim.anggota?.filter((a) => a.isKetua) ?? [];
              const memberNames =
                tim.anggota?.slice(0, 3).map((a) => a.pegawai.namaLengkap) ?? [];

              return (
                <TableRow key={tim.id} className="hover:bg-muted/50">
                  <TableCell className="px-3 py-3.5">
                    <div className="min-w-44">
                      <ClampedText textClassName="font-medium text-foreground">
                        {tim.name}
                        {tim.description && (
                          <span className="mt-0.5 block text-xs font-normal text-content-secondary">{tim.description}</span>
                        )}
                      </ClampedText>
                    </div>
                  </TableCell>
                  <TableCell data-label="Status" className="px-3 py-3.5 text-center">
                    <Badge
                      variant={tim.isActive ? "default" : "secondary"}
                      className="text-xs"
                    >
                      {tim.isActive ? "Aktif" : "Tidak Aktif"}
                    </Badge>
                  </TableCell>
                  <TableCell data-label="Ketua" className="px-3 py-3.5">
                    {ketuaList.length > 0 ? (
                      <div className="flex min-w-36 items-center gap-1.5">
                        <Crown className="h-3.5 w-3.5 text-warning flex-shrink-0" />
                        <span className="text-sm text-foreground">
                          {ketuaList.map((a) => a.pegawai.namaLengkap).join(", ")}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Belum ada</span>
                    )}
                  </TableCell>
                  <TableCell data-label="Anggota" className="px-3 py-3.5">
                    {tim.anggota && tim.anggota.length > 0 ? (
                      <button
                        onClick={() => onManageMembers(tim)}
                        className="flex items-center gap-2 hover:bg-muted p-1.5 -ml-1.5 rounded-lg transition-colors group cursor-pointer"
                        title="Kelola Anggota"
                      >
                        <AvatarGroup names={memberNames} max={3} size="sm" />
                        <span className="text-xs text-muted-foreground font-medium group-hover:text-foreground">
                          {tim.anggota.length}
                        </span>
                      </button>
                    ) : (
                      <span className="text-xs text-muted-foreground">0</span>
                    )}
                  </TableCell>
                  <TableCell data-label="RK Ketua" className="px-3 py-3.5 text-center">
                    <Badge
                      variant="outline"
                      className="bg-muted text-content-secondary border-border rounded-full text-[11px]"
                    >
                      {tim.rkKetua?.length ?? 0}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-3 py-3.5">
                    <TooltipProvider delayDuration={300}>
                      <div className="flex items-center gap-1">
                        {onImportKipapp &&
                          canUserImportKipappForTim(tim, currentPegawaiId, isAdminUser) && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 gap-1.5 px-2.5 text-xs whitespace-nowrap"
                                  aria-label={`Impor dari KIPAPP untuk tim ${tim.name}`}
                                  onClick={() => onImportKipapp(tim)}
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  {/* Baris Kepala/Umum memuat lima aksi: labelnya hanya saat tabel cukup lebar. */}
                                  <span className={isAdminUser ? "hidden @min-[64rem]/list-table:inline" : undefined}>
                                    Impor dari KIPAPP
                                  </span>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Impor dari KIPAPP</TooltipContent>
                            </Tooltip>
                          )}
                        {/* Edit dan hapus hanya untuk Kepala/Bagian Umum */}
                        {isAdminUser && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:bg-muted"
                                aria-label={`Edit tim ${tim.name}`}
                                onClick={() => onEdit(tim)}
                              >
                                <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Edit</TooltipContent>
                          </Tooltip>
                        )}
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:bg-muted"
                              aria-label={`Kelola anggota tim ${tim.name}`}
                              onClick={() => onManageMembers(tim)}
                            >
                              <Users2 className="h-3.5 w-3.5 text-muted-foreground" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Kelola Anggota</TooltipContent>
                        </Tooltip>
                        {isAdminUser && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:bg-muted"
                                aria-label={`Tambah anggota tim ${tim.name}`}
                                onClick={() => onAddMember(tim)}
                              >
                                <UserPlus className="h-3.5 w-3.5 text-muted-foreground" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Tambah Anggota</TooltipContent>
                          </Tooltip>
                        )}
                        {isAdminUser && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:bg-destructive/10"
                                aria-label={`Hapus tim ${tim.name}`}
                                onClick={() => onDelete(tim)}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Hapus</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TooltipProvider>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </ListTable>
      </div>

      <ListPagination
        currentCount={timList.length}
        itemLabel="tim"
        page={page}
        total={totalTim}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </Card>
  );
}
