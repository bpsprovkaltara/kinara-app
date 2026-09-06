"use client";

/**
 * Modul: Client /rk-anggota
 * Tanggung jawab: Interaksi halaman RK Anggota — filter q/status/proyek/page
 * URL-driven (searchParams), paginasi via ListPagination; daftar RK Anggota,
 * stats, dan proyek dari Server Component; dialog CRUD di file terpisah;
 * mutasi sukses → router.refresh() (migrasi 016 Task 7).
 */

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  FileText,
  CheckCircle2,
  FileEdit,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import type { Proyek } from "@/presentation/hooks/use-proyek";
import {
  CreateRKAnggotaDialog,
  EditRKAnggotaDialog,
  DeleteRKAnggotaDialog,
} from "@/presentation/components/rk-anggota/rk-anggota-list-dialogs";

const statusOptions = [
  { value: "DRAFT", label: "Draft" },
  { value: "DIAJUKAN", label: "Diajukan" },
  { value: "DISETUJUI", label: "Disetujui" },
  { value: "REVISI", label: "Revisi" },
  { value: "FINAL", label: "Final" },
];

// URL hanya memuat filter non-default (q/status/proyek/page) agar bersih.
function buildRKAnggotaUrl(overrides: {
  q?: string;
  status?: string;
  proyek?: string;
  page?: number;
}) {
  const params = new URLSearchParams();
  const q = overrides.q ?? "";
  const status = overrides.status ?? "all";
  const proyek = overrides.proyek ?? "all";
  const page = overrides.page ?? 1;
  if (q) params.set("q", q);
  if (status !== "all") params.set("status", status);
  if (proyek !== "all") params.set("proyek", proyek);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/rk-anggota?${qs}` : "/rk-anggota";
}

export interface RKAnggotaClientProps {
  q: string;
  statusFilter: string;
  proyekFilter: string;
  page: number;
  rkList: any[];
  total: number;
  totalPages: number;
  stats: { total: number; draft: number; disetujui: number; final: number };
  proyekList: Proyek[];
  /** Pegawai session — pilihan awal anggota & penentu isKetua. */
  userPegawaiId: string;
  isAdmin: boolean;
}

export function RKAnggotaClient({
  q,
  statusFilter,
  proyekFilter,
  page,
  rkList,
  total,
  totalPages,
  stats,
  proyekList,
  userPegawaiId,
  isAdmin,
}: RKAnggotaClientProps) {
  const router = useRouter();

  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [deleteItem, setDeleteItem] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState(q);
  const debouncedSearchQuery = useDebouncedValue(searchQuery.trim(), 300);

  // Sinkronkan input dari URL saat navigasi mundu/maju.
  useEffect(() => {
    setSearchQuery(q);
  }, [q]);

  // Push URL saat debounce selesai (paritas halaman lama: server-side search).
  useEffect(() => {
    if (debouncedSearchQuery !== q) {
      router.push(
        buildRKAnggotaUrl({
          q: debouncedSearchQuery,
          status: statusFilter,
          proyek: proyekFilter,
        }),
      );
    }
  }, [debouncedSearchQuery, q, statusFilter, proyekFilter, router]);

  const defaultPegawaiIds = useMemo(
    () => (userPegawaiId ? [userPegawaiId] : []),
    [userPegawaiId],
  );

  return (
    <>
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total RK"
            value={stats.total}
            icon={FileText}
            iconColor="text-navy-500"
            iconBgColor="bg-navy-50"
          />
          <StatCard
            title="Draft"
            value={stats.draft}
            icon={FileEdit}
            iconColor="text-gray-500"
            iconBgColor="bg-gray-50"
          />
          <StatCard
            title="Disetujui"
            value={stats.disetujui}
            icon={CheckCircle2}
            iconColor="text-emerald-500"
            iconBgColor="bg-emerald-50"
          />
          <StatCard
            title="Final"
            value={stats.final}
            icon={CheckCircle2}
            iconColor="text-blue-500"
            iconBgColor="bg-blue-50"
          />
        </div>

        {/* Search, Filter & Actions */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari RK Anggota..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full sm:w-64 border-warm-200 rounded-lg"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(next) =>
                router.push(
                  buildRKAnggotaUrl({ q, status: next, proyek: proyekFilter }),
                )
              }
            >
              <SelectTrigger className={cn(
                "w-full sm:w-[180px] border-warm-200 rounded-lg transition-colors",
                statusFilter !== "all" && "border-navy-400 bg-navy-50",
              )}>
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                {statusOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={proyekFilter}
              onValueChange={(next) =>
                router.push(
                  buildRKAnggotaUrl({ q, status: statusFilter, proyek: next }),
                )
              }
            >
              <SelectTrigger className={cn(
                "w-full sm:w-[200px] border-warm-200 rounded-lg transition-colors",
                proyekFilter !== "all" && "border-navy-400 bg-navy-50",
              )}>
                <SelectValue placeholder="Semua Proyek" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Proyek</SelectItem>
                {proyekList.map((proyek: any) => (
                  <SelectItem key={proyek.id} value={proyek.id}>
                    {proyek.code} - {proyek.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Tambah RK Anggota
          </Button>
        </div>

        {/* Table */}
        <Card className="border-warm-200 overflow-hidden">
          {rkList.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada RK Anggota"
              description={
                searchQuery || statusFilter !== "all" || proyekFilter !== "all"
                  ? "Tidak ditemukan data yang sesuai dengan pencarian."
                  : "Buat rencana kinerja anggota pertama untuk memulai."
              }
              action={
                !searchQuery ? (
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Tambah RK Anggota
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-warm-50 hover:bg-warm-50">
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-20">
                      Kode
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Nama RK Anggota
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Proyek
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Pegawai
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28">
                      Status
                    </TableHead>
                    <TableHead className="px-6 w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rkList.map((rk: any) => {
                    const proyek = proyekList.find(
                      (p: any) => p.id === rk.proyekId,
                    );
                    const pegawai = Array.isArray(rk.anggota) ? rk.anggota[0]?.pegawai : null;
                    return (
                      <TableRow key={rk.id} className="hover:bg-warm-50/50">
                        <TableCell className="px-6 py-4">
                          <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-md bg-navy-800 text-white text-xs font-bold whitespace-nowrap">
                            {rk.code}
                          </span>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <div>
                            <p className="font-medium text-navy-900">{rk.name}</p>
                            {rk.description && (
                              <p className="text-xs text-navy-400 mt-0.5 line-clamp-1">
                                {rk.description}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {proyek ? (
                            <div className="max-w-[200px]">
                              <p className="text-sm text-navy-700 truncate">{proyek.name}</p>
                              <p className="text-xs text-navy-400">{proyek.code}</p>
                            </div>
                          ) : (
                            <span className="text-xs text-navy-400">-</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {pegawai ? (
                            <div className="flex items-center gap-2">
                              <AvatarInitials name={pegawai.namaLengkap} size="sm" />
                              <div className="text-sm">
                                <p className="font-medium text-navy-900">
                                  {pegawai.namaLengkap}
                                  {Array.isArray(rk.anggota) && rk.anggota.length > 1 && (
                                    <span className="ml-1.5 text-[10px] text-navy-400 font-normal">
                                      +{rk.anggota.length - 1} lainnya
                                    </span>
                                  )}
                                </p>
                                <p className="text-xs text-navy-400">{pegawai.jabatan}</p>
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-navy-400">-</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <StatusBadge status={rk.status} />
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <TooltipProvider delayDuration={300}>
                            <div className="flex items-center gap-1">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                                    onClick={() => setEditItem(rk)}
                                  >
                                    <Pencil className="h-3.5 w-3.5 text-navy-400" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Edit</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-red-50"
                                    onClick={() => setDeleteItem(rk)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-red-400" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Hapus</TooltipContent>
                              </Tooltip>
                            </div>
                          </TooltipProvider>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Footer */}
          {rkList.length > 0 && (
            <div className="border-t border-warm-100">
              <ListPagination
                currentCount={rkList.length}
                itemLabel="RK Anggota"
                page={page}
                total={total}
                totalPages={totalPages}
                onPageChange={(next) =>
                  router.push(
                    buildRKAnggotaUrl({
                      q,
                      status: statusFilter,
                      proyek: proyekFilter,
                      page: next,
                    }),
                  )
                }
              />
            </div>
          )}
        </Card>

        {/* Dialogs */}
        <CreateRKAnggotaDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          proyekList={proyekList}
          initialProyekId={proyekFilter}
          defaultPegawaiIds={defaultPegawaiIds}
          userPegawaiId={userPegawaiId}
          isAdmin={isAdmin}
        />
        <EditRKAnggotaDialog
          item={editItem}
          open={!!editItem}
          onOpenChange={(v) => {
            if (!v) setEditItem(null);
          }}
          proyekList={proyekList}
          userPegawaiId={userPegawaiId}
          isAdmin={isAdmin}
        />
        <DeleteRKAnggotaDialog
          item={deleteItem}
          open={!!deleteItem}
          onOpenChange={(v) => {
            if (!v) setDeleteItem(null);
          }}
        />
      </div>
    </>
  );
}
