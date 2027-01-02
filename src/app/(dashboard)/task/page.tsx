"use client";


/**
 * Modul: Halaman: /task
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 * State (~16 useState), form methods, query, mutation, dan semua handler
 * tetap di sini. Blok JSX besar diekstrak ke komponen presentational di
 * src/presentation/components/task/.
 */

import { useState, useMemo, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { isAuditor, isKepalaOrUmum } from "@/application/policies/role-policy";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { toLocalIsoDate } from "@/shared/utils/pwa";
import { useRkCatatan } from "@/presentation/components/shared/rk-catatan";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createAktivitasSchema,
  updateAktivitasSchema,
  type CreateAktivitasInput,
  type UpdateAktivitasInput,
} from "@/shared/validations/aktivitas.validation";
import {
  useAktivitasList,
  useCreateAktivitas,
  useUpdateAktivitas,
  useTautkanAktivitas,
} from "@/presentation/hooks/use-aktivitas";
import {
  useKegiatanList,
} from "@/presentation/hooks/use-kegiatan";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";
import { useTimList } from "@/presentation/hooks/use-tim";
import { useSiklusPenugasan } from "@/presentation/hooks/use-siklus-penugasan";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import { useGoogleDriveOutcomeToast } from "@/presentation/hooks/use-google-drive";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import type { AktivitasPelaksanaanRow } from "@/presentation/components/task/aktivitas-pelaksanaan-sheet";
import { Button } from "@/presentation/components/registry-ui/button";
import { TaskToolbar } from "@/presentation/components/task/task-toolbar";
import { TaskCreateSheet } from "@/presentation/components/task/task-create-sheet";
import { TaskEditSheet } from "@/presentation/components/task/task-edit-sheet";
import { TaskDeleteDialog } from "@/presentation/components/task/task-delete-dialog";
import { Card } from "@/presentation/components/registry-ui/card";
import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { useKipappIdentityGuard } from "@/presentation/hooks/use-kipapp-identity-guard";
import { useKipappKirim, useSimpanIsianKirim } from "@/presentation/hooks/use-kipapp-kirim";
import { selectSiapDikirim } from "@/presentation/hooks/kipapp-kirim-flow";
import { KipappStatusPopover } from "@/presentation/components/kipapp/kipapp-status-popover";
import { TaskKipappKirimDialog } from "@/presentation/components/task/task-kipapp-kirim-dialog";
import {
  TaskKipappIsianDialog,
  type IsianKirimTarget,
} from "@/presentation/components/task/task-kipapp-isian-dialog";
import { useSearchQueryParam } from "@/presentation/hooks/use-search-query-param";

type ViewMode = "table" | "kanban" | "calendar";
/** Skop pelaksana: semua / tugas saya / tugas anggota */
type AssigneeScope = "all" | "mine" | "members";
type TautanView = "catatan" | "tertaut" | "belum" | "skp";
const TAUTAN_OPTIONS: { value: TautanView; label: string }[] = [
  { value: "tertaut", label: "Tertaut RK" },
  { value: "belum", label: "Belum tertaut" },
  { value: "skp", label: "Tertaut RK SKP" },
];
const TAUTAN_OPTIONS_TANPA_RK_TIM: typeof TAUTAN_OPTIONS = [
  { value: "catatan", label: "Semua catatan" },
  ...TAUTAN_OPTIONS.slice(1),
  TAUTAN_OPTIONS[0],
];
const STATUS_TAUTAN: Record<TautanView, string | undefined> = {
  catatan: "BELUM_TERTAUT,TERTAUT_RK_SKP,PERLU_TAUTAN_ULANG",
  tertaut: undefined,
  belum: "BELUM_TERTAUT",
  skp: "TERTAUT_RK_SKP",
};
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

export default function TaskPage() {
  const { data: session, status: sessionStatus } = useSession();
  const pegawaiId = session?.user?.pegawai?.id;
  const readOnly = sessionStatus === "loading" || isAuditor(session);
  const { data: timRes } = useTimList({ limit: 100 }, { enabled: !!pegawaiId });
  useGoogleDriveOutcomeToast();

  const isKetuaTim = useMemo(() => {
    const all = timRes?.data ?? [];
    if (!pegawaiId) return false;
    return all.some((t) =>
      t.anggota?.some((a) => a.pegawai.id === pegawaiId && a.isKetua),
    );
  }, [timRes?.data, pegawaiId]);

  const [activeView, setActiveView] = useState<ViewMode>("table");
  const [searchQuery, setSearchQuery] = useState("");
  // `?q=` dari pencarian global topbar langsung mengisi kotak cari.
  useSearchQueryParam(setSearchQuery);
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
  const [hapusTarget, setHapusTarget] = useState<any>(null);
  const [selectedAktivitas, setSelectedAktivitas] = useState<any>(null);
  const [pelaksanaanAktivitas, setPelaksanaanAktivitas] =
    useState<AktivitasPelaksanaanRow | null>(null);
  const [pelaksanaanOpen, setPelaksanaanOpen] = useState(false);
  const [selectedKegiatanId, setSelectedKegiatanId] = useState<string>("");
  const [createDefaults, setCreateDefaults] = useState<Record<string, unknown>>({});
  const { data: rkMilikRes } = useRKAnggotaList(
    isKetuaTim ? { limit: "100" } : { pegawaiId, limit: "100" },
    { enabled: !!pegawaiId },
  );
  // Tanpa RK tim, hanya catatan yang bisa dibuat. Kepala dan Umum boleh memakai RK tim mana pun.
  const tanpaRkTim = !isKepalaOrUmum(session) && rkMilikRes?.data?.length === 0;
  // Tab keadaan tautan: "belum" menampilkan catatan tanpa RK, "skp" catatan yang tertaut ke RK SKP,
  // "catatan" keduanya. Sebelum pegawai memilih, tab mengikuti ada tidaknya RK tim.
  const [tautanDipilih, setTautanView] = useState<TautanView | null>(null);
  const tautanView = tautanDipilih ?? (tanpaRkTim ? "catatan" : "tertaut");
  // Selain "tertaut", semua tab berisi catatan tanpa RK tim.
  const isTanpaRkTimView = tautanView !== "tertaut";
  const [catatSaja, setCatatSaja] = useState(false);

  // Fetch aktivitas dengan filter server-side tim dan siklus
  const { data: aktivitasRes, isLoading, isError, refetch } = useAktivitasList({
    // Tab belum tertaut: jangan filter pegawaiId sesi — scope server sudah membatasi;
    // dengan filter ini ketua hanya melihat catatan sendiri (melanggar M3 tab anggota).
    pegawaiId: isTanpaRkTimView ? undefined : pegawaiId,
    // Filter Tim/Siklus/Kegiatan tidak berlaku untuk catatan tanpa RK tim.
    statusTautan: STATUS_TAUTAN[tautanView],
    timId: !isTanpaRkTimView && timFilter !== "all" ? timFilter : undefined,
    siklusId: !isTanpaRkTimView && siklusFilter !== "all" ? siklusFilter : undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
    kegiatanId: !isTanpaRkTimView && kegiatanFilter !== "all" ? kegiatanFilter : undefined,
    search: debouncedSearch || undefined,
    includeStatusCounts: true,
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
  const tautkanMutation = useTautkanAktivitas();
  const kipappGuard = useKipappIdentityGuard();
  const kipappKirim = useKipappKirim(kipappGuard);
  const simpanIsian = useSimpanIsianKirim();
  const [isianTarget, setIsianTarget] = useState<IsianKirimTarget | null>(null);
  const linkRkOptions = useMemo(
    () =>
      (rkMilikRes?.data ?? []).map((rk) => ({
        id: rk.id,
        label: `${rk.code} — ${rk.name}`,
        pegawaiIds: (rk.anggota ?? []).map((anggota) => anggota.pegawaiId),
      })),
    [rkMilikRes?.data],
  );

  const aktivitasList = useMemo(() => aktivitasRes?.data ?? [], [aktivitasRes?.data]);
  const totalAktivitas =
    aktivitasRes?.pagination?.total ?? aktivitasRes?.total ?? aktivitasList.length;
  const totalPages =
    aktivitasRes?.pagination?.totalPages ?? Math.max(1, Math.ceil(totalAktivitas / PAGE_LIMIT));

  // Simpan jumlah terakhir agar angka di filter status tidak berkedip saat halaman/filter dimuat.
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>();
  useEffect(() => {
    if (aktivitasRes?.statusCounts) setStatusCounts(aktivitasRes.statusCounts);
  }, [aktivitasRes?.statusCounts]);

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
        const isMine = a.statusTautan === "BELUM_TERTAUT" || a.statusTautan === "TERTAUT_RK_SKP"
          ? a.pegawaiId === pegawaiId
          : a.rkAnggota?.rkAnggota?.anggota?.some(
              (anggota: any) => anggota.pegawai.id === pegawaiId,
            );
        return assigneeScope === "mine" ? isMine : !isMine;
      });
    }

    return result;
  }, [aktivitasList, isKetuaTim, assigneeScope, pegawaiId]);

  // Aktivitas milik sendiri pada daftar aktif yang punya sesuatu untuk dikirim.
  const siapDikirimIds = useMemo(() => selectSiapDikirim(filteredList), [filteredList]);

  useEffect(() => {
    setPage(1);
  }, [
    assigneeScope,
    debouncedSearch,
    kegiatanFilter,
    siklusFilter,
    statusFilter,
    timFilter,
    tautanView,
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
    const modeCatatan = isTanpaRkTimView || tanpaRkTim;
    const defaultStatus =
      typeof defaults.status === "string" &&
      !isWorkflowEndpointStatus(defaults.status)
        ? defaults.status
        : "TODO";
    setCreateDefaults(defaults);
    createForm.reset({
      status: defaultStatus as any,
      rkAnggotaId: modeCatatan ? undefined : "",
      name: (defaults.name as string) ?? "",
      dueDate: (defaults.dueDate as string) ?? (modeCatatan ? toLocalIsoDate(new Date()) : ""),
    });
    setSelectedKegiatanId(kegiatanFilter !== "all" ? kegiatanFilter : "");
    setCatatSaja(modeCatatan);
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

  function handleIsianKipapp(id: string) {
    const task = filteredList.find((item) => item.id === id);
    if (task?.kipappDelivery) setIsianTarget({ id, name: task.name, delivery: task.kipappDelivery });
  }

  function handleKirimKipapp(id: string) {
    const task = filteredList.find((item) => item.id === id);
    if (!task?.kipappDelivery) return;
    if (task.kipappDelivery.status) return void kipappKirim.mulai([id]);
    if (!task.kipappDelivery.bisaDitandai) return;

    void kipappKirim.mulai([id], async () => {
      const delivery = await simpanIsian.mutateAsync({ aktivitasId: id, isian: { siapKirim: true } });
      if (!delivery) throw new Error("Status kirim tidak tersedia.");
      if (delivery.eligible) return true;
      setIsianTarget({ id, name: task.name, delivery, onKirim: () => void kipappKirim.mulai([id]) });
      return false;
    });
  }

  function handlePelaksanaan(task: Record<string, unknown>) {
    setPelaksanaanAktivitas(toPelaksanaanRow(task));
    setPelaksanaanOpen(true);
  }

  async function handleLinkRk(id: string, rkAnggotaId: string) {
    try {
      await tautkanMutation.mutateAsync({ id, rkAnggotaId });
    } catch {
      // Pesan gagal ditampilkan hook lewat toast.
    }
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

  const [startDate, dueDate] = useWatch({ control: createForm.control, name: ["startDate", "dueDate"] });
  const { field: rkField, rkSkp } = useRkCatatan(createOpen && catatSaja, dueDate, startDate);

  const submitCreate = createForm.handleSubmit(async (values) => {
    try {
      const { data: aktivitas } = await createMutation.mutateAsync({
        ...values,
        kegiatanId: values.rkAnggotaId ? selectedKegiatanId : undefined,
        rkSkp,
      });
      const tertautRkSkp = aktivitas?.statusTautan === "TERTAUT_RK_SKP";
      if (!rkSkp || tertautRkSkp) toast.success("Aktivitas tersimpan");
      // Pindah ke tab tempat catatan berada; di tab lain catatan baru tampak hilang.
      if (!values.rkAnggotaId && tautanView !== "catatan") setTautanView(tertautRkSkp ? "skp" : "belum");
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

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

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

  return (
    <>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Grup toggle, bukan tablist: pilihan ini memfilter daftar yang sama, tanpa panel terpisah. */}
          <div role="group" aria-label="Keadaan tautan aktivitas" className="flex flex-wrap gap-2">
            {(tanpaRkTim ? TAUTAN_OPTIONS_TANPA_RK_TIM : TAUTAN_OPTIONS).map((opt) => (
              <Button
                key={opt.value}
                type="button"
                size="sm"
                variant={tautanView === opt.value ? "default" : "outline"}
                aria-pressed={tautanView === opt.value}
                onClick={() => setTautanView(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
          {/* Status ekstensi KIPAPP sebaris dengan toggle agar tidak mendorong daftar ke bawah. */}
          <KipappStatusPopover
            guard={kipappGuard}
            guardBlocked={kipappKirim.guardBlocked}
          />
        </div>

        {/* Toolbar */}
        <TaskToolbar
          activeView={activeView}
          onViewChange={setActiveView}
          onViewTabKeyDown={handleViewTabKeyDown}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          kegiatanFilter={kegiatanFilter}
          onKegiatanFilterChange={setKegiatanFilter}
          timFilter={timFilter}
          onTimFilterChange={(v) => {
            setTimFilter(v);
            // Reset siklus saat tim berubah agar tidak terjadi filter lintas tim
            setSiklusFilter("all");
          }}
          siklusFilter={siklusFilter}
          onSiklusFilterChange={setSiklusFilter}
          assigneeScope={assigneeScope}
          onAssigneeScopeChange={setAssigneeScope}
          groupByTim={groupByTim}
          onGroupByTimChange={setGroupByTim}
          isKetuaTim={isKetuaTim}
          hasFilter={hasFilter}
          onResetFilter={() => {
            setStatusFilter("all");
            setKegiatanFilter("all");
            setTimFilter("all");
            setSiklusFilter("all");
            setAssigneeScope("all");
            setSearchQuery("");
          }}
          onCreate={readOnly ? undefined : () => openCreate()}
          filteredCount={filteredList.length}
          totalAktivitas={totalAktivitas}
          // Filter pelaksana hanya menyaring halaman ini di klien, jadi jumlah server tidak mencerminkannya.
          statusCounts={assigneeScope === "all" ? statusCounts : undefined}
          kegiatanOptions={kegiatanOptions}
          timOptions={timOptions}
          siklusOptions={siklusOptions}
          kipappReadyCount={siapDikirimIds.length}
          hasMultiplePages={totalPages > 1}
          onBulkKirimKipapp={
            readOnly || !kipappGuard.connection.canKirim ? undefined : () => void kipappKirim.mulai(siapDikirimIds)
          }
          isBulkKirimRunning={kipappKirim.isBusy}
        />

        {/* Views — galat muat ditampilkan terpisah agar tidak terbaca sebagai daftar kosong */}
        {isError && (
          <Card>
            <EmptyState
              illustration="error"
              title="Gagal memuat aktivitas"
              description="Periksa koneksi Anda, lalu coba lagi."
              action={{ label: "Coba Lagi", onClick: () => void refetch(), variant: "outline" }}
            />
          </Card>
        )}
        {!isError && activeView === "table" && (
          <TaskTableView
            tasks={filteredList}
            isLoading={isLoading}
            total={aktivitasList.length}
            kegiatanList={kegiatanList}
            onEdit={readOnly ? undefined : handleEdit}
            onDelete={readOnly ? undefined : setHapusTarget}
            onPelaksanaan={handlePelaksanaan}
            onStatusChange={readOnly ? undefined : handleStatusChange}
            onInlineCreate={readOnly || tanpaRkTim ? undefined : handleInlineCreate}
            groupByTim={groupByTim}
            currentPegawaiId={pegawaiId}
            showMineBadge={isKetuaTim}
            linkRkOptions={linkRkOptions}
            onLinkRk={readOnly ? undefined : handleLinkRk}
            linkingTaskId={tautkanMutation.isPending ? tautkanMutation.variables?.id : null}
            allowMemberLink={isKetuaTim}
            onKirimKipapp={
              readOnly || !kipappGuard.connection.canKirim ? undefined : handleKirimKipapp
            }
            onSiapKirimKipapp={
              readOnly ? undefined : (id) => simpanIsian.mutate({ aktivitasId: id, isian: { siapKirim: true } })
            }
            onIsianKipapp={readOnly ? undefined : handleIsianKipapp}
            isKipappBusy={kipappKirim.isBusy || simpanIsian.isPending}
          />
        )}
        {!isError && activeView === "kanban" && (
          <TaskKanbanView
            tasks={filteredList}
            rkAnggotaList={rkAnggotaList}
            isLoading={isLoading}
            onEdit={readOnly ? undefined : handleEdit}
            onDelete={readOnly ? undefined : setHapusTarget}
            onPelaksanaan={handlePelaksanaan}
            onStatusChange={readOnly ? undefined : handleStatusChange}
            onQuickCreate={readOnly ? undefined : handleQuickCreate}
            groupByTim={groupByTim}
            currentPegawaiId={pegawaiId}
            showMineBadge={isKetuaTim}
          />
        )}
        {!isError && activeView === "calendar" && (
          <TaskCalendarView
            tasks={filteredList}
            rkAnggotaList={rkAnggotaList}
            isLoading={isLoading}
            onEdit={readOnly ? undefined : handleEdit}
            onDelete={readOnly ? undefined : setHapusTarget}
            onDateChange={readOnly ? undefined : handleDateChange}
            onQuickCreate={readOnly ? undefined : handleQuickCreate}
          />
        )}
        {aktivitasList.length > 0 && (
          <div className="px-6 py-3">
            <ListPagination
              currentCount={aktivitasList.length}
              itemLabel="aktivitas"
              page={page}
              total={totalAktivitas}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </div>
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
          isPending={isSubmitting || createForm.formState.isSubmitting}
          isError={createMutation.isError}
          rkField={rkField}
          catatSaja={catatSaja}
          onCatatSajaChange={(v) => {
            setCatatSaja(v);
            if (v) {
              // Catatan tanpa RK tidak membawa Kegiatan/RK (M2 §3.3).
              setSelectedKegiatanId("");
              createForm.setValue("rkAnggotaId", undefined);
              // Pilihan RK di SKP mengikuti triwulan tenggat, jadi catatan mulai dari hari ini.
              if (!dueDate) createForm.setValue("dueDate", toLocalIsoDate(new Date()));
            } else if (!createDefaults.dueDate && dueDate === toLocalIsoDate(new Date())) {
              createForm.setValue("dueDate", "");
            }
          }}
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
          readOnly={readOnly}
          open={pelaksanaanOpen}
          onOpenChange={setPelaksanaanOpen}
        />

        {/* Dialog hapus aktivitas */}
        {hapusTarget && <TaskDeleteDialog aktivitas={hapusTarget} onClose={() => setHapusTarget(null)} />}

        <TaskKipappKirimDialog kirim={kipappKirim} />
        <TaskKipappIsianDialog target={isianTarget} onClose={() => setIsianTarget(null)} />
      </div>
    </>
  );
}
