"use client";

/**
 * Modul: Client /rk-ketua
 * Tanggung jawab: Interaksi halaman RK Ketua — filter IKU/tim URL-driven
 * (searchParams), pencarian tetap filter lokal (paritas halaman lama),
 * aksi ajukan/edit/hapus per baris; daftar RK Ketua, IKU, dan tim dari
 * Server Component, mutasi sukses → router.refresh() (migrasi 016 Task 7).
 */

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  FileText,
  CheckCircle2,
  Clock,
  Send,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { Badge } from "@/presentation/components/ui/badge";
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
import {
  useUpdateRKKetua,
  type RKKetua,
} from "@/presentation/hooks/use-rk-ketua";
import type { IKU } from "@/presentation/hooks/use-iku";
import type { Tim } from "@/presentation/hooks/use-tim";
import {
  CreateRKKetuaDialog,
  EditRKKetuaDialog,
  DeleteRKKetuaDialog,
} from "@/presentation/components/rk-ketua/rk-ketua-list-dialogs";

// URL memuat hanya filter non-default agar bersih (iku/tim != all).
function buildRKKetuaUrl(overrides: { iku?: string; tim?: string }) {
  const params = new URLSearchParams();
  const iku = overrides.iku;
  const tim = overrides.tim;
  if (iku && iku !== "all") params.set("iku", iku);
  if (tim && tim !== "all") params.set("tim", tim);
  const qs = params.toString();
  return qs ? `/rk-ketua?${qs}` : "/rk-ketua";
}

export interface RKKetuaClientProps {
  ikuFilter: string;
  timFilter: string;
  rkKetuaList: RKKetua[];
  total: number;
  ikuList: IKU[];
  timList: Tim[];
  canApprove: boolean;
}

export function RKKetuaClient({
  ikuFilter,
  timFilter,
  rkKetuaList,
  total,
  ikuList,
  timList,
  canApprove,
}: RKKetuaClientProps) {
  const router = useRouter();

  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<RKKetua | null>(null);
  const [deleteItem, setDeleteItem] = useState<RKKetua | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const updateMutation = useUpdateRKKetua();

  // Pencarian lokal di sisi klien — paritas halaman lama.
  const filteredData = useMemo(() => {
    if (!searchQuery.trim()) return rkKetuaList;
    const q = searchQuery.toLowerCase();
    return rkKetuaList.filter(
      (rk) =>
        rk.name.toLowerCase().includes(q) ||
        rk.code.toLowerCase().includes(q) ||
        rk.iku?.name?.toLowerCase().includes(q) ||
        rk.tim?.name?.toLowerCase().includes(q),
    );
  }, [rkKetuaList, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const all = rkKetuaList;
    return {
      total: all.length,
      draft: all.filter((r) => r.status === "DRAFT").length,
      diajukan: all.filter((r) => r.status === "DIAJUKAN").length,
      disetujui: all.filter((r) => r.status === "DISETUJUI" || r.status === "FINAL").length,
    };
  }, [rkKetuaList]);

  function handleAjukan(rk: RKKetua) {
    if (confirm(`Ajukan RK "${rk.name}"?`)) {
      updateMutation.mutate(
        { id: rk.id, status: "DIAJUKAN" as any },
        { onSuccess: () => router.refresh() },
      );
    }
  }

  return (
    <>
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total RK Ketua"
            value={stats.total}
            icon={FileText}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle="Periode aktif"
          />
          <StatCard
            title="Draft"
            value={stats.draft}
            icon={Clock}
            iconBgColor="bg-warm-100"
            iconColor="text-navy-500"
            subtitle="Belum diajukan"
          />
          <StatCard
            title="Diajukan"
            value={stats.diajukan}
            icon={Send}
            iconBgColor="bg-purple-50"
            iconColor="text-purple-600"
            subtitle="Menunggu persetujuan"
          />
          <StatCard
            title="Disetujui / Final"
            value={stats.disetujui}
            icon={CheckCircle2}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-600"
            subtitle="Sudah berjalan"
          />
        </div>

        {/* Search, Filter & Actions */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari RK Ketua..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full sm:w-64 border-warm-200 rounded-lg"
              />
            </div>
            <Select
              value={ikuFilter}
              onValueChange={(next) => router.push(buildRKKetuaUrl({ iku: next, tim: timFilter }))}
            >
              <SelectTrigger className={cn(
                "w-full sm:w-[200px] border-warm-200 rounded-lg transition-colors",
                ikuFilter !== "all" && "border-navy-400 bg-navy-50",
              )}>
                <SelectValue placeholder="Semua IKU" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua IKU</SelectItem>
                {ikuList.map((iku) => (
                  <SelectItem key={iku.id} value={iku.id}>
                    {iku.code} - {iku.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={timFilter}
              onValueChange={(next) => router.push(buildRKKetuaUrl({ iku: ikuFilter, tim: next }))}
            >
              <SelectTrigger className={cn(
                "w-full sm:w-[180px] border-warm-200 rounded-lg transition-colors",
                timFilter !== "all" && "border-navy-400 bg-navy-50",
              )}>
                <SelectValue placeholder="Semua Tim" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Tim</SelectItem>
                {timList.map((tim) => (
                  <SelectItem key={tim.id} value={tim.id}>
                    {tim.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Tambah RK Ketua
          </Button>
        </div>

        {/* Table */}
        <Card className="border-warm-200 overflow-hidden">
          {filteredData.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada RK Ketua"
              description={
                searchQuery
                  ? "Tidak ditemukan data yang sesuai dengan pencarian."
                  : "Buat rencana kinerja ketua pertama untuk memulai."
              }
              action={
                !searchQuery ? (
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Tambah RK Ketua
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
                      Nama RK Ketua
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      IKU
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Tim
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28">
                      Status
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-24 text-center">
                      Proyek
                    </TableHead>
                    <TableHead className="px-6 w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((rk) => (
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
                        <div className="max-w-[200px]">
                          <p className="text-sm text-navy-700 truncate">
                            {rk.iku?.name ?? "-"}
                          </p>
                          {rk.iku?.code && (
                            <p className="text-xs text-navy-400">{rk.iku.code}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <p className="text-sm text-navy-700">
                          {rk.tim?.name ?? "-"}
                        </p>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <StatusBadge status={rk.status} />
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center">
                        <Badge
                          variant="outline"
                          className="bg-navy-50 text-navy-600 border-navy-200 rounded-full text-[11px]"
                        >
                          {rk._count?.proyek ?? 0}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <TooltipProvider delayDuration={300}>
                          <div className="flex items-center gap-1">
                            {(rk.status === "DRAFT" || rk.status === "REVISI") && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-purple-600 hover:text-purple-700 hover:bg-purple-50"
                                    onClick={() => handleAjukan(rk)}
                                  >
                                    <Send className="h-3.5 w-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Ajukan RK</TooltipContent>
                              </Tooltip>
                            )}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 opacity-85 hover:opacity-100 hover:bg-navy-50" onClick={() => setEditItem(rk)}>
                                  <Pencil className="h-3.5 w-3.5 text-navy-400" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Edit</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 opacity-85 hover:opacity-100 hover:bg-red-50" onClick={() => setDeleteItem(rk)}>
                                  <Trash2 className="h-3.5 w-3.5 text-red-400" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Hapus</TooltipContent>
                            </Tooltip>
                          </div>
                        </TooltipProvider>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Footer */}
          {filteredData.length > 0 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-warm-100">
              <p className="text-xs text-navy-400">
                Menampilkan {filteredData.length} dari {total} RK Ketua
              </p>
            </div>
          )}
        </Card>

        {/* Dialogs */}
        <CreateRKKetuaDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          ikuList={ikuList}
          timList={timList}
        />
        <EditRKKetuaDialog
          item={editItem}
          open={!!editItem}
          onOpenChange={(v) => {
            if (!v) setEditItem(null);
          }}
          canApprove={canApprove}
        />
        <DeleteRKKetuaDialog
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
