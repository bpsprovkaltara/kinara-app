"use client";

/**
 * Modul: Komponen Klien: /proyek
 * Tanggung jawab: Interaksi dashboard proyek — search/status/paginasi via
 * searchParams URL, view mode lokal, dialog create/edit/delete, mutasi
 * inline status/tanggal; data awal + stats diresolve Server Component
 * (migrasi 016 Task 7). Query pendukung form (RK ketua, pegawai, anggota
 * tim) tetap hook klien karena terikat state dialog.
 */

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateProyekSchema, UpdateProyekSchema, type CreateProyekInput, type UpdateProyekInput } from "@/shared/validations/proyek.validation";
import { format } from "date-fns";

import { Card } from "@/presentation/components/ui/card";
import { ListPagination } from "@/presentation/components/shared/list-pagination";

import {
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
import { ProyekStatsCards } from "@/presentation/components/proyek/proyek-stats-cards";
import { ProyekToolbar } from "@/presentation/components/proyek/proyek-toolbar";
import { ProyekCreateDialog } from "@/presentation/components/proyek/proyek-create-dialog";
import { ProyekEditDialog } from "@/presentation/components/proyek/proyek-edit-dialog";
import { ProyekDeleteDialog } from "@/presentation/components/proyek/proyek-delete-dialog";
import type { z } from "zod";

type CreateFormValues = CreateProyekInput;
type UpdateFormValues = UpdateProyekInput;

type ViewMode = "table" | "kanban" | "calendar" | "gantt";

const EMPTY_LIST: [] = [];

const viewModes: { value: ViewMode }[] = [
  { value: "table" },
  { value: "kanban" },
  { value: "calendar" },
  { value: "gantt" },
];

export interface ProyekStats {
  total: number;
  berjalan: number;
  draft: number;
  selesai: number;
}

export interface ProyekClientProps {
  proyekList: Proyek[];
  total: number;
  totalPages: number;
  page: number;
  /** Search aktif dari URL (?q=) — "" bila tanpa filter. */
  q: string;
  /** Status aktif dari URL (?status=) — "all" bila tanpa filter. */
  status: string;
  stats: ProyekStats;
}

/** URL /proyek dengan filter sebagai searchParams; filter baru reset page 1. */
function buildProyekUrl(q: string, status: string, page: number) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status !== "all") params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/proyek?${qs}` : "/proyek";
}

// --- Client Component ---

export function ProyekClient({
  proyekList,
  total,
  totalPages,
  page,
  q,
  status,
  stats,
}: ProyekClientProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState(q);
  const [activeView, setActiveView] = useState<ViewMode>("table");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedProyek, setSelectedProyek] = useState<Proyek | null>(null);
  const debouncedSearchQuery = useDebouncedValue(searchQuery.trim(), 300);

  const createForm = useForm<z.input<typeof CreateProyekSchema>, unknown, CreateFormValues>({
    resolver: zodResolver(CreateProyekSchema),
    defaultValues: { status: "DRAFT" },
  });

  const editForm = useForm<z.input<typeof UpdateProyekSchema>, unknown, UpdateFormValues>({
    resolver: zodResolver(UpdateProyekSchema),
  });

  // Data pendukung dialog mutasi — tetap hook klien.
  const { data: rkKetuaRes } = useRKKetuaList();
  const { data: pegawaiRes } = usePegawaiList();

  // Mutations
  const createMutation = useCreateProyek();
  const updateMutation = useUpdateProyek();
  const deleteMutation = useDeleteProyek();

  const rkKetuaList = useMemo(() => rkKetuaRes?.data ?? EMPTY_LIST, [rkKetuaRes?.data]);
  const pegawaiList = useMemo(() => pegawaiRes?.data ?? EMPTY_LIST, [pegawaiRes?.data]);

  // Search ter-debounce → sinkron ke URL (reset ke halaman 1).
  useEffect(() => {
    if (debouncedSearchQuery === q) return;
    router.push(buildProyekUrl(debouncedSearchQuery, status, 1));
  }, [debouncedSearchQuery, q, status, router]);

  function changeFilterStatus(value: string) {
    if (value === status) return;
    router.push(buildProyekUrl(searchQuery.trim() ? debouncedSearchQuery : q, value, 1));
  }

  function changePage(next: number) {
    if (next === page) return;
    router.push(buildProyekUrl(q, status, next));
  }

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

  const handleViewTabKeyDown = useMemo(
    () =>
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
      router.refresh();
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
      router.refresh();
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
      router.refresh();
    } catch {
      // Error handled by mutation state
    }
  }

  // --- View Handlers ---
  async function handleStatusChange(proyekId: string, newStatus: string) {
    await updateMutation.mutateAsync({ id: proyekId, status: newStatus });
    router.refresh();
  }

  async function handleDateChange(
    proyekId: string,
    updates: { startDate?: string; endDate?: string },
  ) {
    await updateMutation.mutateAsync({ id: proyekId, ...updates });
    router.refresh();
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
        <ProyekStatsCards
          total={stats.total}
          berjalan={stats.berjalan}
          draft={stats.draft}
          selesai={stats.selesai}
        />

        {/* Toolbar */}
        <ProyekToolbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterStatus={status}
          onFilterChange={changeFilterStatus}
          activeView={activeView}
          onViewChange={setActiveView}
          onViewTabKeyDown={handleViewTabKeyDown}
          onCreate={() => {
            createForm.reset();
            setCreateOpen(true);
          }}
        />

        {/* Views */}
        {activeView === "table" && (
          <ProyekTableView
            proyekList={proyekList}
            isLoading={false}
            total={total}
            page={page}
            totalPages={totalPages}
            onPageChange={changePage}
            onEdit={openEdit}
            onDelete={openDelete}
            onStatusChange={handleStatusChange}
          />
        )}

        {activeView === "kanban" && (
          <ProyekKanbanView
            proyekList={proyekList}
            isLoading={false}
            onEdit={openEdit}
            onDelete={openDelete}
            onStatusChange={handleStatusChange}
          />
        )}

        {activeView === "calendar" && (
          <ProyekCalendarView
            proyekList={proyekList}
            isLoading={false}
            onEdit={openEdit}
            onDelete={openDelete}
            onDateChange={handleDateChange}
            onQuickCreate={handleQuickCreate}
          />
        )}

        {activeView === "gantt" && (
          <ProyekGanttView
            proyekList={proyekList}
            isLoading={false}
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
              total={total}
              totalPages={totalPages}
              onPageChange={changePage}
            />
          </Card>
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
      </div>
    </>
  );
}
