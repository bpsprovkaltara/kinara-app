"use client";

/**
 * Modul: Client /iku
 * Tanggung jawab: Interaksi halaman IKU — filter q/tim/periode/page
 * URL-driven (searchParams), paginasi via ListPagination; daftar IKU, tim,
 * dan periode dari Server Component; stats dihitung dari window halaman
 * (paritas lama); dialog CRUD di file terpisah; mutasi sukses →
 * router.refresh() (migrasi 016 Task 7).
 */

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  FileText,
  Target,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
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
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import type { IKU } from "@/presentation/hooks/use-iku";
import type { Tim } from "@/presentation/hooks/use-tim";
import type { PeriodeKinerja } from "@/presentation/hooks/use-periode";
import {
  CreateIKUDialog,
  EditIKUDialog,
  DeleteIKUDialog,
} from "@/presentation/components/iku/iku-list-dialogs";

const PAGE_LIMIT = 20;

// URL hanya memuat filter non-default (q/tim/periode/page) agar bersih;
// filter periode default (aktif) di-resolve Server Component saat URL kosong.
function buildIkuUrl(overrides: {
  q?: string;
  tim?: string;
  periode?: string;
  page?: number;
}) {
  const params = new URLSearchParams();
  const q = overrides.q ?? "";
  const tim = overrides.tim ?? "all";
  const periode = overrides.periode ?? "all";
  const page = overrides.page ?? 1;
  if (q) params.set("q", q);
  if (tim !== "all") params.set("tim", tim);
  if (periode !== "all") params.set("periode", periode);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/iku?${qs}` : "/iku";
}

export interface IKUClientProps {
  q: string;
  timFilter: string;
  periodeFilter: string;
  page: number;
  ikuList: IKU[];
  total: number;
  totalPages: number;
  timList: Tim[];
  periodeList: PeriodeKinerja[];
}

export function IKUClient({
  q,
  timFilter,
  periodeFilter,
  page,
  ikuList,
  total,
  totalPages,
  timList,
  periodeList,
}: IKUClientProps) {
  const router = useRouter();

  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<IKU | null>(null);
  const [deleteItem, setDeleteItem] = useState<IKU | null>(null);
  const [searchQuery, setSearchQuery] = useState(q);
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);

  // Sinkronkan input dari URL saat navigasi mundu/maju.
  useEffect(() => {
    setSearchQuery(q);
  }, [q]);

  // Push URL saat debounce selesai (paritas halaman lama: server-side search;
  // page reset ke 1 karena buildIkuUrl default).
  useEffect(() => {
    if (debouncedSearch !== q) {
      router.push(
        buildIkuUrl({ q: debouncedSearch, tim: timFilter, periode: periodeFilter }),
      );
    }
  }, [debouncedSearch, q, timFilter, periodeFilter, router]);

  // Stats dihitung dari window halaman aktif — paritas halaman lama.
  const stats = useMemo(() => {
    const all = ikuList;
    const avgTarget =
      all.length > 0
        ? all.reduce((sum, iku) => sum + iku.target, 0) / all.length
        : 0;
    return {
      total: all.length,
      avgTarget: avgTarget.toFixed(1),
      withTim: all.filter((iku) => iku.timId).length,
      noTim: all.filter((iku) => !iku.timId).length,
    };
  }, [ikuList]);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total IKU"
          value={stats.total}
          icon={FileText}
          iconBgColor="bg-navy-50"
          iconColor="text-navy-700"
          subtitle="Periode aktif"
        />
        <StatCard
          title="Rata-rata Target"
          value={`${stats.avgTarget}%`}
          icon={Target}
          iconBgColor="bg-blue-50"
          iconColor="text-blue-600"
          subtitle="Target pencapaian"
        />
        <StatCard
          title="Dengan Tim"
          value={stats.withTim}
          icon={TrendingUp}
          iconBgColor="bg-emerald-50"
          iconColor="text-emerald-600"
          subtitle="Assigned ke tim"
        />
        <StatCard
          title="Tanpa Tim"
          value={stats.noTim}
          icon={FileText}
          iconBgColor="bg-warm-100"
          iconColor="text-navy-500"
          subtitle="Belum assigned"
        />
      </div>

      {/* Search, Filter & Actions */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
            <Input
              placeholder="Cari IKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 w-full sm:w-64 border-warm-200 rounded-lg"
            />
          </div>
          <Select
            value={periodeFilter}
            onValueChange={(next) =>
              router.push(buildIkuUrl({ q, tim: timFilter, periode: next }))
            }
          >
            <SelectTrigger className={cn(
              "w-full sm:w-[180px] border-warm-200 rounded-lg transition-colors",
              periodeFilter !== "all" && "border-navy-400 bg-navy-50",
            )}>
              <SelectValue placeholder="Semua Tahun" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Tahun</SelectItem>
              {periodeList.map((periode) => (
                <SelectItem key={periode.id} value={periode.id}>
                  {periode.name} {periode.isActive && "(Aktif)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={timFilter}
            onValueChange={(next) =>
              router.push(buildIkuUrl({ q, tim: next, periode: periodeFilter }))
            }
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
          Tambah IKU
        </Button>
      </div>

      {/* Table */}
      <Card className="border-warm-200 overflow-hidden">
        {ikuList.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Belum ada IKU"
            description={
              searchQuery
                ? "Tidak ditemukan data yang sesuai dengan pencarian."
                : "Buat indikator kinerja utama pertama untuk memulai."
            }
            action={
              !searchQuery ? (
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Tambah IKU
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
                    Nama IKU
                  </TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                    Tim
                  </TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28 text-center">
                    Target
                  </TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-24 text-center">
                    RK Ketua
                  </TableHead>
                  <TableHead className="px-6 w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {ikuList.map((iku) => (
                  <TableRow key={iku.id} className="hover:bg-warm-50/50">
                    <TableCell className="px-6 py-4">
                      <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-md bg-navy-800 text-white text-xs font-bold whitespace-nowrap">
                        {iku.code}
                      </span>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <div>
                        <p className="font-medium text-navy-900">
                          {iku.name}
                        </p>
                        {iku.description && (
                          <p className="text-xs text-navy-400 mt-0.5 line-clamp-1">
                            {iku.description}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      {iku.tim?.name ? (
                        <p className="text-sm text-navy-700">
                          {iku.tim.name}
                        </p>
                      ) : (
                        <span className="text-xs text-navy-400">
                          Tidak ada tim
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-center">
                      <Badge
                        variant="outline"
                        className="bg-blue-50 text-blue-700 border-blue-200 rounded-full text-xs font-semibold"
                      >
                        {iku.target}%
                      </Badge>
                    </TableCell>
                    <TableCell className="px-6 py-4 text-center">
                      <Badge
                        variant="outline"
                        className="bg-navy-50 text-navy-600 border-navy-200 rounded-full text-[11px]"
                      >
                        {iku._count?.rkKetua ?? 0}
                      </Badge>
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
                                onClick={() => setEditItem(iku)}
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
                                onClick={() => setDeleteItem(iku)}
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
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Footer */}
        {ikuList.length > 0 && (
          <div className="border-t border-warm-100">
            <ListPagination
              currentCount={ikuList.length}
              itemLabel="IKU"
              page={page}
              total={total}
              totalPages={totalPages}
              onPageChange={(next) =>
                router.push(
                  buildIkuUrl({
                    q,
                    tim: timFilter,
                    periode: periodeFilter,
                    page: next,
                  }),
                )
              }
            />
          </div>
        )}
      </Card>

      {/* Dialogs */}
      <CreateIKUDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        timList={timList}
        periodeList={periodeList}
      />
      <EditIKUDialog
        item={editItem}
        open={!!editItem}
        onOpenChange={(v) => {
          if (!v) setEditItem(null);
        }}
        timList={timList}
      />
      <DeleteIKUDialog
        item={deleteItem}
        open={!!deleteItem}
        onOpenChange={(v) => {
          if (!v) setDeleteItem(null);
        }}
      />
    </div>
  );
}
