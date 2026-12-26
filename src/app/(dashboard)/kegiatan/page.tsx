"use client";


/**
 * Modul: Halaman: /kegiatan
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState, useMemo } from "react";
import {
  Search,
  Loader2,
  ClipboardList,
  ExternalLink,
  X,
  Plus,
  Pencil,
  Trash2,
  Paperclip,
} from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { cn } from "@/shared/utils/cn";
import { MultiSelectCombobox } from "@/presentation/components/shared/multi-select-combobox";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { Button } from "@/presentation/components/registry-ui/button";
import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import { Card } from "@/presentation/components/registry-ui/card";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/presentation/components/registry-ui/tabs";
import { KegiatanBahanPanel } from "@/presentation/components/kegiatan/kegiatan-bahan-panel";
import {
  useKegiatanList,
  useCreateKegiatan,
  useUpdateKegiatan,
  useDeleteKegiatan,
  useAssignRKAnggota,
  useUnassignRKAnggota,
  useKegiatanRKAnggotaList,
} from "@/presentation/hooks/use-kegiatan";
import { useSession } from "next-auth/react";
import { isAuditor } from "@/application/policies/role-policy";
import { useProyekList } from "@/presentation/hooks/use-proyek";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import { useSearchQueryParam } from "@/presentation/hooks/use-search-query-param";

const PAGE_LIMIT = 20;

const EMPTY_FORM = {
  proyekId: "",
  name: "",
  description: "",
  startDate: "",
  endDate: "",
};

export default function KegiatanPage() {
  const { data: session, status: sessionStatus } = useSession();
  const readOnly = sessionStatus === "loading" || isAuditor(session);
  const [searchQuery, setSearchQuery] = useState("");
  // `?q=` dari pencarian global topbar langsung mengisi kotak cari.
  useSearchQueryParam(setSearchQuery);
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);
  const [page, setPage] = useState(1);
  const [proyekFilter, setProyekFilter] = useState<string>("all");

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedRKAnggotaIds, setSelectedRKAnggotaIds] = useState<string[]>([]);
  const [editTab, setEditTab] = useState<"data" | "bahan">("data");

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
  const createMutation = useCreateKegiatan();
  const updateMutation = useUpdateKegiatan();
  const deleteMutation = useDeleteKegiatan();
  const assignRKAnggotaMutation = useAssignRKAnggota();
  const unassignRKAnggotaMutation = useUnassignRKAnggota();

  const kegiatanList = useMemo(() => kegiatanRes?.data ?? [], [kegiatanRes?.data]);
  const proyekList = proyekRes?.data ?? [];
  const totalKegiatan = kegiatanRes?.pagination?.total ?? kegiatanRes?.total ?? kegiatanList.length;
  const totalPages =
    kegiatanRes?.pagination?.totalPages ?? Math.max(1, Math.ceil(totalKegiatan / PAGE_LIMIT));

  const { data: rkAnggotaRes } = useRKAnggotaList(
    { proyekId: form.proyekId },
    { enabled: !!form.proyekId }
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

  const hasFilter = proyekFilter !== "all";

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, proyekFilter]);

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
    } catch {}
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

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Tambah Kegiatan</DialogTitle>
            <DialogDescription>Buat kegiatan baru untuk salah satu proyek.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>Proyek <span className="text-feedback-danger">*</span></Label>
              <Select value={form.proyekId} onValueChange={(v) => {
                setForm((f) => ({ ...f, proyekId: v }));
                setSelectedRKAnggotaIds([]);
              }}>
                <SelectTrigger aria-label="Proyek" className="rounded-xl border-border-subtle mt-1">
                  <SelectValue placeholder="Pilih proyek" />
                </SelectTrigger>
                <SelectContent>
                  {proyekList.map((p: any) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {form.proyekId && (
              <div>
                <Label>RK Anggota</Label>
                <MultiSelectCombobox
                  className="mt-1"
                  options={rkAnggotaList.map((r: any) => ({
                    value: r.id,
                    label: `${r.code} — ${r.name}`,
                  }))}
                  value={selectedRKAnggotaIds}
                  onChange={setSelectedRKAnggotaIds}
                  placeholder="Pilih RK Anggota (opsional)"
                  searchPlaceholder="Cari RK Anggota..."
                  emptyText="Tidak ada RK Anggota ditemukan"
                />
              </div>
            )}
            <div>
              <Label>Nama Kegiatan <span className="text-feedback-danger">*</span></Label>
              <Input
                className="rounded-xl border-border-subtle mt-1"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Nama kegiatan"
              />
            </div>
            <div>
              <Label>Deskripsi</Label>
              <textarea
                rows={2}
                className="w-full px-4 py-2.5 mt-1 rounded-xl border border-border-subtle text-sm text-content-primary placeholder:text-content-tertiary outline-none resize-none focus:border-ring focus:ring-1 focus:ring-ring transition-[color,border-color,box-shadow] duration-fast ease-out"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Deskripsi singkat"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Mulai</Label>
                <Input
                  type="date"
                  className="rounded-xl border-border-subtle mt-1"
                  value={form.startDate}
                  onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                />
              </div>
              <div>
                <Label>Selesai</Label>
                <Input
                  type="date"
                  className="rounded-xl border-border-subtle mt-1"
                  value={form.endDate}
                  onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Batal</Button>
            <Button
              onClick={handleCreate}
              disabled={!form.proyekId || !form.name || createMutation.isPending}
            >
              {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Tambah
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>Edit Kegiatan</DialogTitle>
          </DialogHeader>
          <Tabs value={editTab} onValueChange={(v) => setEditTab(v as "data" | "bahan")}>
            <TabsList className="mb-3">
              <TabsTrigger value="data">Data</TabsTrigger>
              <TabsTrigger value="bahan">
                <Paperclip className="h-3.5 w-3.5 mr-1" />
                Bahan
              </TabsTrigger>
            </TabsList>
            <TabsContent value="data" className="space-y-3 py-0">
            <div>
              <Label>Nama Kegiatan <span className="text-feedback-danger">*</span></Label>
              <Input
                className="rounded-xl border-border-subtle mt-1"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            {form.proyekId && (
              <div>
                <Label>RK Anggota</Label>
                {isLoadingRKAnggota ? (
                  <div className="text-xs text-content-secondary mt-1">Memuat RK Anggota...</div>
                ) : (
                  <MultiSelectCombobox
                    className="mt-1"
                    options={rkAnggotaList.map((r: any) => ({
                      value: r.id,
                      label: `${r.code} — ${r.name}`,
                    }))}
                    value={selectedRKAnggotaIds}
                    onChange={setSelectedRKAnggotaIds}
                    placeholder="Pilih RK Anggota (opsional)"
                    searchPlaceholder="Cari RK Anggota..."
                    emptyText="Tidak ada RK Anggota ditemukan"
                  />
                )}
              </div>
            )}
            <div>
              <Label>Deskripsi</Label>
              <textarea
                rows={2}
                className="w-full px-4 py-2.5 mt-1 rounded-xl border border-border-subtle text-sm text-content-primary placeholder:text-content-tertiary outline-none resize-none focus:border-ring focus:ring-1 focus:ring-ring transition-[color,border-color,box-shadow] duration-fast ease-out"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Mulai</Label>
                <Input
                  type="date"
                  className="rounded-xl border-border-subtle mt-1"
                  value={form.startDate}
                  onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                />
              </div>
              <div>
                <Label>Selesai</Label>
                <Input
                  type="date"
                  className="rounded-xl border-border-subtle mt-1"
                  value={form.endDate}
                  onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                />
              </div>
            </div>
            </TabsContent>
            <TabsContent value="bahan">
              {selected?.id ? <KegiatanBahanPanel kegiatanId={selected.id} /> : null}
            </TabsContent>
          </Tabs>
          {editTab === "data" ? (
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Batal</Button>
            <Button
              onClick={handleUpdate}
              disabled={!form.name || updateMutation.isPending}
            >
              {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
          ) : (
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Tutup</Button>
          </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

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
