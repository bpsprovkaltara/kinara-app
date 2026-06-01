"use client";


/**
 * Modul: Halaman: /proyek
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState, useMemo, useCallback, useEffect } from "react";
import Link from "next/link";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateProyekSchema, UpdateProyekSchema, type CreateProyekInput, type UpdateProyekInput } from "@/shared/validations/proyek.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import {
  Search,
  Plus,
  Pencil,
  FolderKanban,
  Loader2,
  Calendar,
  X,
  List,
  Columns3,
  GanttChart,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/shared/utils/cn";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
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
  useProyekList,
  useCreateProyek,
  useUpdateProyek,
  useDeleteProyek,
  type Proyek,
} from "@/presentation/hooks/use-proyek";
import { useRKKetuaList } from "@/presentation/hooks/use-rk-ketua";
import { usePegawaiList } from "@/presentation/hooks/use-pegawai";
import { useAnggotaTimList } from "@/presentation/hooks/use-tim";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";

import { ProyekTableView } from "@/presentation/components/proyek/proyek-table-view";
import { ProyekKanbanView } from "@/presentation/components/proyek/proyek-kanban-view";
import { ProyekCalendarView } from "@/presentation/components/proyek/proyek-calendar-view";
import { ProyekGanttView } from "@/presentation/components/proyek/proyek-gantt-view";

type CreateFormValues = CreateProyekInput;
type UpdateFormValues = UpdateProyekInput;

type ViewMode = "table" | "kanban" | "calendar" | "gantt";

const EMPTY_LIST: [] = [];
const PAGE_LIMIT = 20;

const viewModes: { value: ViewMode; label: string; icon: typeof List }[] = [
  { value: "table", label: "Table", icon: List },
  { value: "kanban", label: "Board", icon: Columns3 },
  { value: "calendar", label: "Calendar", icon: Calendar },
  { value: "gantt", label: "Gantt", icon: GanttChart },
];

// --- Page Component ---

export default function ProyekPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [activeView, setActiveView] = useState<ViewMode>("table");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedProyek, setSelectedProyek] = useState<Proyek | null>(null);
  const debouncedSearchQuery = useDebouncedValue(searchQuery.trim(), 300);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearchQuery, filterStatus]);

  const createForm = useForm<CreateFormValues>({
    resolver: zodResolver(CreateProyekSchema),
    defaultValues: { status: "DRAFT" },
  });

  const editForm = useForm<UpdateFormValues>({
    resolver: zodResolver(UpdateProyekSchema),
  });

  // Queries
  const listFilters = useMemo(
    () => ({
      ...(debouncedSearchQuery ? { search: debouncedSearchQuery } : {}),
      ...(filterStatus !== "all" ? { status: filterStatus } : {}),
      page: String(page),
      limit: String(PAGE_LIMIT),
    }),
    [debouncedSearchQuery, filterStatus, page],
  );

  const { data: proyekRes, isLoading, isError } = useProyekList(listFilters);
  const { data: statsProyekRes } = useProyekList({ limit: "100" });
  const { data: rkKetuaRes } = useRKKetuaList();
  const { data: pegawaiRes } = usePegawaiList();

  // Mutations
  const createMutation = useCreateProyek();
  const updateMutation = useUpdateProyek();
  const deleteMutation = useDeleteProyek();

  // Data
  const proyekList = useMemo(() => proyekRes?.data ?? [], [proyekRes?.data]);
  const statsProyekList = useMemo(() => statsProyekRes?.data ?? [], [statsProyekRes?.data]);
  const totalProyek = proyekRes?.total ?? proyekList.length;
  const totalPages = proyekRes?.pagination?.totalPages ?? Math.max(1, Math.ceil(totalProyek / PAGE_LIMIT));
  const rkKetuaList = useMemo(() => rkKetuaRes?.data ?? EMPTY_LIST, [rkKetuaRes?.data]);
  const pegawaiList = useMemo(() => pegawaiRes?.data ?? EMPTY_LIST, [pegawaiRes?.data]);

  // --- Create Form Dynamic PIC List ---
  const createRkKetuaId = createForm.watch("rkKetuaId");
  const createRkKetua = useMemo(() => rkKetuaList.find((r) => r.id === createRkKetuaId), [rkKetuaList, createRkKetuaId]);
  const createTimId = createRkKetua?.timId || "";
  const { data: createAnggotaRes } = useAnggotaTimList(createTimId);
  const createAnggotaList = useMemo(() => createAnggotaRes?.data ?? EMPTY_LIST, [createAnggotaRes?.data]);

  const createPicList = useMemo(() => {
    if (!createTimId) return [];
    return createAnggotaList.map((a: any) => ({
      id: a.pegawai?.id || a.pegawaiId,
      namaLengkap: a.pegawai?.namaLengkap || "?",
      jabatan: a.pegawai?.jabatan || "",
    }));
  }, [createTimId, createAnggotaList]);

  // Reset picId when filtered list changes and current picId is no longer valid
  useEffect(() => {
    const currentPicId = createForm.getValues("picId");
    if (currentPicId && !createPicList.some((p) => p.id === currentPicId)) {
      createForm.setValue("picId", "");
    }
  }, [createPicList, createForm]);

  // --- Edit Form Dynamic PIC List ---
  const editTimId = selectedProyek?.rkKetua?.tim?.id || "";
  const { data: editAnggotaRes } = useAnggotaTimList(editTimId);
  const editAnggotaList = useMemo(() => editAnggotaRes?.data ?? EMPTY_LIST, [editAnggotaRes?.data]);

  const editPicList = useMemo(() => {
    if (!editTimId) return pegawaiList;
    return editAnggotaList.map((a: any) => ({
      id: a.pegawai?.id || a.pegawaiId,
      namaLengkap: a.pegawai?.namaLengkap || "?",
      jabatan: a.pegawai?.jabatan || "",
    }));
  }, [editTimId, editAnggotaList, pegawaiList]);

  // Stats
  const stats = useMemo(() => {
    const total = statsProyekList.length;
    const berjalan = statsProyekList.filter((p) => p.status === "BERJALAN").length;
    const draft = statsProyekList.filter((p) => p.status === "DRAFT").length;
    const selesai = statsProyekList.filter((p) => p.status === "SELESAI").length;
    return { total, berjalan, draft, selesai };
  }, [statsProyekList]);

  const handleViewTabKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const currentIndex = viewModes.findIndex((m) => m.value === activeView);
      let nextIndex = -1;

      if (e.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % viewModes.length;
      } else if (e.key === "ArrowLeft") {
        nextIndex = (currentIndex - 1 + viewModes.length) % viewModes.length;
      } else if (e.key === "Home") {
        nextIndex = 0;
      } else if (e.key === "End") {
        nextIndex = viewModes.length - 1;
      }

      if (nextIndex >= 0) {
        e.preventDefault();
        setActiveView(viewModes[nextIndex].value);
        const buttons =
          e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
        buttons[nextIndex]?.focus();
      }
    },
    [activeView],
  );

  const handleCreate = createForm.handleSubmit(async (values) => {
    try {
      await createMutation.mutateAsync({
        ...values,
        description: values.description || undefined,
        startDate: values.startDate ? format(new Date(values.startDate), "yyyy-MM-dd") : undefined,
        endDate: values.endDate ? format(new Date(values.endDate), "yyyy-MM-dd") : undefined,
      } as any);
      setCreateOpen(false);
      createForm.reset();
    } catch {
      // Error handled by mutation state
    }
  });

  function openEdit(proyek: Proyek) {
    setSelectedProyek(proyek);
    editForm.reset({
      name: proyek.name,
      description: proyek.description || "",
      picId: proyek.picId,
      status: proyek.status as UpdateFormValues["status"],
      startDate: (proyek.startDate ? proyek.startDate.split("T")[0] : "") as any,
      endDate: (proyek.endDate ? proyek.endDate.split("T")[0] : "") as any,
    });
    setEditOpen(true);
  }

  const handleUpdate = editForm.handleSubmit(async (values) => {
    if (!selectedProyek) return;
    try {
      await updateMutation.mutateAsync({
        id: selectedProyek.id,
        ...values,
        description: values.description || undefined,
        startDate: values.startDate ? format(new Date(values.startDate), "yyyy-MM-dd") : undefined,
        endDate: values.endDate ? format(new Date(values.endDate), "yyyy-MM-dd") : undefined,
      } as any);
      setEditOpen(false);
      setSelectedProyek(null);
    } catch {
      // Error handled by mutation state
    }
  });

  // --- Delete ---
  function openDelete(proyek: Proyek) {
    setSelectedProyek(proyek);
    setDeleteOpen(true);
  }

  async function handleDelete() {
    if (!selectedProyek) return;
    try {
      await deleteMutation.mutateAsync(selectedProyek.id);
      setDeleteOpen(false);
      setSelectedProyek(null);
    } catch {
      // Error handled by mutation state
    }
  }

  // --- View Handlers ---
  async function handleStatusChange(proyekId: string, newStatus: string) {
    await updateMutation.mutateAsync({ id: proyekId, status: newStatus });
  }

  async function handleDateChange(
    proyekId: string,
    updates: { startDate?: string; endDate?: string },
  ) {
    await updateMutation.mutateAsync({ id: proyekId, ...updates });
  }

  function handleQuickCreate(defaults: Record<string, unknown>) {
    createForm.reset({
      status: "DRAFT",
      ...(defaults as Partial<CreateFormValues>),
    });
    setCreateOpen(true);
  }

  return (
    <>
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Proyek"
            value={stats.total}
            icon={FolderKanban}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
          />
          <StatCard
            title="Berjalan"
            value={stats.berjalan}
            icon={Loader2}
            iconBgColor="bg-sky-50"
            iconColor="text-sky-700"
          />
          <StatCard
            title="Draft"
            value={stats.draft}
            icon={Pencil}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-700"
          />
          <StatCard
            title="Selesai"
            value={stats.selesai}
            icon={Calendar}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
          />
        </div>

        {/* Toolbar */}
        <Card
          className="overflow-hidden"
          role="toolbar"
          aria-label="Toolbar proyek"
        >
          {/* View mode tabs */}
          <div
            className="flex items-center gap-1 px-5 pt-4 pb-0"
            role="tablist"
            aria-label="Tampilan proyek"
            onKeyDown={handleViewTabKeyDown}
          >
            <TooltipProvider delayDuration={300}>
              {viewModes.map((mode) => {
                const Icon = mode.icon;
                const isActive = activeView === mode.value;
                return (
                  <Tooltip key={mode.value}>
                    <TooltipTrigger asChild>
                      <button
                        role="tab"
                        aria-selected={isActive}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => setActiveView(mode.value)}
                        className={`relative flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-1 rounded-t-md ${isActive
                          ? "text-navy-900"
                          : "text-navy-400 hover:text-navy-600"
                          }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="hidden sm:inline">{mode.label}</span>
                        {isActive && (
                          <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-navy-800 rounded-full" />
                        )}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="sm:hidden">
                      {mode.label}
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </TooltipProvider>
          </div>

          {/* Separator */}
          <div className="border-t border-warm-200" />

          {/* Search + Filters + Action */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-3">
            <div className="relative w-full sm:w-[220px] shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari proyek..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 border-warm-200 rounded-lg"
                aria-label="Cari proyek"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger
                  className={cn(
                    "w-full sm:w-[180px] h-9 border-warm-200 rounded-lg transition-colors",
                    filterStatus !== "all" && "border-navy-400 bg-navy-50",
                  )}
                >
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="BERJALAN">Berjalan</SelectItem>
                  <SelectItem value="SELESAI">Selesai</SelectItem>
                  <SelectItem value="DIBATALKAN">Dibatalkan</SelectItem>
                </SelectContent>
              </Select>
              {filterStatus !== "all" && (
                <button
                  onClick={() => setFilterStatus("all")}
                  className="inline-flex items-center gap-1 text-xs text-navy-400 hover:text-red-500 transition-colors whitespace-nowrap"
                >
                  <X className="h-3 w-3" />
                  Reset filter
                </button>
              )}
            </div>
            <Button
              onClick={() => {
                createForm.reset();
                setCreateOpen(true);
              }}
              className="whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Tambah Proyek
            </Button>
          </div>
        </Card>

        {/* Views */}
        {activeView === "table" && (
          <ProyekTableView
            proyekList={proyekList}
            isLoading={isLoading}
            total={totalProyek}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            onEdit={openEdit}
            onDelete={openDelete}
            onStatusChange={handleStatusChange}
          />
        )}

        {activeView === "kanban" && (
          <ProyekKanbanView
            proyekList={proyekList}
            isLoading={isLoading}
            onEdit={openEdit}
            onDelete={openDelete}
            onStatusChange={handleStatusChange}
          />
        )}

        {activeView === "calendar" && (
          <ProyekCalendarView
            proyekList={proyekList}
            isLoading={isLoading}
            onEdit={openEdit}
            onDelete={openDelete}
            onDateChange={handleDateChange}
            onQuickCreate={handleQuickCreate}
          />
        )}

        {activeView === "gantt" && (
          <ProyekGanttView
            proyekList={proyekList}
            isLoading={isLoading}
            onEdit={openEdit}
            onDelete={openDelete}
            onDateChange={handleDateChange}
          />
        )}

        {activeView !== "table" && proyekList.length > 0 && (
          <Card className="border-warm-200">
            <ListPagination
              currentCount={proyekList.length}
              itemLabel="proyek"
              page={page}
              total={totalProyek}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </Card>
        )}

        {/* ==================== CREATE DIALOG ==================== */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Tambah Proyek Baru</DialogTitle>
              <DialogDescription>
                Buat proyek baru di bawah RK Ketua yang dipilih.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Kode Proyek{" "}
                    <span className="text-navy-400">(opsional)</span>
                  </Label>
                  <Input
                    placeholder="Auto-generated (misal: PRY-01)"
                    {...createForm.register("code")}
                    onChange={(e) => {
                      const value = e.target.value.toUpperCase();
                      createForm.setValue("code", value);
                    }}
                    className={cn("rounded-xl border-warm-200", createForm.formState.errors.code && "border-red-400")}
                  />
                  <FormError message={createForm.formState.errors.code?.message} />
                  {!createForm.formState.errors.code && (
                    <p className="text-xs text-navy-400 mt-1">
                      Kosongkan untuk generate otomatis
                    </p>
                  )}
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Status</Label>
                  <Controller
                    name="status"
                    control={createForm.control}
                    render={({ field }) => (
                      <Select
                        value={field.value || "DRAFT"}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger className="rounded-xl border-warm-200">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="DRAFT">Draft</SelectItem>
                          <SelectItem value="BERJALAN">Berjalan</SelectItem>
                          <SelectItem value="SELESAI">Selesai</SelectItem>
                          <SelectItem value="DIBATALKAN">Dibatalkan</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={createForm.formState.errors.status?.message} />
                </div>
              </div>

              <div>
                <Label className="text-navy-700 mb-1.5">Nama Proyek</Label>
                <Input
                  placeholder="Nama proyek"
                  {...createForm.register("name")}
                  className={cn("rounded-xl border-warm-200", createForm.formState.errors.name && "border-red-400")}
                />
                <FormError message={createForm.formState.errors.name?.message} />
              </div>

              <div>
                <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
                <textarea
                  rows={3}
                  placeholder="Deskripsi singkat proyek"
                  {...createForm.register("description")}
                  className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
                />
                <FormError message={createForm.formState.errors.description?.message} />
              </div>

              <div>
                <Label className="text-navy-700 mb-1.5">RK Ketua</Label>
                <Controller
                  name="rkKetuaId"
                  control={createForm.control}
                  render={({ field }) => (
                    <Select
                      value={field.value || ""}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className={cn("rounded-xl border-warm-200", createForm.formState.errors.rkKetuaId && "border-red-400")}>
                        <SelectValue placeholder="Pilih RK Ketua" />
                      </SelectTrigger>
                      <SelectContent>
                        {rkKetuaList.map((rk) => (
                          <SelectItem key={rk.id} value={rk.id}>
                            {rk.code} - {rk.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FormError message={createForm.formState.errors.rkKetuaId?.message} />
              </div>

              <div>
                <Label className="text-navy-700 mb-1.5">
                  PIC (Penanggung Jawab)
                </Label>
                <Controller
                  name="picId"
                  control={createForm.control}
                  render={({ field }) => (
                    <Select
                      value={field.value || ""}
                      onValueChange={field.onChange}
                      disabled={!createRkKetuaId}
                    >
                      <SelectTrigger className={cn("rounded-xl border-warm-200", createForm.formState.errors.picId && "border-red-400")}>
                        <SelectValue placeholder={createRkKetuaId ? "Pilih Pegawai" : "Pilih RK Ketua terlebih dahulu"} />
                      </SelectTrigger>
                      <SelectContent>
                        {createPicList.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.namaLengkap} - {p.jabatan}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FormError message={createForm.formState.errors.picId?.message} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Tanggal Mulai</Label>
                  <Controller
                    name="startDate"
                    control={createForm.control}
                    render={({ field }) => (
                      <DatePicker
                        date={field.value ? new Date(field.value as any) : undefined}
                        onSelect={(date) =>
                          field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                        }
                        className={cn("rounded-xl border-warm-200", createForm.formState.errors.startDate && "border-red-400")}
                      />
                    )}
                  />
                  <FormError message={createForm.formState.errors.startDate?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Tanggal Selesai
                  </Label>
                  <Controller
                    name="endDate"
                    control={createForm.control}
                    render={({ field }) => (
                      <DatePicker
                        date={field.value ? new Date(field.value as any) : undefined}
                        onSelect={(date) =>
                          field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                        }
                        className={cn("rounded-xl border-warm-200", createForm.formState.errors.endDate && "border-red-400")}
                      />
                    )}
                  />
                  <FormError message={createForm.formState.errors.endDate?.message} />
                </div>
              </div>

              {createMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal membuat proyek. Silakan coba lagi.
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setCreateOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    "Simpan Proyek"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* ==================== EDIT DIALOG ==================== */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Edit Proyek</DialogTitle>
              <DialogDescription>
                Ubah informasi proyek {selectedProyek?.code}.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleUpdate} className="space-y-4 py-2">
              <div>
                <Label className="text-navy-700 mb-1.5">Nama Proyek</Label>
                <Input
                  placeholder="Nama proyek"
                  {...editForm.register("name")}
                  className={cn("rounded-xl border-warm-200", editForm.formState.errors.name && "border-red-400")}
                />
                <FormError message={editForm.formState.errors.name?.message} />
              </div>

              <div>
                <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
                <textarea
                  rows={3}
                  placeholder="Deskripsi singkat proyek"
                  {...editForm.register("description")}
                  className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
                />
                <FormError message={editForm.formState.errors.description?.message} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Status</Label>
                  <Controller
                    name="status"
                    control={editForm.control}
                    render={({ field }) => (
                      <Select
                        value={field.value || ""}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger className="rounded-xl border-warm-200">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="DRAFT">Draft</SelectItem>
                          <SelectItem value="BERJALAN">Berjalan</SelectItem>
                          <SelectItem value="SELESAI">Selesai</SelectItem>
                          <SelectItem value="DIBATALKAN">Dibatalkan</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={editForm.formState.errors.status?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">PIC</Label>
                  <Controller
                    name="picId"
                    control={editForm.control}
                    render={({ field }) => (
                      <Select
                        value={field.value || ""}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger className="rounded-xl border-warm-200">
                          <SelectValue placeholder="Pilih Pegawai" />
                        </SelectTrigger>
                        <SelectContent>
                          {editPicList.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.namaLengkap} - {p.jabatan}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={editForm.formState.errors.picId?.message} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Tanggal Mulai</Label>
                  <Controller
                    name="startDate"
                    control={editForm.control}
                    render={({ field }) => (
                      <DatePicker
                        date={field.value ? new Date(field.value as any) : undefined}
                        onSelect={(date) =>
                          field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                        }
                        className={cn("rounded-xl border-warm-200", editForm.formState.errors.startDate && "border-red-400")}
                      />
                    )}
                  />
                  <FormError message={editForm.formState.errors.startDate?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Tanggal Selesai
                  </Label>
                  <Controller
                    name="endDate"
                    control={editForm.control}
                    render={({ field }) => (
                      <DatePicker
                        date={field.value ? new Date(field.value as any) : undefined}
                        onSelect={(date) =>
                          field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                        }
                        className={cn("rounded-xl border-warm-200", editForm.formState.errors.endDate && "border-red-400")}
                      />
                    )}
                  />
                  <FormError message={editForm.formState.errors.endDate?.message} />
                </div>
              </div>

              {updateMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal mengubah proyek. Silakan coba lagi.
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    "Simpan Perubahan"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* ==================== DELETE DIALOG ==================== */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-red-600">Hapus Proyek</DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin menghapus proyek{" "}
                <strong>{selectedProyek?.name}</strong>? Tindakan ini tidak
                dapat dibatalkan.
              </DialogDescription>
            </DialogHeader>
            {deleteMutation.isError && (
              <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                Gagal menghapus proyek. Silakan coba lagi.
              </p>
            )}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  "Hapus Proyek"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
