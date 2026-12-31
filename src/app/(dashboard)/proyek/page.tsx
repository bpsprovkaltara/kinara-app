"use client";

/**
 * Modul: Halaman: /proyek
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 * Semua state, form, query, dan handler ada di sini;
 * blok JSX besar didelegerasi ke sub-komponen presentasi di presentation/components/proyek/.
 */

import { useState, useMemo, useCallback, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateProyekSchema, UpdateProyekSchema, type CreateProyekInput, type UpdateProyekInput } from "@/shared/validations/proyek.validation";
import { format } from "date-fns";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ListPagination } from "@/presentation/components/shared/list-pagination";

import {
  useProyekList,
  useCreateProyek,
  useUpdateProyek,
  useDeleteProyek,
  type Proyek,
} from "@/presentation/hooks/use-proyek";
import { useRKKetuaList } from "@/presentation/hooks/use-rk-ketua";
import { useSession } from "next-auth/react";
import { canAccessPegawai, isKepalaOrUmum, isAuditor } from "@/application/policies/role-policy";
import { usePegawaiList } from "@/presentation/hooks/use-pegawai";
import { useAnggotaTimList, useTimList } from "@/presentation/hooks/use-tim";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import { filterEligibleKipappTims } from "@/presentation/components/kipapp/kipapp-team-import-eligibility";
import { KipappTeamImportDialog } from "@/presentation/components/kipapp/kipapp-team-import-dialog";

import { ProyekTableView } from "@/presentation/components/proyek/proyek-table-view";
import { ProyekKanbanView } from "@/presentation/components/proyek/proyek-kanban-view";
import { ProyekCalendarView } from "@/presentation/components/proyek/proyek-calendar-view";
import { ProyekGanttView } from "@/presentation/components/proyek/proyek-gantt-view";
import { ProyekStats } from "@/presentation/components/proyek/proyek-stats";
import { ProyekToolbar } from "@/presentation/components/proyek/proyek-toolbar";
import { ProyekCreateDialog } from "@/presentation/components/proyek/proyek-create-dialog";
import { ProyekEditDialog } from "@/presentation/components/proyek/proyek-edit-dialog";
import { ProyekDeleteDialog } from "@/presentation/components/proyek/proyek-delete-dialog";

type CreateFormValues = CreateProyekInput;
type UpdateFormValues = UpdateProyekInput;

type ViewMode = "table" | "kanban" | "calendar" | "gantt";

const EMPTY_LIST: [] = [];
const PAGE_LIMIT = 20;

const viewModes: { value: ViewMode }[] = [
  { value: "table" },
  { value: "kanban" },
  { value: "calendar" },
  { value: "gantt" },
];

// --- Page Component ---

export default function ProyekPage() {
  const { data: session, status: sessionStatus } = useSession();
  const readOnly = sessionStatus === "loading" || isAuditor(session);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [activeView, setActiveView] = useState<ViewMode>("table");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [kipappImportOpen, setKipappImportOpen] = useState(false);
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

  const { data: proyekRes, isLoading, isError, refetch } = useProyekList(listFilters);
  const { data: statsProyekRes } = useProyekList({ limit: "100" });
  const { data: rkKetuaRes } = useRKKetuaList();
  const { data: pegawaiRes } = usePegawaiList({}, { enabled: !readOnly && canAccessPegawai(session) });
  const { data: activeTimRes } = useTimList({ isActive: true, limit: 100 }, { enabled: !readOnly });

  const eligibleKipappTims = useMemo(
    () =>
      filterEligibleKipappTims(
        activeTimRes?.data ?? EMPTY_LIST,
        session?.user?.pegawai?.id,
        isKepalaOrUmum(session),
      ),
    [activeTimRes?.data, session],
  );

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
        {/* Toolbar */}
        <ProyekToolbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterStatus={filterStatus}
          onFilterChange={setFilterStatus}
          activeView={activeView}
          onViewChange={setActiveView}
          onViewTabKeyDown={handleViewTabKeyDown}
          onCreate={readOnly ? undefined : () => {
            createForm.reset();
            setCreateOpen(true);
          }}
          onImportKipapp={
            !readOnly && eligibleKipappTims.length > 0
              ? () => setKipappImportOpen(true)
              : undefined
          }
        />

        <ProyekStats
          total={stats.total}
          berjalan={stats.berjalan}
          draft={stats.draft}
          selesai={stats.selesai}
        />

        {/* Galat memuat daftar: tampil terpisah agar tidak terbaca sebagai daftar kosong. */}
        {isError && (
          <SectionCard noPadding>
            <EmptyState
              icon={AlertTriangle}
              title="Gagal memuat proyek"
              description="Terjadi kesalahan saat mengambil data. Silakan coba lagi."
              action={
                <Button variant="outline" onClick={() => void refetch()}>
                  Coba Lagi
                </Button>
              }
            />
          </SectionCard>
        )}

        {/* Views */}
        {!isError && activeView === "table" && (
          <ProyekTableView
            proyekList={proyekList}
            isLoading={isLoading}
            total={totalProyek}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            onEdit={readOnly ? undefined : openEdit}
            onDelete={readOnly ? undefined : openDelete}
            onStatusChange={readOnly ? undefined : handleStatusChange}
          />
        )}

        {!isError && activeView === "kanban" && (
          <ProyekKanbanView
            proyekList={proyekList}
            isLoading={isLoading}
            onEdit={readOnly ? undefined : openEdit}
            onDelete={readOnly ? undefined : openDelete}
            onStatusChange={readOnly ? undefined : handleStatusChange}
          />
        )}

        {!isError && activeView === "calendar" && (
          <ProyekCalendarView
            proyekList={proyekList}
            isLoading={isLoading}
            onEdit={readOnly ? undefined : openEdit}
            onDelete={readOnly ? undefined : openDelete}
            onDateChange={readOnly ? undefined : handleDateChange}
            onQuickCreate={readOnly ? undefined : handleQuickCreate}
          />
        )}

        {!isError && activeView === "gantt" && (
          <ProyekGanttView
            proyekList={proyekList}
            isLoading={isLoading}
            onEdit={readOnly ? undefined : openEdit}
            onDelete={readOnly ? undefined : openDelete}
            onDateChange={readOnly ? undefined : handleDateChange}
          />
        )}

        {activeView !== "table" && proyekList.length > 0 && (
          <SectionCard noPadding>
            <div className="px-6 py-3">
              <ListPagination
                currentCount={proyekList.length}
                itemLabel="proyek"
                page={page}
                total={totalProyek}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </div>
          </SectionCard>
        )}

        {/* Create Dialog */}
        <ProyekCreateDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onSubmit={handleCreate}
          register={createForm.register}
          control={createForm.control}
          errors={createForm.formState.errors}
          setValue={createForm.setValue}
          rkKetuaId={createRkKetuaId}
          rkKetuaList={rkKetuaList}
          picList={createPicList}
          isPending={createMutation.isPending}
          isError={createMutation.isError}
        />

        {/* Edit Dialog */}
        <ProyekEditDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          onSubmit={handleUpdate}
          register={editForm.register}
          control={editForm.control}
          errors={editForm.formState.errors}
          proyekCode={selectedProyek?.code}
          picList={editPicList}
          isPending={updateMutation.isPending}
          isError={updateMutation.isError}
        />

        {/* Delete Dialog */}
        <ProyekDeleteDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          onConfirm={handleDelete}
          isPending={deleteMutation.isPending}
          isError={deleteMutation.isError}
          namaProyek={selectedProyek?.name}
        />

        {/* Impor KIPAPP Kontekstual Tim */}
        {kipappImportOpen && eligibleKipappTims.length > 0 && (
          <KipappTeamImportDialog
            open={kipappImportOpen}
            onOpenChange={setKipappImportOpen}
            teams={eligibleKipappTims}
          />
        )}
      </div>
    </>
  );
}
