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
} from "lucide-react";
import { AvatarGroup } from "@/presentation/components/shared/avatar-group";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { Button } from "@/presentation/components/registry-ui/button";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Card } from "@/presentation/components/registry-ui/card";
import {
  Table,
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
  /** True jika user adalah PPK/ADMIN_HR (menentukan visibilitas tombol edit/hapus). */
  isAdminUser: boolean;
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
}

/** Card tabel daftar tim — termasuk loading skeleton dan empty state. */
export function TimListCard({
  timList,
  isLoading,
  hasSearch,
  isAdminUser,
  page,
  totalTim,
  totalPages,
  onPageChange,
  onEdit,
  onDelete,
  onAddMember,
  onManageMembers,
  onOpenCreate,
}: TimListCardProps) {
  if (isLoading) {
    return (
      <Card className="border-warm-200 p-12">
        <div className="flex flex-col items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
          <p className="text-sm text-navy-500">Memuat data tim...</p>
        </div>
      </Card>
    );
  }

  if (timList.length === 0) {
    return (
      <Card className="border-warm-200">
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
    <Card className="border-warm-200 overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-warm-50 hover:bg-warm-50">
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Nama Tim
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28 text-center">
                Status
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Ketua
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Anggota
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28 text-center">
                RK Ketua
              </TableHead>
              <TableHead className="px-6 w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {timList.map((tim: Tim) => {
              const ketuaList = tim.anggota?.filter((a) => a.isKetua) ?? [];
              const memberNames =
                tim.anggota?.slice(0, 3).map((a) => a.pegawai.namaLengkap) ?? [];

              return (
                <TableRow key={tim.id} className="hover:bg-warm-50/50">
                  <TableCell className="px-6 py-3.5">
                    <p className="font-medium text-navy-900">{tim.name}</p>
                    {tim.description && (
                      <p className="text-xs text-navy-400 mt-0.5 line-clamp-1">
                        {tim.description}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="px-6 py-3.5 text-center">
                    <Badge
                      variant={tim.isActive ? "default" : "secondary"}
                      className="text-xs"
                    >
                      {tim.isActive ? "Aktif" : "Tidak Aktif"}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-6 py-3.5">
                    {ketuaList.length > 0 ? (
                      <div className="flex items-center gap-1.5">
                        <Crown className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />
                        <span className="text-sm text-navy-700">
                          {ketuaList.map((a) => a.pegawai.namaLengkap).join(", ")}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-navy-400">Belum ada</span>
                    )}
                  </TableCell>
                  <TableCell className="px-6 py-3.5">
                    {tim.anggota && tim.anggota.length > 0 ? (
                      <button
                        onClick={() => onManageMembers(tim)}
                        className="flex items-center gap-2 hover:bg-navy-50 p-1.5 -ml-1.5 rounded-lg transition-colors group cursor-pointer"
                        title="Kelola Anggota"
                      >
                        <AvatarGroup names={memberNames} max={3} size="sm" />
                        <span className="text-xs text-navy-500 font-medium group-hover:text-navy-700">
                          {tim.anggota.length}
                        </span>
                      </button>
                    ) : (
                      <span className="text-xs text-navy-400">0</span>
                    )}
                  </TableCell>
                  <TableCell className="px-6 py-3.5 text-center">
                    <Badge
                      variant="outline"
                      className="bg-navy-50 text-navy-600 border-navy-200 rounded-full text-[11px]"
                    >
                      {tim.rkKetua?.length ?? 0}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-6 py-3.5">
                    <TooltipProvider delayDuration={300}>
                      <div className="flex items-center gap-1">
                        {/* Edit dan hapus hanya untuk PPK/ADMIN_HR */}
                        {isAdminUser && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                                onClick={() => onEdit(tim)}
                              >
                                <Pencil className="h-3.5 w-3.5 text-navy-400" />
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
                              className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                              onClick={() => onManageMembers(tim)}
                            >
                              <Users2 className="h-3.5 w-3.5 text-navy-400" />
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
                                className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                                onClick={() => onAddMember(tim)}
                              >
                                <UserPlus className="h-3.5 w-3.5 text-navy-400" />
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
                                className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-red-50"
                                onClick={() => onDelete(tim)}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-red-400" />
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
        </Table>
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
