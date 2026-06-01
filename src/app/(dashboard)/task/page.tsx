"use client";


/**
 * Modul: Halaman: /task
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState, useMemo, useEffect, useCallback } from "react";
import {
  Plus,
  Search,
  Loader2,
  Activity,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  List,
  Columns3,
  GanttChart,
  Calendar as CalendarIcon,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import { Label } from "@/presentation/components/ui/label";
import { Textarea } from "@/presentation/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { FormError } from "@/presentation/components/ui/form-error";
import {
  useAktivitasList,
  useCreateAktivitas,
  useUpdateAktivitas,
  useDeleteAktivitas,
} from "@/presentation/hooks/use-aktivitas";
import {
  useKegiatanList,
  useKegiatanRKAnggotaList,
} from "@/presentation/hooks/use-kegiatan";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createAktivitasSchema,
  updateAktivitasSchema,
  type CreateAktivitasInput,
  type UpdateAktivitasInput,
} from "@/shared/validations/aktivitas.validation";
import { TaskTableView } from "@/presentation/components/task/task-table-view";
import { TaskKanbanView } from "@/presentation/components/task/task-kanban-view";
import { TaskGanttView } from "@/presentation/components/task/task-gantt-view";
import { TaskCalendarView } from "@/presentation/components/task/task-calendar-view";
import { TaskPenugasanPanel } from "@/presentation/components/task/task-penugasan-panel";

type ViewMode = "table" | "kanban" | "calendar" | "gantt";

const viewModes: { value: ViewMode; label: string; icon: typeof List }[] = [
  { value: "table", label: "Table", icon: List },
  { value: "kanban", label: "Board", icon: Columns3 },
  { value: "calendar", label: "Calendar", icon: CalendarIcon },
  { value: "gantt", label: "Gantt", icon: GanttChart },
];

const STATUS_OPTIONS = [
  { value: "TODO", label: "To Do" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "REVIEW", label: "Review" },
  { value: "REVISI", label: "Revisi" },
  { value: "DONE", label: "Selesai" },
  { value: "BLOCKED", label: "Blocked" },
];

const JENIS_OPTIONS = [
  { value: "LAPORAN", label: "Laporan" },
  { value: "PRESENTASI", label: "Presentasi" },
  { value: "RAPAT_KOORDINASI", label: "Rapat / Koordinasi" },
  { value: "DOKUMEN_ADMINISTRASI", label: "Dokumen / Administrasi" },
  { value: "PENGAWASAN_LAPANGAN", label: "Pengawasan Lapangan" },
];

function KegiatanRKASelector({
  kegiatanId,
  value,
  onChange,
  error,
}: {
  kegiatanId: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  const { data: joinData, isLoading } = useKegiatanRKAnggotaList(kegiatanId);
  const joinList = useMemo(() => joinData?.data ?? [], [joinData?.data]);
  const { data: rkaData } = useRKAnggotaList({}, { enabled: joinList.length > 0 });
  const rkaList = rkaData?.data ?? [];

  useEffect(() => {
    if (!isLoading && joinList.length === 1 && !value) {
      onChange(joinList[0].rkAnggotaId ?? joinList[0].id);
    }
  }, [isLoading, joinList, value, onChange]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 h-9 px-3 text-sm text-navy-400 border rounded-md">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat...
      </div>
    );
  }
  if (joinList.length === 0) {
    return (
      <div className="h-9 px-3 flex items-center text-sm text-navy-400 border rounded-md bg-warm-50">
        Belum ada RK Anggota pada kegiatan ini
      </div>
    );
  }

  return (
    <>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className={cn(error && "border-red-400")}>
          <SelectValue placeholder="Pilih RK Anggota" />
        </SelectTrigger>
        <SelectContent>
          {joinList.map((j: any) => {
            const rka = rkaList.find((r: any) => r.id === j.rkAnggotaId);
            return (
              <SelectItem key={j.id} value={j.rkAnggotaId ?? j.id}>
                {rka ? `${rka.code} — ${rka.name}` : j.id}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
      <FormError message={error} />
    </>
  );
}

export default function TaskPage() {
  const [activeView, setActiveView] = useState<ViewMode>("table");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kegiatanFilter, setKegiatanFilter] = useState<string>("all");

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedAktivitas, setSelectedAktivitas] = useState<any>(null);
  const [selectedKegiatanId, setSelectedKegiatanId] = useState<string>("");
  const [createDefaults, setCreateDefaults] = useState<Record<string, unknown>>({});

  const { data: aktivitasRes, isLoading } = useAktivitasList();
  const { data: kegiatanRes } = useKegiatanList();
  const kegiatanList = useMemo(() => kegiatanRes?.data ?? [], [kegiatanRes?.data]);
  const createMutation = useCreateAktivitas();
  const updateMutation = useUpdateAktivitas();
  const deleteMutation = useDeleteAktivitas();

  const aktivitasList = useMemo(() => aktivitasRes?.data ?? [], [aktivitasRes?.data]);

  const { data: rkAnggotaRes } = useRKAnggotaList({});
  const rkAnggotaList = useMemo(() => rkAnggotaRes?.data ?? [], [rkAnggotaRes?.data]);

  const filteredList = useMemo(() => {
    let result = aktivitasList;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((a: any) => {
        const kegiatan = kegiatanList.find((k: any) => k.id === a.kegiatanId);
        const rk = a.rkAnggota?.rkAnggota;
        return (
          a.name.toLowerCase().includes(q) ||
          a.code?.toLowerCase().includes(q) ||
          a.description?.toLowerCase().includes(q) ||
          kegiatan?.name.toLowerCase().includes(q) ||
          kegiatan?.code.toLowerCase().includes(q) ||
          rk?.name?.toLowerCase().includes(q) ||
          rk?.code?.toLowerCase().includes(q)
        );
      });
    }

    if (statusFilter !== "all") {
      result = result.filter((a: any) => a.status === statusFilter);
    }

    if (kegiatanFilter !== "all") {
      result = result.filter((a: any) => a.kegiatanId === kegiatanFilter);
    }

    return result;
  }, [aktivitasList, searchQuery, statusFilter, kegiatanFilter, kegiatanList]);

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

  const stats = useMemo(() => {
    const all = aktivitasList;
    return {
      todo: all.filter((a: any) => a.status === "TODO").length,
      inProgress: all.filter((a: any) => a.status === "IN_PROGRESS").length,
      done: all.filter((a: any) => a.status === "DONE").length,
      blocked: all.filter((a: any) => a.status === "BLOCKED").length,
    };
  }, [aktivitasList]);

  const createForm = useForm<CreateAktivitasInput>({
    resolver: zodResolver(createAktivitasSchema),
    defaultValues: { status: "TODO", rkAnggotaId: "", name: "" },
  });

  const editForm = useForm<UpdateAktivitasInput>({
    resolver: zodResolver(updateAktivitasSchema),
  });

  function openCreate(defaults: Record<string, unknown> = {}) {
    setCreateDefaults(defaults);
    createForm.reset({
      status: (defaults.status as any) ?? "TODO",
      rkAnggotaId: "",
      name: (defaults.name as string) ?? "",
      dueDate: (defaults.dueDate as string) ?? "",
    });
    setSelectedKegiatanId(kegiatanFilter !== "all" ? kegiatanFilter : "");
    setCreateOpen(true);
  }

  function handleEdit(a: any) {
    setSelectedAktivitas(a);
    editForm.reset({
      name: a.name,
      description: a.description ?? "",
      status: a.status,
      jenisAktivitas: a.jenisAktivitas,
      jumlahTarget: a.jumlahTarget,
      satuanTarget: a.satuanTarget,
      startDate: a.startDate ? a.startDate.slice(0, 10) : "",
      dueDate: a.dueDate ? a.dueDate.slice(0, 10) : "",
    });
    setEditOpen(true);
  }

  function handleDelete(a: any) {
    setSelectedAktivitas(a);
    setDeleteOpen(true);
  }

  async function handleStatusChange(id: string, status: string) {
    await updateMutation.mutateAsync({ id, status: status as any });
  }

  async function handleDateChange(
    id: string,
    updates: { startDate?: string; dueDate?: string },
  ) {
    await updateMutation.mutateAsync({ id, ...updates });
  }

  const submitCreate = createForm.handleSubmit(async (values) => {
    try {
      await createMutation.mutateAsync(values);
      setCreateOpen(false);
      createForm.reset();
    } catch {
      // shown via mutation.isError
    }
  });

  const submitEdit = editForm.handleSubmit(async (values) => {
    if (!selectedAktivitas) return;
    try {
      await updateMutation.mutateAsync({ id: selectedAktivitas.id, ...values });
      setEditOpen(false);
      setSelectedAktivitas(null);
    } catch {
      // shown via mutation.isError
    }
  });

  async function submitDelete() {
    if (!selectedAktivitas) return;
    try {
      await deleteMutation.mutateAsync(selectedAktivitas.id);
      setDeleteOpen(false);
      setSelectedAktivitas(null);
    } catch {
      // shown via mutation.isError
    }
  }

  const isSubmitting =
    createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  const hasFilter =
    statusFilter !== "all" ||
    kegiatanFilter !== "all" ||
    searchQuery.trim().length > 0;

  function handleQuickCreate(defaults: Record<string, unknown>) {
    openCreate(defaults);
  }

  async function handleInlineCreate(payload: {
    name: string;
    rkAnggotaId: string;
    kegiatanId?: string;
    status: string;
    startDate?: string;
    jumlahTarget?: number;
  }): Promise<boolean> {
    try {
      await createMutation.mutateAsync(payload as any);
      return true;
    } catch {
      return false;
    }
  }

  return (
    <>
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="To Do"
            value={stats.todo}
            icon={Clock}
            iconColor="text-gray-500"
            iconBgColor="bg-gray-50"
          />
          <StatCard
            title="In Progress"
            value={stats.inProgress}
            icon={Activity}
            iconColor="text-blue-500"
            iconBgColor="bg-blue-50"
          />
          <StatCard
            title="Selesai"
            value={stats.done}
            icon={CheckCircle2}
            iconColor="text-emerald-500"
            iconBgColor="bg-emerald-50"
          />
          <StatCard
            title="Blocked"
            value={stats.blocked}
            icon={AlertCircle}
            iconColor="text-red-500"
            iconBgColor="bg-red-50"
          />
        </div>

        <TaskPenugasanPanel aktivitasList={aktivitasList} />

        {/* Toolbar */}
        <Card
          className="overflow-hidden"
          role="toolbar"
          aria-label="Toolbar aktivitas"
        >
          <div
            className="flex items-center gap-1 px-5 pt-4 pb-0"
            role="tablist"
            aria-label="Tampilan aktivitas"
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

          <div className="border-t border-warm-200" />

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-3">
            <div className="relative w-full sm:w-[220px] shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari aktivitas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 border-warm-200 rounded-lg"
                aria-label="Cari aktivitas"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger
                  className={cn(
                    "w-full sm:w-[180px] h-9 border-warm-200 rounded-lg transition-colors",
                    statusFilter !== "all" && "border-navy-400 bg-navy-50",
                  )}
                >
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  {STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={kegiatanFilter} onValueChange={setKegiatanFilter}>
                <SelectTrigger
                  className={cn(
                    "w-full sm:w-[190px] h-9 border-warm-200 rounded-lg transition-colors",
                    kegiatanFilter !== "all" && "border-navy-400 bg-navy-50",
                  )}
                >
                  <SelectValue placeholder="Semua Kegiatan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Kegiatan</SelectItem>
                  {kegiatanList.map((k: any) => (
                    <SelectItem key={k.id} value={k.id}>
                      {k.code} — {k.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {hasFilter && (
                <button
                  onClick={() => {
                    setStatusFilter("all");
                    setKegiatanFilter("all");
                    setSearchQuery("");
                  }}
                  className="inline-flex items-center gap-1 text-xs text-navy-400 hover:text-red-500 transition-colors whitespace-nowrap"
                >
                  <X className="h-3 w-3" />
                  Reset filter
                </button>
              )}
            </div>
            <Button
              onClick={() => openCreate()}
              className="whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Tambah Aktivitas
            </Button>
          </div>
        </Card>

        {/* Views */}
        {activeView === "table" && (
          <TaskTableView
            tasks={filteredList}
            isLoading={isLoading}
            total={aktivitasList.length}
            kegiatanList={kegiatanList}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onStatusChange={handleStatusChange}
            onInlineCreate={handleInlineCreate}
          />
        )}
        {activeView === "kanban" && (
          <TaskKanbanView
            tasks={filteredList}
            rkAnggotaList={rkAnggotaList}
            isLoading={isLoading}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onStatusChange={handleStatusChange}
            onQuickCreate={handleQuickCreate}
          />
        )}
        {activeView === "calendar" && (
          <TaskCalendarView
            tasks={filteredList}
            rkAnggotaList={rkAnggotaList}
            isLoading={isLoading}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onDateChange={handleDateChange}
            onQuickCreate={handleQuickCreate}
          />
        )}
        {activeView === "gantt" && (
          <TaskGanttView
            tasks={filteredList}
            rkAnggotaList={rkAnggotaList}
            isLoading={isLoading}
            kegiatanList={kegiatanList}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onDateChange={handleDateChange}
            onInlineCreate={handleInlineCreate}
          />
        )}

        {/* Create Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Tambah Aktivitas</DialogTitle>
              <DialogDescription>
                Pilih kegiatan dan RK Anggota, lalu isi detail aktivitas.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submitCreate} className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>
                  Kegiatan <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={selectedKegiatanId}
                  onValueChange={(v) => {
                    setSelectedKegiatanId(v);
                    createForm.setValue("rkAnggotaId", "");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih Kegiatan" />
                  </SelectTrigger>
                  <SelectContent>
                    {kegiatanList.map((k: any) => (
                      <SelectItem key={k.id} value={k.id}>
                        {k.code} — {k.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedKegiatanId && (
                <div className="space-y-2">
                  <Label>
                    RK Anggota <span className="text-red-500">*</span>
                  </Label>
                  <Controller
                    name="rkAnggotaId"
                    control={createForm.control}
                    render={({ field }: { field: any }) => (
                      <KegiatanRKASelector
                        kegiatanId={selectedKegiatanId}
                        value={field.value}
                        onChange={field.onChange}
                        error={
                          createForm.formState.errors.rkAnggotaId?.message
                        }
                      />
                    )}
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label>
                  Nama Aktivitas <span className="text-red-500">*</span>
                </Label>
                <Input
                  {...createForm.register("name")}
                  placeholder="Nama aktivitas"
                  className={cn(
                    createForm.formState.errors.name && "border-red-400",
                  )}
                />
                <FormError message={createForm.formState.errors.name?.message} />
              </div>

              <div className="space-y-2">
                <Label>Deskripsi</Label>
                <Textarea
                  {...createForm.register("description")}
                  placeholder="Opsional"
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Controller
                    name="status"
                    control={createForm.control}
                    render={({ field }: { field: any }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tenggat</Label>
                  <Input type="date" {...createForm.register("dueDate")} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Jenis Aktivitas</Label>
                  <Controller
                    name="jenisAktivitas"
                    control={createForm.control}
                    render={({ field }: { field: any }) => (
                      <Select
                        value={field.value ?? "none"}
                        onValueChange={(v) =>
                          field.onChange(v === "none" ? undefined : v)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="— Pilih —" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">— Tidak ada —</SelectItem>
                          {JENIS_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Jumlah Target</Label>
                  <Input
                    type="number"
                    min={0}
                    {...createForm.register("jumlahTarget")}
                    placeholder="0"
                  />
                </div>
              </div>

              {createMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal membuat aktivitas. Pastikan RK Anggota sudah dipilih.
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || !selectedKegiatanId}
                >
                  {isSubmitting && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  Simpan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Edit Aktivitas</DialogTitle>
              <DialogDescription>Ubah detail aktivitas</DialogDescription>
            </DialogHeader>
            <form onSubmit={submitEdit} className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>
                  Nama Aktivitas <span className="text-red-500">*</span>
                </Label>
                <Input
                  {...editForm.register("name")}
                  className={cn(editForm.formState.errors.name && "border-red-400")}
                />
                <FormError message={editForm.formState.errors.name?.message} />
              </div>

              <div className="space-y-2">
                <Label>Deskripsi</Label>
                <Textarea {...editForm.register("description")} rows={2} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Controller
                    name="status"
                    control={editForm.control}
                    render={({ field }: { field: any }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Jenis Aktivitas</Label>
                  <Controller
                    name="jenisAktivitas"
                    control={editForm.control}
                    render={({ field }: { field: any }) => (
                      <Select
                        value={field.value ?? "none"}
                        onValueChange={(v) =>
                          field.onChange(v === "none" ? null : v)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="— Pilih —" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">— Tidak ada —</SelectItem>
                          {JENIS_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Mulai</Label>
                  <Input type="date" {...editForm.register("startDate")} />
                </div>
                <div className="space-y-2">
                  <Label>Tenggat</Label>
                  <Input type="date" {...editForm.register("dueDate")} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Jumlah Target</Label>
                  <Input
                    type="number"
                    min={0}
                    {...editForm.register("jumlahTarget", {
                      setValueAs: (v: string) => (v === '' ? null : Number(v)),
                    })}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Satuan Target</Label>
                  <Controller
                    name="satuanTarget"
                    control={editForm.control}
                    render={({ field }: { field: any }) => (
                      <Select
                        value={field.value ?? "none"}
                        onValueChange={(v) =>
                          field.onChange(v === "none" ? null : v)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="— Pilih —" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">— Tidak ada —</SelectItem>
                          {["DOKUMEN", "KEGIATAN", "LAPORAN", "ORANG"].map((s) => (
                            <SelectItem key={s} value={s}>
                              {s.charAt(0) + s.slice(1).toLowerCase()}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>

              {updateMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal mengubah aktivitas. Silakan coba lagi.
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  Simpan Perubahan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Dialog */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Hapus Aktivitas</DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin menghapus aktivitas &quot;
                {selectedAktivitas?.name}&quot;? Tindakan ini tidak dapat
                dibatalkan.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setDeleteOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={submitDelete}
                disabled={isSubmitting}
              >
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Hapus
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
