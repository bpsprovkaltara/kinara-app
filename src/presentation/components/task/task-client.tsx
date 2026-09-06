"use client";

/**
 * Modul: Komponen Klien: /task
 * Tanggung jawab: Interaksi halaman aktivitas — filter/view/page via
 * searchParams URL (data diresolve Server Component, migrasi 016 Task 7),
 * state UI lokal (assigneeScope, groupByTim, modal), form create/edit/delete
 * via React Hook Form + mutasi React Query dengan router.refresh() saat sukses.
 */

import { useState, useMemo, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createAktivitasSchema,
  updateAktivitasSchema,
  type CreateAktivitasInput,
  type UpdateAktivitasInput,
} from "@/shared/validations/aktivitas.validation";
import {
  useCreateAktivitas,
  useUpdateAktivitas,
  useDeleteAktivitas,
} from "@/presentation/hooks/use-aktivitas";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import type { AktivitasPelaksanaanRow } from "@/presentation/components/task/aktivitas-pelaksanaan-sheet";
import { TaskStatsCards } from "@/presentation/components/task/task-stats-cards";
import { TaskToolbar } from "@/presentation/components/task/task-toolbar";
import { TaskCreateSheet } from "@/presentation/components/task/task-create-sheet";
import { TaskEditSheet } from "@/presentation/components/task/task-edit-sheet";
import { TaskDeleteDialog } from "@/presentation/components/task/task-delete-dialog";
import type { z } from "zod";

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

const viewModes: { value: ViewMode; label: string }[] = [
  { value: "table", label: "Table" },
  { value: "kanban", label: "Board" },
  { value: "calendar", label: "Calendar" },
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

/** Bentuk URL /task — parameter kosong dihilangkan; page hanya muncul bila > 1. */
function buildTaskUrl(overrides: {
  view?: ViewMode;
  q?: string;
  status?: string;
  kegiatan?: string;
  tim?: string;
  siklus?: string;
  page?: number;
}): string {
  const p = new URLSearchParams();
  if (overrides.view && overrides.view !== "table") p.set("view", overrides.view);
  if (overrides.q) p.set("q", overrides.q);
  if (overrides.status) p.set("status", overrides.status);
  if (overrides.kegiatan) p.set("kegiatan", overrides.kegiatan);
  if (overrides.tim) p.set("tim", overrides.tim);
  if (overrides.siklus) p.set("siklus", overrides.siklus);
  if (overrides.page && overrides.page > 1) p.set("page", String(overrides.page));
  const qs = p.toString();
  return qs ? `/task?${qs}` : "/task";
}

export interface TaskClientProps {
  view: ViewMode;
  q: string;
  /** "" berarti semua (paritas "all" lama). */
  status: string;
  kegiatan: string;
  tim: string;
  siklus: string;
  page: number;
  /** Shape mengikuti DTO route /api/v1/aktivitas (toAktivitasListItemDto). */
  aktivitasList: any[];
  total: number;
  totalPages: number;
  timList: any[];
  kegiatanList: any[];
  siklusList: any[];
  rkAnggotaList: any[];
  pegawaiId?: string;
  isKetuaTim: boolean;
}

export function TaskClient({
  view,
  q,
  status,
  kegiatan,
  tim,
  siklus,
  page,
  aktivitasList,
  total,
  totalPages,
  timList,
  kegiatanList,
  siklusList,
  rkAnggotaList,
  pegawaiId,
  isKetuaTim,
}: TaskClientProps) {
  const router = useRouter();

  const [activeView, setActiveView] = useState<ViewMode>(view);
  useEffect(() => {
    setActiveView(view);
  }, [view]);

  const [searchQuery, setSearchQuery] = useState(q);
  useEffect(() => {
    setSearchQuery(q);
  }, [q]);
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);
  useEffect(() => {
    if (debouncedSearch === q) return;
    router.push(
      buildTaskUrl({
        view: activeView,
        q: debouncedSearch || undefined,
        status: status || undefined,
        kegiatan: kegiatan || undefined,
        tim: tim || undefined,
        siklus: siklus || undefined,
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Filter pelaksana — hanya relevan untuk ketua tim; tetap filter sisi klien
  // (paritas lama: tidak memicu refetch, total paginasi tak berubah).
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

  const createMutation = useCreateAktivitas();
  const updateMutation = useUpdateAktivitas();
  const deleteMutation = useDeleteAktivitas();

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
        router.push(
          buildTaskUrl({
            view: viewModes[nextIndex].value,
            q: q || undefined,
            status: status || undefined,
            kegiatan: kegiatan || undefined,
            tim: tim || undefined,
            siklus: siklus || undefined,
            page,
          }),
        );
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeView, q, status, kegiatan, tim, siklus, page],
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

  const createForm = useForm<z.input<typeof createAktivitasSchema>, unknown, CreateAktivitasInput>({
    resolver: zodResolver(createAktivitasSchema),
    defaultValues: { status: "TODO", rkAnggotaId: "", name: "" },
  });

  const editForm = useForm<z.input<typeof updateAktivitasSchema>, unknown, UpdateAktivitasInput>({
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
    setSelectedKegiatanId(kegiatan !== "" ? kegiatan : "");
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
    router.refresh();
  }

  async function handleDateChange(
    id: string,
    updates: { startDate?: string; dueDate?: string },
  ) {
    await updateMutation.mutateAsync({ id, ...updates });
    router.refresh();
  }

  const submitCreate = createForm.handleSubmit(async (values) => {
    try {
      await createMutation.mutateAsync(values);
      setCreateOpen(false);
      createForm.reset();
      router.refresh();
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
      router.refresh();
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
      router.refresh();
    } catch {
      // shown via mutation.isError
    }
  }

  const isSubmitting =
    createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  const hasFilter =
    status !== "" ||
    kegiatan !== "" ||
    tim !== "" ||
    siklus !== "" ||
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
      router.refresh();
      return true;
    } catch {
      return false;
    }
  }

  // Opsi kegiatan memakai lookup ringan agar filter tetap tersedia meski halaman aktivitas berganti.
  const kegiatanOptions = useMemo(() => {
    return kegiatanList.map((k: any) => ({ id: k.id, code: k.code, name: k.name }));
  }, [kegiatanList]);

  // Opsi siklus dengan label yang sudah diformat
  const siklusOptions = useMemo(
    () => siklusList.map((s) => ({ id: s.id, label: siklusLabel(s) })),
    [siklusList],
  );

  // Opsi tim untuk toolbar
  const timOptions = useMemo(
    () => timList.map((t: any) => ({ id: t.id, name: t.name })),
    [timList],
  );

  /** Semua perubah filter reset ke halaman 1 (paritas useEffect setPage(1) lama). */
  function pushFilters(overrides: Partial<{
    q: string;
    status: string;
    kegiatan: string;
    tim: string;
    siklus: string;
  }>) {
    router.push(
      buildTaskUrl({
        view: activeView,
        q: overrides.q !== undefined ? overrides.q || undefined : q || undefined,
        status:
          overrides.status !== undefined ? overrides.status || undefined : status || undefined,
        kegiatan:
          overrides.kegiatan !== undefined
            ? overrides.kegiatan || undefined
            : kegiatan || undefined,
        tim: overrides.tim !== undefined ? overrides.tim || undefined : tim || undefined,
        siklus:
          overrides.siklus !== undefined
            ? overrides.siklus || undefined
            : siklus || undefined,
      }),
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* Stats */}
        <TaskStatsCards stats={stats} />

        {/* Toolbar */}
        <TaskToolbar
          activeView={activeView}
          onViewChange={(v) => {
            setActiveView(v);
            router.push(
              buildTaskUrl({
                view: v,
                q: q || undefined,
                status: status || undefined,
                kegiatan: kegiatan || undefined,
                tim: tim || undefined,
                siklus: siklus || undefined,
                page,
              }),
            );
          }}
          onViewTabKeyDown={handleViewTabKeyDown}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={status || "all"}
          onStatusFilterChange={(v) => pushFilters({ status: v === "all" ? "" : v })}
          kegiatanFilter={kegiatan || "all"}
          onKegiatanFilterChange={(v) => pushFilters({ kegiatan: v === "all" ? "" : v })}
          timFilter={tim || "all"}
          onTimFilterChange={(v) => {
            // Reset siklus saat tim berubah agar tidak terjadi filter lintas tim
            pushFilters({ tim: v === "all" ? "" : v, siklus: "" });
          }}
          siklusFilter={siklus || "all"}
          onSiklusFilterChange={(v) => pushFilters({ siklus: v === "all" ? "" : v })}
          assigneeScope={assigneeScope}
          onAssigneeScopeChange={setAssigneeScope}
          groupByTim={groupByTim}
          onGroupByTimChange={setGroupByTim}
          isKetuaTim={isKetuaTim}
          hasFilter={hasFilter}
          onResetFilter={() => {
            setSearchQuery("");
            pushFilters({ q: "", status: "", kegiatan: "", tim: "", siklus: "" });
          }}
          onCreate={() => openCreate()}
          filteredCount={filteredList.length}
          totalAktivitas={total}
          kegiatanOptions={kegiatanOptions}
          timOptions={timOptions}
          siklusOptions={siklusOptions}
        />

        {/* Views */}
        {activeView === "table" && (
          <TaskTableView
            tasks={filteredList}
            isLoading={false}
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
            isLoading={false}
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
            isLoading={false}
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
            total={total}
            totalPages={totalPages}
            onPageChange={(p) =>
              router.push(
                buildTaskUrl({
                  view: activeView,
                  q: q || undefined,
                  status: status || undefined,
                  kegiatan: kegiatan || undefined,
                  tim: tim || undefined,
                  siklus: siklus || undefined,
                  page: p,
                }),
              )
            }
          />
        )}

        {/* Sheet tambah aktivitas */}
        <TaskCreateSheet
          open={createOpen}
          onOpenChange={setCreateOpen}
          createForm={createForm}
          onSubmit={submitCreate}
          kegiatanList={kegiatanList}
          selectedKegiatanId={selectedKegiatanId}
          onKegiatanChange={(v) => {
            setSelectedKegiatanId(v);
            createForm.setValue("rkAnggotaId", "");
          }}
          isPending={isSubmitting}
          isError={createMutation.isError}
        />

        {/* Sheet edit aktivitas */}
        <TaskEditSheet
          open={editOpen}
          onOpenChange={setEditOpen}
          editForm={editForm}
          onSubmit={submitEdit}
          statusOptions={editStatusOptions}
          isPending={isSubmitting}
          isError={updateMutation.isError}
        />

        <AktivitasPelaksanaanSheet
          aktivitas={pelaksanaanAktivitas}
          isKetua={isKetuaTim}
          open={pelaksanaanOpen}
          onOpenChange={setPelaksanaanOpen}
        />

        {/* Dialog hapus aktivitas */}
        <TaskDeleteDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          onConfirm={submitDelete}
          isPending={isSubmitting}
          namaAktivitas={selectedAktivitas?.name}
        />
      </div>
    </>
  );
}
