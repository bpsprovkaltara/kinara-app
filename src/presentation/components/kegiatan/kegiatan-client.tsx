"use client";

/**
 * Modul: Client /kegiatan
 * Tanggung jawab: Interaksi halaman kegiatan — filter URL-driven (search,
 * proyek, paginasi), dialog CRUD kegiatan + assign/unassign RK Anggota; list
 * kegiatan & proyek dari Server Component, mutasi sukses → router.refresh().
 * Data pendukung dialog (RK Anggota per proyek terpilih, join RK kegiatan)
 * tetap hook klien sesuai pola migrasi 016.
 */

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  ClipboardList,
  ExternalLink,
  X,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/shared/utils/cn";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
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
  useCreateKegiatan,
  useUpdateKegiatan,
  useDeleteKegiatan,
  useAssignRKAnggota,
  useUnassignRKAnggota,
  useKegiatanRKAnggotaList,
} from "@/presentation/hooks/use-kegiatan";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import type { Proyek } from "@/presentation/hooks/use-proyek";
import {
  KegiatanCreateDialog,
  KegiatanEditDialog,
  KegiatanDeleteDialog,
  type KegiatanFormState,
} from "@/presentation/components/kegiatan/kegiatan-list-dialogs";

const EMPTY_FORM: KegiatanFormState = {
  proyekId: "",
  name: "",
  description: "",
  startDate: "",
  endDate: "",
};

// URL memuat hanya nilai non-default agar bersih (page>1, proyek != all, q).
function buildKegiatanUrl(overrides: { q?: string; proyek?: string; page?: number }) {
  const params = new URLSearchParams();
  const q = overrides.q;
  const proyek = overrides.proyek;
  const page = overrides.page ?? 1;
  if (q) params.set("q", q);
  if (proyek && proyek !== "all") params.set("proyek", proyek);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/kegiatan?${qs}` : "/kegiatan";
}

export interface KegiatanClientProps {
  q: string;
  proyekFilter: string;
  page: number;
  kegiatanList: any[];
  total: number;
  totalPages: number;
  proyekList: Proyek[];
}

export function KegiatanClient({
  q,
  proyekFilter,
  page,
  kegiatanList,
  total,
  totalPages,
  proyekList,
}: KegiatanClientProps) {
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState(q);
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState<KegiatanFormState>(EMPTY_FORM);
  const [selectedRKAnggotaIds, setSelectedRKAnggotaIds] = useState<string[]>([]);
  const [editTab, setEditTab] = useState<"data" | "bahan">("data");

  // Sinkronkan input lokal bila URL berubah (navigasi back/forward).
  useEffect(() => {
    setSearchQuery(q);
  }, [q]);

  // Debounce search → push URL (reset ke halaman 1).
  useEffect(() => {
    if (debouncedSearch === q) return;
    router.push(buildKegiatanUrl({ q: debouncedSearch, proyek: proyekFilter }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const totalKegiatan = total;
  const hasFilter = proyekFilter !== "all";

  // Queries — data pendukung dialog mutasi tetap di klien.
  const createMutation = useCreateKegiatan();
  const updateMutation = useUpdateKegiatan();
  const deleteMutation = useDeleteKegiatan();
  const assignRKAnggotaMutation = useAssignRKAnggota();
  const unassignRKAnggotaMutation = useUnassignRKAnggota();

  const { data: rkAnggotaRes } = useRKAnggotaList(
    { proyekId: form.proyekId },
    { enabled: !!form.proyekId },
  );
  const rkAnggotaList = useMemo(() => rkAnggotaRes?.data ?? [], [rkAnggotaRes?.data]);

  const { data: currentRKAnggotaJoinRes, isLoading: isLoadingRKAnggota } = useKegiatanRKAnggotaList(selected?.id ?? "");

  useEffect(() => {
    if (editOpen && currentRKAnggotaJoinRes?.data) {
      setSelectedRKAnggotaIds(currentRKAnggotaJoinRes.data.map((j: any) => j.rkAnggotaId));
    }
  }, [editOpen, currentRKAnggotaJoinRes?.data]);

  useEffect(() => {
    if (createOpen && rkAnggotaList.length === 1 && selectedRKAnggotaIds.length === 0) {
      setSelectedRKAnggotaIds([rkAnggotaList[0].id]);
    }
  }, [createOpen, rkAnggotaList, selectedRKAnggotaIds.length]);

  function openCreate() {
    setForm({ ...EMPTY_FORM, proyekId: proyekFilter !== "all" ? proyekFilter : "" });
    setSelectedRKAnggotaIds([]);
    setCreateOpen(true);
  }

  function openEdit(k: any) {
    setEditTab("data");
    setSelected(k);
    setForm({
      proyekId: k.proyekId,
      name: k.name,
      description: k.description ?? "",
      startDate: k.startDate ? k.startDate.split("T")[0] : "",
      endDate: k.endDate ? k.endDate.split("T")[0] : "",
    });
    setEditOpen(true);
  }

  function openDelete(k: any) {
    setSelected(k);
    setDeleteOpen(true);
  }

  async function handleCreate() {
    if (!form.proyekId || !form.name) return;
    try {
      const res = await createMutation.mutateAsync({
        proyekId: form.proyekId,
        name: form.name,
        description: form.description || undefined,
        startDate: form.startDate || undefined,
        endDate: form.endDate || undefined,
      } as any);

      if (res?.data?.id && selectedRKAnggotaIds.length > 0) {
        await assignRKAnggotaMutation.mutateAsync({
          kegiatanId: res.data.id,
          rkAnggotaIds: selectedRKAnggotaIds,
        });
      }

      setCreateOpen(false);
      setForm(EMPTY_FORM);
      setSelectedRKAnggotaIds([]);
      router.refresh();
    } catch {}
  }

  async function handleUpdate() {
    if (!selected || !form.name) return;
    try {
      await updateMutation.mutateAsync({
        id: selected.id,
        name: form.name,
        description: form.description || undefined,
        startDate: form.startDate || undefined,
        endDate: form.endDate || undefined,
      } as any);

      const currentIds = currentRKAnggotaJoinRes?.data?.map((j: any) => j.rkAnggotaId) ?? [];
      const newIds = selectedRKAnggotaIds;

      const toAdd = newIds.filter(id => !currentIds.includes(id));
      const toRemove = currentIds.filter(id => !newIds.includes(id));

      if (toAdd.length > 0) {
        await assignRKAnggotaMutation.mutateAsync({
          kegiatanId: selected.id,
          rkAnggotaIds: toAdd,
        });
      }

      for (const rkAnggotaId of toRemove) {
        await unassignRKAnggotaMutation.mutateAsync({
          kegiatanId: selected.id,
          rkAnggotaId,
        });
      }

      setEditOpen(false);
      router.refresh();
    } catch {}
  }

  async function handleDelete() {
    if (!selected) return;
    try {
      await deleteMutation.mutateAsync(selected.id);
      setDeleteOpen(false);
      router.refresh();
    } catch {}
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
            iconColor="text-navy-500"
            iconBgColor="bg-navy-50"
          />
          <StatCard
            title="Total Proyek"
            value={proyekList.length}
            icon={ClipboardList}
            iconColor="text-blue-500"
            iconBgColor="bg-blue-50"
          />
          <StatCard
            title="Ditampilkan"
            value={kegiatanList.length}
            icon={ClipboardList}
            iconColor="text-emerald-500"
            iconBgColor="bg-emerald-50"
          />
        </div>

        {/* Filters + Add button */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari kegiatan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full sm:w-64 border-warm-200 rounded-lg"
              />
            </div>
            <Select
              value={proyekFilter}
              onValueChange={(next) => router.push(buildKegiatanUrl({ q, proyek: next }))}
            >
              <SelectTrigger
                className={cn(
                  "w-full sm:w-[220px] border-warm-200 rounded-lg transition-colors",
                  proyekFilter !== "all" && "border-navy-400 bg-navy-50",
                )}
              >
                <SelectValue placeholder="Semua Proyek" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Proyek</SelectItem>
                {proyekList.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(hasFilter || searchQuery) && (
              <button
                onClick={() => router.push("/kegiatan")}
                className="inline-flex items-center gap-1 text-xs text-navy-400 hover:text-red-500 transition-colors whitespace-nowrap"
              >
                <X className="h-3 w-3" /> Reset filter
              </button>
            )}
          </div>
          <Button size="sm" onClick={openCreate} disabled={proyekList.length === 0}>
            <Plus className="h-4 w-4 mr-1.5" />
            Tambah Kegiatan
          </Button>
        </div>

        {/* Table */}
        <Card className="border-warm-200 overflow-hidden">
          {kegiatanList.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Belum ada kegiatan"
              description={
                searchQuery || hasFilter
                  ? "Tidak ditemukan kegiatan yang sesuai."
                  : "Tambahkan kegiatan baru atau buka halaman proyek."
              }
              action={
                !searchQuery && !hasFilter ? (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={openCreate} disabled={proyekList.length === 0}>
                      <Plus className="h-4 w-4 mr-1" />
                      Tambah Kegiatan
                    </Button>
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
                  <TableRow className="bg-warm-50 hover:bg-warm-50">
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-24">
                      Kode
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Nama Kegiatan
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Proyek
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28">
                      Mulai
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28">
                      Selesai
                    </TableHead>
                    <TableHead className="px-6 w-28 text-right text-navy-500 text-xs uppercase tracking-wider font-medium">
                      Aksi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {kegiatanList.map((k: any) => {
                    const proyek =
                      k.proyek ??
                      proyekList.find((p) => p.id === k.proyekId);
                    return (
                      <TableRow key={k.id} className="hover:bg-warm-50/50">
                        <TableCell className="px-6 py-4">
                          <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-md bg-navy-800 text-white text-xs font-bold whitespace-nowrap">
                            {k.code ?? "—"}
                          </span>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <div>
                            <p className="font-medium text-navy-900">{k.name}</p>
                            {k.description && (
                              <p className="text-xs text-navy-400 mt-0.5 line-clamp-1">
                                {k.description}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {proyek ? (
                            <div className="max-w-[200px]">
                              <p className="text-sm text-navy-700 truncate">
                                {proyek.name}
                              </p>
                              <p className="text-xs text-navy-400">{proyek.code}</p>
                            </div>
                          ) : (
                            <span className="text-xs text-navy-400">—</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {k.startDate ? (
                            <span className="text-sm text-navy-600">
                              {new Date(k.startDate).toLocaleDateString("id-ID", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                          ) : (
                            <span className="text-xs text-navy-400">—</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {k.endDate ? (
                            <span className="text-sm text-navy-600">
                              {new Date(k.endDate).toLocaleDateString("id-ID", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                          ) : (
                            <span className="text-xs text-navy-400">—</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 hover:bg-navy-50"
                              onClick={() => openEdit(k)}
                            >
                              <Pencil className="h-3.5 w-3.5 text-navy-400" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                              onClick={() => openDelete(k)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                            {proyek && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                                asChild
                              >
                                <Link href={`/proyek/${proyek.id}?tab=kegiatan`} title="Buka Proyek">
                                  <ExternalLink className="h-3.5 w-3.5 text-navy-400" />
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
              onPageChange={(next) => router.push(buildKegiatanUrl({ q, proyek: proyekFilter, page: next }))}
            />
          )}
        </Card>
      </div>

      {/* Create Dialog */}
      <KegiatanCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        form={form}
        setForm={setForm}
        proyekList={proyekList}
        rkAnggotaList={rkAnggotaList}
        selectedRKAnggotaIds={selectedRKAnggotaIds}
        onSelectProyek={() => setSelectedRKAnggotaIds([])}
        onSelectedRKAnggotaChange={setSelectedRKAnggotaIds}
        onSubmit={handleCreate}
        isPending={createMutation.isPending}
      />

      {/* Edit Dialog */}
      <KegiatanEditDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        editTab={editTab}
        onEditTabChange={setEditTab}
        selectedId={selected?.id}
        form={form}
        setForm={setForm}
        rkAnggotaList={rkAnggotaList}
        selectedRKAnggotaIds={selectedRKAnggotaIds}
        onSelectedRKAnggotaChange={setSelectedRKAnggotaIds}
        isLoadingRKAnggota={isLoadingRKAnggota}
        onSubmit={handleUpdate}
        isPending={updateMutation.isPending}
      />

      {/* Delete Dialog */}
      <KegiatanDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        namaKegiatan={selected?.name}
        onConfirm={handleDelete}
        isPending={deleteMutation.isPending}
      />
    </>
  );
}
