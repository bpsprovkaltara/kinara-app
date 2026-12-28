"use client";


/**
 * Modul: Halaman: /kegiatan
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Loader2,
  ClipboardList,
  ExternalLink,
  X,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cn } from "@/shared/utils/cn";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { Button } from "@/presentation/components/registry-ui/button";
import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import { Card } from "@/presentation/components/registry-ui/card";
import { Input } from "@/presentation/components/registry-ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import { KegiatanBahanLink } from "@/presentation/components/kegiatan/kegiatan-bahan-link";
import { KegiatanFormSheet } from "@/presentation/components/kegiatan/kegiatan-form-sheet";
import { kegiatanListQuery, readKegiatanListState } from "@/presentation/components/kegiatan/kegiatan-list-state";
import {
  useKegiatanList,
  useDeleteKegiatan,
} from "@/presentation/hooks/use-kegiatan";
import { useSession } from "next-auth/react";
import { isAuditor } from "@/application/policies/role-policy";
import { useProyekList } from "@/presentation/hooks/use-proyek";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import { useSearchQueryParam } from "@/presentation/hooks/use-search-query-param";

const PAGE_LIMIT = 20;

export default function KegiatanPage() {
  const { data: session, status: sessionStatus } = useSession();
  const readOnly = sessionStatus === "loading" || isAuditor(session);
  const searchParams = useSearchParams();
  // Posisi daftar dari URL, saat kembali dari halaman Bahan.
  const [initial] = useState(() => readKegiatanListState(searchParams));
  const [searchQuery, setSearchQuery] = useState(initial.search);
  // `?q=` dari pencarian global topbar langsung mengisi kotak cari.
  useSearchQueryParam(setSearchQuery);
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);
  const [page, setPage] = useState(initial.page);
  const [proyekFilter, setProyekFilter] = useState<string>(initial.proyekId || "all");

  const [formOpen, setFormOpen] = useState(false);
  /** Kegiatan di drawer form; null = tambah baru. */
  const [edited, setEdited] = useState<any>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selected, setSelected] = useState<any>(null);

  const apiFilters = useMemo(() => {
    const filters: Record<string, string | number> = {
      page,
      limit: PAGE_LIMIT,
    };
    if (proyekFilter !== "all") filters.proyekId = proyekFilter;
    if (debouncedSearch) filters.search = debouncedSearch;
    return filters;
  }, [debouncedSearch, page, proyekFilter]);

  const { data: kegiatanRes, isLoading } = useKegiatanList(apiFilters);
  const { data: proyekRes } = useProyekList({ limit: "100" });
  const deleteMutation = useDeleteKegiatan();

  const kegiatanList = useMemo(() => kegiatanRes?.data ?? [], [kegiatanRes?.data]);
  const proyekList = proyekRes?.data ?? [];
  const totalKegiatan = kegiatanRes?.pagination?.total ?? kegiatanRes?.total ?? kegiatanList.length;
  const totalPages =
    kegiatanRes?.pagination?.totalPages ?? Math.max(1, Math.ceil(totalKegiatan / PAGE_LIMIT));

  const hasFilter = proyekFilter !== "all";

  // Kembali ke halaman 1 hanya bila filter berubah, bukan saat halaman pertama dipasang.
  const filterKey = `${proyekFilter}|${debouncedSearch}`;
  const lastFilterKey = useRef(filterKey);
  useEffect(() => {
    if (lastFilterKey.current === filterKey) return;
    lastFilterKey.current = filterKey;
    setPage(1);
  }, [filterKey]);

  const listQuery = kegiatanListQuery({
    search: debouncedSearch,
    proyekId: proyekFilter === "all" ? "" : proyekFilter,
    page,
  });

  function openCreate() {
    setEdited(null);
    setFormOpen(true);
  }

  function openEdit(k: any) {
    setEdited(k);
    setFormOpen(true);
  }

  function openDelete(k: any) {
    setSelected(k);
    setDeleteOpen(true);
  }

  // false menahan ConfirmDialog tetap terbuka saat hapus gagal.
  async function handleDelete() {
    if (!selected) return false;
    try {
      await deleteMutation.mutateAsync(selected.id);
      return true;
    } catch {
      return false;
    }
  }

  return (
    <>
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            title="Total Kegiatan"
            value={totalKegiatan}
            icon={ClipboardList}
            iconColor="text-content-secondary"
            iconBgColor="bg-surface-sunken"
          />
          <StatCard
            title="Total Proyek"
            value={proyekList.length}
            icon={ClipboardList}
            iconColor="text-feedback-info"
            iconBgColor="bg-feedback-info-bg"
          />
          <StatCard
            title="Ditampilkan"
            value={kegiatanList.length}
            icon={ClipboardList}
            iconColor="text-feedback-success"
            iconBgColor="bg-feedback-success-bg"
          />
        </div>

        {/* Filters + Add button */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-content-secondary" />
              <Input
                placeholder="Cari kegiatan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full sm:w-64 border-border-subtle rounded-lg"
              />
            </div>
            <Select value={proyekFilter} onValueChange={setProyekFilter}>
              <SelectTrigger aria-label="Filter proyek"
                className={cn(
                  "w-full sm:w-[220px] border-border-subtle rounded-lg transition-colors",
                  proyekFilter !== "all" && "border-primary bg-surface-sunken"
                )}
              >
                <SelectValue placeholder="Semua Proyek" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Proyek</SelectItem>
                {proyekList.map((p: any) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(hasFilter || searchQuery) && (
              <button
                onClick={() => {
                  setProyekFilter("all");
                  setSearchQuery("");
                }}
                className="inline-flex items-center gap-1 text-xs text-content-secondary hover:text-feedback-danger transition-colors whitespace-nowrap"
              >
                <X className="h-3 w-3" /> Reset filter
              </button>
            )}
          </div>
          {!readOnly && (
            <Button size="sm" onClick={openCreate} disabled={proyekList.length === 0}>
              <Plus className="h-4 w-4 mr-1.5" />
              Tambah Kegiatan
            </Button>
          )}
        </div>

        {/* Table */}
        <Card variant="surface" className="overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-content-secondary" />
              <span className="ml-2 text-sm text-content-secondary">Memuat data...</span>
            </div>
          ) : kegiatanList.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Belum ada kegiatan"
              description={
                searchQuery || hasFilter
                  ? "Tidak ditemukan kegiatan yang sesuai."
                  : readOnly ? "Belum ada kegiatan untuk ditampilkan." : "Tambahkan kegiatan baru atau buka halaman proyek."
              }
              action={
                !searchQuery && !hasFilter ? (
                  <div className="flex gap-2">
                    {!readOnly && (
                      <Button size="sm" onClick={openCreate} disabled={proyekList.length === 0}>
                        <Plus className="h-4 w-4 mr-1" />
                        Tambah Kegiatan
                      </Button>
                    )}
                    <Button size="sm" variant="outline" asChild>
                      <Link href="/proyek">
                        <ExternalLink className="h-4 w-4 mr-1" /> Buka Proyek
                      </Link>
                    </Button>
                  </div>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-surface-canvas hover:bg-surface-canvas">
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6 w-24">
                      Kode
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6">
                      Nama Kegiatan
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6">
                      Proyek
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6 w-28">
                      Mulai
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6 w-28">
                      Selesai
                    </TableHead>
                    <TableHead className="px-6 w-28 text-right text-content-secondary text-xs uppercase tracking-wider font-medium">
                      Aksi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {kegiatanList.map((k: any) => {
                    const proyek =
                      k.proyek ??
                      proyekList.find((p: any) => p.id === k.proyekId);
                    return (
                      <TableRow key={k.id} className="hover:bg-surface-canvas/50">
                        <TableCell className="px-6 py-4">
                          <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-md bg-primary text-primary-foreground text-xs font-bold whitespace-nowrap">
                            {k.code ?? "—"}
                          </span>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <div>
                            <p className="font-medium text-content-primary">{k.name}</p>
                            {k.description && (
                              <p className="text-xs text-content-secondary mt-0.5 line-clamp-1">
                                {k.description}
                              </p>
                            )}
                            <KegiatanBahanLink kegiatan={k} query={listQuery} returnTo={`/kegiatan${listQuery}`} />
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {proyek ? (
                            <div className="max-w-[200px]">
                              <p className="text-sm text-content-primary truncate">
                                {proyek.name}
                              </p>
                              <p className="text-xs text-content-secondary">{proyek.code}</p>
                            </div>
                          ) : (
                            <span className="text-xs text-content-secondary">—</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {k.startDate ? (
                            <span className="text-sm text-content-secondary">
                              {new Date(k.startDate).toLocaleDateString("id-ID", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                          ) : (
                            <span className="text-xs text-content-secondary">—</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {k.endDate ? (
                            <span className="text-sm text-content-secondary">
                              {new Date(k.endDate).toLocaleDateString("id-ID", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                          ) : (
                            <span className="text-xs text-content-secondary">—</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <div className="flex items-center justify-end gap-1">
                            {!readOnly && (
                              <>
                              <Button aria-label="Edit kegiatan"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 hover:bg-surface-sunken"
                                onClick={() => openEdit(k)}
                              >
                                <Pencil className="h-3.5 w-3.5 text-content-secondary" />
                              </Button>
                              <Button aria-label="Hapus kegiatan"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-feedback-danger hover:text-feedback-danger hover:bg-feedback-danger-bg"
                                onClick={() => openDelete(k)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                              </>
                            )}
                            {proyek && (
                              <Button aria-label="Buka proyek"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-surface-sunken"
                                asChild
                              >
                                <Link href={`/proyek/${proyek.id}?tab=kegiatan`} title="Buka Proyek">
                                  <ExternalLink className="h-3.5 w-3.5 text-content-secondary" />
                                </Link>
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {kegiatanList.length > 0 && (
            <ListPagination
              currentCount={kegiatanList.length}
              itemLabel="kegiatan"
              page={page}
              total={totalKegiatan}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          )}
        </Card>
      </div>

      <KegiatanFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        kegiatan={edited}
        proyekId={proyekFilter !== "all" ? proyekFilter : ""}
        context="list"
        proyekList={proyekList}
      />

      {/* Delete Dialog */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) deleteMutation.reset();
        }}
        title="Hapus Kegiatan"
        description={`Hapus “${selected?.name}”? Semua aktivitas di dalam kegiatan ini akan ikut dihapus.`}
        confirmLabel="Hapus"
        busyLabel="Menghapus…"
        variant="destructive"
        showReason={false}
        busy={deleteMutation.isPending}
        error={deleteMutation.error?.message}
        onConfirm={handleDelete}
      />
    </>
  );
}
