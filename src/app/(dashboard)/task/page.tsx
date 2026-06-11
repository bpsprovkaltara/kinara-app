"use client";


/**
 * Modul: Halaman: /task
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState, useMemo, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import dynamic from "next/dynamic";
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
  Calendar as CalendarIcon,
  Layers,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";

import { StatCard } from "@/presentation/components/shared/stat-card";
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
import { FormSheet } from "@/presentation/components/shared/form-sheet";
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
import type { AktivitasPelaksanaanRow } from "@/presentation/components/task/aktivitas-pelaksanaan-sheet";
import { useTimList } from "@/presentation/hooks/use-tim";
import { useSiklusPenugasan } from "@/presentation/hooks/use-siklus-penugasan";
import {
  FilterChip,
  type FilterChipOption,
} from "@/presentation/components/shared/filter-chip";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";

type ViewMode = "table" | "kanban" | "calendar";
/** Skop pelaksana: semua / tugas saya / tugas anggota */
type AssigneeScope = "all" | "mine" | "members";
const PAGE_LIMIT = 20;

const TaskTableView = dynamic(
  () => import("@/presentation/components/task/task-table-view").then((m) => m.TaskTableView),
);
const TaskKanbanView = dynamic(
  () => import("@/presentation/components/task/task-kanban-view").then((m) => m.TaskKanbanView),
);
const TaskCalendarView = dynamic(
  () => import("@/presentation/components/task/task-calendar-view").then((m) => m.TaskCalendarView),
);
const AktivitasPelaksanaanSheet = dynamic(
  () =>
    import("@/presentation/components/task/aktivitas-pelaksanaan-sheet").then(
      (m) => m.AktivitasPelaksanaanSheet,
    ),
  { ssr: false },
);

const viewModes: { value: ViewMode; label: string; icon: typeof List }[] = [
  { value: "table", label: "Table", icon: List },
  { value: "kanban", label: "Board", icon: Columns3 },
  { value: "calendar", label: "Calendar", icon: CalendarIcon },
];

const STATUS_FILTER_OPTIONS = [
  { value: "TODO", label: "To Do" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "REVIEW", label: "Review" },
  { value: "REVISI", label: "Revisi" },
  { value: "DONE", label: "Selesai" },
  { value: "BLOCKED", label: "Blocked" },
];

const WORKFLOW_ENDPOINT_STATUSES = new Set(["REVIEW", "DONE"]);

const MUTABLE_STATUS_OPTIONS = STATUS_FILTER_OPTIONS.filter(
  (o) => !WORKFLOW_ENDPOINT_STATUSES.has(o.value),
);

function isWorkflowEndpointStatus(status?: string | null): boolean {
  return !!status && WORKFLOW_ENDPOINT_STATUSES.has(status);
}

function getStatusLabel(status: string): string {
  return STATUS_FILTER_OPTIONS.find((o) => o.value === status)?.label ?? status;
}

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

/**
 * Menghasilkan label ringkas untuk item siklus penugasan di dropdown filter.
 * Format: "Mingguan · 1–7 Jun" atau "Bulanan · Jun 2026".
 */
function siklusLabel(s: { jenis: string; startDate: string; endDate: string }): string {
  const jenis = s.jenis === "MINGGUAN" ? "Mingguan" : "Bulanan";
  const start = new Date(s.startDate);
  const end = new Date(s.endDate);
  if (s.jenis === "BULANAN") {
    return `${jenis} · ${start.toLocaleDateString("id-ID", { month: "short", year: "numeric" })}`;
  }
  const fmt = (d: Date) => d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  return `${jenis} · ${fmt(start)}–${fmt(end)}`;
}

function toPelaksanaanRow(task: Record<string, unknown>): AktivitasPelaksanaanRow {
  const due = task.dueDate;
  return {
    id: String(task.id),
    name: String(task.name),
    code: task.code != null ? String(task.code) : undefined,
    status: String(task.status),
    origin: task.origin != null ? String(task.origin) : null,
    approvalStatus:
      task.approvalStatus != null ? String(task.approvalStatus) : null,
    kategoriPekerjaanId:
      task.kategoriPekerjaanId != null ? String(task.kategoriPekerjaanId) : null,
    dueDate:
      due instanceof Date
        ? due.toISOString()
        : due != null
          ? String(due)
          : null,
    description: task.description != null ? String(task.description) : null,
    rentangNilai:
      task.rentangNilai != null ? String(task.rentangNilai) : null,
    dinilaiAt: task.dinilaiAt != null ? String(task.dinilaiAt) : null,
    // Sertakan kegiatanId agar sheet pelaksanaan bisa menampilkan bahan konteks kegiatan
    kegiatanId: task.kegiatanId != null ? String(task.kegiatanId) : null,
  };
}

export default function TaskPage() {
  const { data: session, status: sessionStatus } = useSession();
  const pegawaiId = session?.user?.pegawai?.id;
  const { data: timRes } = useTimList({ limit: 100 }, { enabled: !!pegawaiId });

  const isKetuaTim = useMemo(() => {
    const all = timRes?.data ?? [];
    if (!pegawaiId) return false;
    return all.some((t) =>
      t.anggota?.some((a) => a.pegawai.id === pegawaiId && a.isKetua),
    );
  }, [timRes?.data, pegawaiId]);

  const [activeView, setActiveView] = useState<ViewMode>("table");
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kegiatanFilter, setKegiatanFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  // Filter server-side: tim dan siklus
  const [timFilter, setTimFilter] = useState<string>("all");
  const [siklusFilter, setSiklusFilter] = useState<string>("all");
  // Filter pelaksana — hanya relevan untuk ketua tim
  const [assigneeScope, setAssigneeScope] = useState<AssigneeScope>("all");
  // Mode pengelompokan per tim pada tampilan Tabel dan Kanban
  const [groupByTim, setGroupByTim] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedAktivitas, setSelectedAktivitas] = useState<any>(null);
  const [pelaksanaanAktivitas, setPelaksanaanAktivitas] =
    useState<AktivitasPelaksanaanRow | null>(null);
  const [pelaksanaanOpen, setPelaksanaanOpen] = useState(false);
  const [selectedKegiatanId, setSelectedKegiatanId] = useState<string>("");
  const [createDefaults, setCreateDefaults] = useState<Record<string, unknown>>({});

  // Fetch aktivitas dengan filter server-side tim dan siklus
  const { data: aktivitasRes, isLoading } = useAktivitasList({
    pegawaiId,
    timId: timFilter !== "all" ? timFilter : undefined,
    siklusId: siklusFilter !== "all" ? siklusFilter : undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
    kegiatanId: kegiatanFilter !== "all" ? kegiatanFilter : undefined,
    search: debouncedSearch || undefined,
    page,
    limit: PAGE_LIMIT,
  }, {
    enabled: !!pegawaiId && sessionStatus !== "loading",
  });

  // Fetch daftar siklus untuk tim yang dipilih (hanya aktif bila tim dipilih)
  const { data: siklusRes } = useSiklusPenugasan(
    timFilter !== "all" ? timFilter : undefined,
  );
  const siklusList = useMemo(() => siklusRes?.data ?? [], [siklusRes?.data]);

  const { data: kegiatanRes } = useKegiatanList({ limit: 100 });
  const kegiatanList = useMemo(() => kegiatanRes?.data ?? [], [kegiatanRes?.data]);
  const createMutation = useCreateAktivitas();
  const updateMutation = useUpdateAktivitas();
  const deleteMutation = useDeleteAktivitas();

  const aktivitasList = useMemo(() => aktivitasRes?.data ?? [], [aktivitasRes?.data]);
  const totalAktivitas =
    aktivitasRes?.pagination?.total ?? aktivitasRes?.total ?? aktivitasList.length;
  const totalPages =
    aktivitasRes?.pagination?.totalPages ?? Math.max(1, Math.ceil(totalAktivitas / PAGE_LIMIT));

  // Opsi kegiatan memakai lookup ringan agar filter tetap tersedia meski halaman aktivitas berganti.
  const kegiatanOptions = useMemo(() => {
    return kegiatanList.map((k: any) => ({ id: k.id, code: k.code, name: k.name }));
  }, [kegiatanList]);

  // Daftar tim untuk dropdown filter
  const timList = useMemo(() => timRes?.data ?? [], [timRes?.data]);

  const { data: rkAnggotaRes } = useRKAnggotaList(
    {},
    { enabled: activeView === "kanban" || activeView === "calendar" },
  );
  const rkAnggotaList = useMemo(() => rkAnggotaRes?.data ?? [], [rkAnggotaRes?.data]);

  const filteredList = useMemo(() => {
    let result = aktivitasList;

    // Filter per pelaksana — hanya berlaku ketika pengguna adalah ketua tim
    if (isKetuaTim && assigneeScope !== "all" && pegawaiId) {
      result = result.filter((a: any) => {
        const isMine = a.rkAnggota?.rkAnggota?.anggota?.some(
          (anggota: any) => anggota.pegawai.id === pegawaiId,
        );
        return assigneeScope === "mine" ? isMine : !isMine;
      });
    }

    return result;
  }, [aktivitasList, isKetuaTim, assigneeScope, pegawaiId]);

  useEffect(() => {
    setPage(1);
  }, [
    assigneeScope,
    debouncedSearch,
    kegiatanFilter,
    siklusFilter,
    statusFilter,
    timFilter,
  ]);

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

  const editStatusOptions = useMemo(() => {
    const currentStatus = selectedAktivitas?.status;
    if (!isWorkflowEndpointStatus(currentStatus)) {
      return MUTABLE_STATUS_OPTIONS;
    }
    return [
      { value: currentStatus, label: getStatusLabel(currentStatus) },
      ...MUTABLE_STATUS_OPTIONS,
    ];
  }, [selectedAktivitas?.status]);

  function openCreate(defaults: Record<string, unknown> = {}) {
    const defaultStatus =
      typeof defaults.status === "string" &&
      !isWorkflowEndpointStatus(defaults.status)
        ? defaults.status
        : "TODO";
    setCreateDefaults(defaults);
    createForm.reset({
      status: defaultStatus as any,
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
      output: a.output,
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

  function handlePelaksanaan(task: Record<string, unknown>) {
    setPelaksanaanAktivitas(toPelaksanaanRow(task));
    setPelaksanaanOpen(true);
  }

  async function handleStatusChange(id: string, status: string) {
    if (isWorkflowEndpointStatus(status)) return;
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
      const { status, ...rest } = values;
      const payload = {
        ...rest,
        ...(status && status !== selectedAktivitas.status ? { status } : {}),
      };
      await updateMutation.mutateAsync({ id: selectedAktivitas.id, ...payload });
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
    timFilter !== "all" ||
    siklusFilter !== "all" ||
    assigneeScope !== "all" ||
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
    output?: string;
    jumlahTarget?: number;
  }): Promise<boolean> {
    if (isWorkflowEndpointStatus(payload.status)) return false;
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

          <div className="px-5 py-3 space-y-3">
            {/* Baris atas: pencarian (kiri) + counter hasil + tombol tambah (kanan) */}
            <div className="flex items-center justify-between gap-3">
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
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-sm text-navy-400 whitespace-nowrap">
                  {filteredList.length} dari {totalAktivitas} aktivitas
                </span>
                <Button
                  onClick={() => openCreate()}
                  className="whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Aktivitas
                </Button>
              </div>
            </div>

            {/* Baris kontrol: filter pelaksana (ketua saja) + toggle group by tim */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Segmented filter Semua / Tugas saya / Tugas anggota — hanya untuk ketua tim */}
              {isKetuaTim && (
                <div
                  className="flex items-center rounded-lg border border-warm-200 bg-warm-50 p-0.5 gap-0.5"
                  role="group"
                  aria-label="Filter pelaksana"
                >
                  {(
                    [
                      { value: "all", label: "Semua" },
                      { value: "mine", label: "Tugas saya" },
                      { value: "members", label: "Tugas anggota" },
                    ] as { value: AssigneeScope; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setAssigneeScope(opt.value)}
                      className={cn(
                        "px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap",
                        assigneeScope === opt.value
                          ? "bg-white text-navy-800 shadow-sm"
                          : "text-navy-500 hover:text-navy-700",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Toggle group by tim — tersedia untuk semua peran */}
              {(activeView === "table" || activeView === "kanban") && (
                <button
                  onClick={() => setGroupByTim((v) => !v)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                    groupByTim
                      ? "border-navy-300 bg-navy-50 text-navy-700"
                      : "border-warm-200 bg-warm-50 text-navy-500 hover:text-navy-700",
                  )}
                  aria-pressed={groupByTim}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Group by tim
                </button>
              )}
            </div>

            {/* Baris chip filter */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Filter Tim — server-side, mengontrol tampilan chip Siklus */}
              <FilterChip
                label="Tim"
                searchable
                searchPlaceholder="Cari tim..."
                value={timFilter === "all" ? undefined : timFilter}
                options={timList.map((t: any): FilterChipOption => ({
                  value: t.id,
                  label: t.name,
                }))}
                onChange={(v) => {
                  setTimFilter(v ?? "all");
                  // Reset siklus saat tim berubah agar tidak terjadi filter lintas tim
                  setSiklusFilter("all");
                }}
              />
              {/* Chip Siklus hanya muncul setelah tim dipilih */}
              {timFilter !== "all" && (
                <FilterChip
                  label="Siklus"
                  value={siklusFilter === "all" ? undefined : siklusFilter}
                  options={siklusList.map((s): FilterChipOption => ({
                    value: s.id,
                    label: siklusLabel(s),
                  }))}
                  onChange={(v) => setSiklusFilter(v ?? "all")}
                  emptyText="Belum ada siklus"
                />
              )}
              {/* Filter Kegiatan — opsi dipersempit dari aktivitas hasil filter tim/siklus */}
              <FilterChip
                label="Kegiatan"
                searchable
                searchPlaceholder="Cari kegiatan..."
                value={kegiatanFilter === "all" ? undefined : kegiatanFilter}
                options={kegiatanOptions.map((k): FilterChipOption => ({
                  value: k.id,
                  label: `${k.code} — ${k.name}`,
                }))}
                onChange={(v) => setKegiatanFilter(v ?? "all")}
                disabled={kegiatanOptions.length === 0}
                emptyText="Tidak ada kegiatan"
              />
              {/* Filter Status */}
              <FilterChip
                label="Status"
                value={statusFilter === "all" ? undefined : statusFilter}
                options={STATUS_FILTER_OPTIONS.map((o): FilterChipOption => ({
                  value: o.value,
                  label: o.label,
                }))}
                onChange={(v) => setStatusFilter(v ?? "all")}
              />
              {/* Tombol reset — hanya tampil bila ada filter aktif */}
              {hasFilter && (
                <button
                  onClick={() => {
                    setStatusFilter("all");
                    setKegiatanFilter("all");
                    setTimFilter("all");
                    setSiklusFilter("all");
                    setAssigneeScope("all");
                    setSearchQuery("");
                  }}
                  className="inline-flex items-center gap-1 text-xs text-navy-400 hover:text-red-500 transition-colors whitespace-nowrap"
                >
                  <X className="h-3 w-3" />
                  Reset filter
                </button>
              )}
            </div>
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
            onPelaksanaan={handlePelaksanaan}
            onStatusChange={handleStatusChange}
            onInlineCreate={handleInlineCreate}
            groupByTim={groupByTim}
            currentPegawaiId={pegawaiId}
            showMineBadge={isKetuaTim}
          />
        )}
        {activeView === "kanban" && (
          <TaskKanbanView
            tasks={filteredList}
            rkAnggotaList={rkAnggotaList}
            isLoading={isLoading}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onPelaksanaan={handlePelaksanaan}
            onStatusChange={handleStatusChange}
            onQuickCreate={handleQuickCreate}
            groupByTim={groupByTim}
            currentPegawaiId={pegawaiId}
            showMineBadge={isKetuaTim}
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
        {aktivitasList.length > 0 && (
          <ListPagination
            currentCount={aktivitasList.length}
            itemLabel="aktivitas"
            page={page}
            total={totalAktivitas}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        )}
        <FormSheet
          open={createOpen}
          onOpenChange={setCreateOpen}
          title="Tambah Aktivitas"
          description="Pilih kegiatan dan RK Anggota, lalu isi detail aktivitas."
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                form="create-aktivitas-form"
                disabled={isSubmitting || !selectedKegiatanId}
              >
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Simpan
              </Button>
            </>
          }
        >
            <form
              id="create-aktivitas-form"
              onSubmit={submitCreate}
              className="space-y-4"
            >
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
                          {MUTABLE_STATUS_OPTIONS.map((o) => (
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
                  <Label>Output</Label>
                  <Controller
                    name="output"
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
            </form>
        </FormSheet>

        <FormSheet
          open={editOpen}
          onOpenChange={setEditOpen}
          title="Edit Aktivitas"
          description="Ubah detail aktivitas"
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                form="edit-aktivitas-form"
                disabled={isSubmitting}
              >
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Simpan Perubahan
              </Button>
            </>
          }
        >
            <form
              id="edit-aktivitas-form"
              onSubmit={submitEdit}
              className="space-y-4"
            >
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
                          {editStatusOptions.map((o) => (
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
                  <Label>Output</Label>
                  <Controller
                    name="output"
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
            </form>
        </FormSheet>

        <AktivitasPelaksanaanSheet
          aktivitas={pelaksanaanAktivitas}
          isKetua={isKetuaTim}
          open={pelaksanaanOpen}
          onOpenChange={setPelaksanaanOpen}
        />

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
