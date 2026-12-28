"use client";


/**
 * Modul: Halaman: /tim
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 * Semua state, handler, query, dan mutation ada di sini.
 * Sub-komponen presentational di src/presentation/components/tim/ menerima data via props.
 */

import { useState, useMemo, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateTimSchema, UpdateTimSchema, type CreateTimInput, type UpdateTimInput } from "@/shared/validations/tim.validation";
import {
  Search,
  Plus,
  X,
  CheckCircle2,
} from "lucide-react";

import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { cn } from "@/shared/utils/cn";
import {
  useTimList,
  useCreateTim,
  useUpdateTim,
  useDeleteTim,
  useAnggotaTimList,
  useAddAnggotaTim,
  useUpdateAnggotaTim,
  useUpdateAnggotaTimStatus,
  useRemoveAnggotaTim,
  type Tim,
  type AnggotaTim,
} from "@/presentation/hooks/use-tim";
import { usePegawaiList } from "@/presentation/hooks/use-pegawai";
import { useIKUList } from "@/presentation/hooks/use-iku";
import { useSession } from "next-auth/react";
import { isAuditor } from "@/application/policies/role-policy";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";

import { TimStatsCards } from "@/presentation/components/tim/tim-stats-cards";
import { TimListCard } from "@/presentation/components/tim/tim-list-card";
import { TimCreateDialog } from "@/presentation/components/tim/tim-create-dialog";
import { TimEditDialog } from "@/presentation/components/tim/tim-edit-dialog";
import { TimDeleteDialog } from "@/presentation/components/tim/tim-delete-dialog";
import { TimManageMembersDialog } from "@/presentation/components/tim/tim-manage-members-dialog";
import { KipappTeamImportDialog } from "@/presentation/components/kipapp/kipapp-team-import-dialog";
import { useSearchQueryParam } from "@/presentation/hooks/use-search-query-param";
import { isAdminRole } from "@/shared/constants/role.constants";

type CreateFormValues = CreateTimInput;
type UpdateFormValues = UpdateTimInput;
const PAGE_LIMIT = 20;

const AddMemberDialog = dynamic(() =>
  import("@/presentation/components/shared/add-member-dialog").then((m) => m.AddMemberDialog),
);
const RemoveMemberDialog = dynamic(() =>
  import("@/presentation/components/shared/remove-member-dialog").then((m) => m.RemoveMemberDialog),
);
const StatusKeanggotaanDialog = dynamic(() =>
  import("@/presentation/components/shared/status-keanggotaan-dialog").then((m) => m.StatusKeanggotaanDialog),
);

// --- Main Page Component ---
export default function TimManagementPage() {
  const [search, setSearch] = useState("");
  // `?q=` dari pencarian global topbar langsung mengisi kotak cari.
  useSearchQueryParam(setSearch);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [removeMemberOpen, setRemoveMemberOpen] = useState(false);
  const [manageMembersOpen, setManageMembersOpen] = useState(false);
  const [statusMemberOpen, setStatusMemberOpen] = useState(false);
  const [memberToChangeStatus, setMemberToChangeStatus] = useState<AnggotaTim | null>(null);
  const [selectedTimId, setSelectedTimId] = useState<string | null>(null);
  const [kipappImportTim, setKipappImportTim] = useState<Tim | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<AnggotaTim | null>(null);

  const [createStep, setCreateStep] = useState<1 | 2>(1);
  const [memberSearchQuery, setMemberSearchQuery] = useState("");
  const [selectedNewMembers, setSelectedNewMembers] = useState<{ pegawai: any; isKetua: boolean }[]>([]);
  const [successToast, setSuccessToast] = useState<{ message: string; visible: boolean }>({ message: "", visible: false });
  const isSubmittingRef = useRef(false);

  const { data: session } = useSession();
  const currentPegawaiId = (session?.user as any)?.pegawai?.id as string | undefined;
  const isAuditorUser = isAuditor(session);
  // Hanya Kepala dan UMUM yang boleh membuat, mengubah, atau menghapus tim
  const isAdminUser = useMemo(() => {
    const role = (session?.user as any)?.pegawai?.role;
    return isAdminRole(role);
  }, [session]);

  // Queries
  const timFilters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      isActive:
        filterStatus === "active"
          ? true
          : filterStatus === "inactive"
            ? false
            : undefined,
      page,
      limit: PAGE_LIMIT,
    }),
    [debouncedSearch, filterStatus, page],
  );
  const timRes = useTimList(timFilters);
  const pegawaiRes = usePegawaiList({ status: "AKTIF" }, { enabled: isAdminUser });
  const anggotaRes = useAnggotaTimList(selectedTimId ?? "");
  const ikuRes = useIKUList({}, { enabled: isAdminUser });

  // Mutations
  const createMutation = useCreateTim();
  const updateMutation = useUpdateTim();
  const deleteMutation = useDeleteTim();
  const addAnggotaMutation = useAddAnggotaTim();
  const updateAnggotaMutation = useUpdateAnggotaTim();
  const updateAnggotaStatusMutation = useUpdateAnggotaTimStatus();
  const removeMutation = useRemoveAnggotaTim();

  const timList = useMemo(() => timRes.data?.data ?? [], [timRes.data?.data]);
  const totalTim = timRes.data?.pagination?.total ?? timRes.data?.total ?? timList.length;
  const totalPages =
    timRes.data?.pagination?.totalPages ?? Math.max(1, Math.ceil(totalTim / PAGE_LIMIT));
  const pegawaiList = useMemo(
    () => pegawaiRes.data?.data ?? [],
    [pegawaiRes.data?.data],
  );
  const ikuList = ikuRes.data?.data ?? [];

  // Derive selectedTim from timList so it stays in sync after refetch
  const selectedTim = useMemo(
    () => timList.find((t: Tim) => t.id === selectedTimId) ?? null,
    [timList, selectedTimId],
  );
  const anggotaList = anggotaRes.data?.data ?? [];

  // Forms
  const createForm = useForm<CreateFormValues>({
    resolver: zodResolver(CreateTimSchema),
    defaultValues: { isActive: true, ikuIds: [], ketuaPegawaiId: "" },
  });

  const editForm = useForm<UpdateFormValues>({
    resolver: zodResolver(UpdateTimSchema),
  });

  const availablePegawai = useMemo(() => {
    return pegawaiList.filter((p: any) => p.status === "AKTIF");
  }, [pegawaiList]);

  const selectedKetuaId = createForm.watch("ketuaPegawaiId");

  const filteredNewPegawai = useMemo(() => {
    // Filter out the selected ketua from the available list for Step 2
    const baseList = availablePegawai.filter(p => p.id !== selectedKetuaId);

    if (!memberSearchQuery) return baseList;
    const q = memberSearchQuery.toLowerCase();
    return baseList.filter(
      (p: any) =>
        p.namaLengkap.toLowerCase().includes(q) ||
        p.nip.toLowerCase().includes(q) ||
        p.jabatan.toLowerCase().includes(q)
    );
  }, [availablePegawai, memberSearchQuery, selectedKetuaId]);

  const toggleNewMember = (pegawai: any) => {
    setSelectedNewMembers((prev) => {
      const exists = prev.find((m) => m.pegawai.id === pegawai.id);
      if (exists) {
        return prev.filter((m) => m.pegawai.id !== pegawai.id);
      }
      return [...prev, { pegawai, isKetua: false }];
    });
  };

  // Statistics
  const stats = useMemo(() => {
    const total = totalTim;
    const active = timList.filter((t: Tim) => t.isActive).length;
    const totalAnggota = timList.reduce(
      (sum: number, t: Tim) => sum + (t.anggota?.length ?? 0),
      0,
    );
    const totalRK = timList.reduce(
      (sum: number, t: Tim) => sum + (t.rkKetua?.length ?? 0),
      0,
    );
    return { total, active, totalAnggota, totalRK };
  }, [timList, totalTim]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterStatus]);

  // Handlers
  // Validasi step 1 via handleSubmit (sama seperti markup asli yang membungkus
  // form dengan createForm.handleSubmit); transisi ke step 2 bila valid.
  const handleCreateStep1Submit = createForm.handleSubmit(async () => {
    setCreateStep(2);
  });

  const handleCreateFinalSubmit = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    const data = createForm.getValues();

    // Step 1: Create the tim — if this fails, keep modal open so user can retry
    let newTimId: string | undefined;
    try {
      const response = await createMutation.mutateAsync({
        name: data.name,
        description: data.description || undefined,
        isActive: data.isActive,
        ikuIds: data.ikuIds,
        ketuaPegawaiId: data.ketuaPegawaiId,
      });
      newTimId = response?.data?.id;
    } catch {
      // createMutation error is already shown by the mutation's onError
      isSubmittingRef.current = false;
      return; // Keep modal open so user knows something went wrong
    }

    // Step 2: Close the modal immediately — tim is already saved!
    setCreateOpen(false);
    setCreateStep(1);
    createForm.reset();
    setMemberSearchQuery("");

    // Step 3: Add additional members (excluding ketuaPegawaiId to avoid duplicate)
    if (newTimId && selectedNewMembers.length > 0) {
      const membersToAdd = selectedNewMembers.filter(
        (m) => m.pegawai.id !== data.ketuaPegawaiId
      );
      for (const m of membersToAdd) {
        try {
          await addAnggotaMutation.mutateAsync({
            timId: newTimId,
            pegawaiId: m.pegawai.id,
            isKetua: m.isKetua,
          });
        } catch {
          // Silently skip members that fail (e.g., already added)
        }
      }
    }

    setSelectedNewMembers([]);
    await timRes.refetch();

    setSuccessToast({ message: "Tim berhasil disimpan!", visible: true });
    setTimeout(() => {
      setSuccessToast((prev) => ({ ...prev, visible: false }));
    }, 3000);

    isSubmittingRef.current = false;
  };

  function openEdit(tim: Tim) {
    setSelectedTimId(tim.id);
    editForm.reset({
      name: tim.name,
      description: tim.description ?? "",
      isActive: tim.isActive,
      ikuIds: tim.iku?.map((i) => i.id) || [],
    });
    setEditOpen(true);
  }

  const handleUpdate = editForm.handleSubmit(async (data) => {
    if (!selectedTim) return;
    try {
      await updateMutation.mutateAsync({
        id: selectedTim.id,
        name: data.name,
        description: data.description || undefined,
        isActive: data.isActive,
        ikuIds: data.ikuIds,
      });
      setEditOpen(false);
    } catch {
      // Error handled by mutation
    }
  });

  function openDelete(tim: Tim) {
    setSelectedTimId(tim.id);
    setDeleteOpen(true);
  }

  async function handleDelete() {
    if (!selectedTim) return;
    try {
      await deleteMutation.mutateAsync(selectedTim.id);
      setDeleteOpen(false);
      setSelectedTimId(null);

      setSuccessToast({ message: "Tim berhasil dihapus!", visible: true });
      setTimeout(() => {
        setSuccessToast((prev) => ({ ...prev, visible: false }));
      }, 3000);
    } catch {
      // Error handled by mutation
    }
  }

  function openAddMember(tim: Tim) {
    setSelectedTimId(tim.id);
    setAddMemberOpen(true);
  }

  function openManageMembers(tim: Tim) {
    setSelectedTimId(tim.id);
    setManageMembersOpen(true);
  }

  const handleAddMembers = async (
    members: { pegawaiId: string; isKetua: boolean }[],
  ) => {
    if (!selectedTim) return;

    try {
      // Add members sequentially to avoid race conditions on the server for Ketua role
      for (const member of members) {
        await addAnggotaMutation.mutateAsync({
          timId: selectedTim.id,
          pegawaiId: member.pegawaiId,
          isKetua: member.isKetua,
        });
      }
      // Success case is handled inside the dialog for per-addition feedback
    } catch (error) {
      console.error("Failed to add some members:", error);
      throw error; // Re-throw so dialog can show error state
    }
  };

  const handleRemoveMember = async (anggotaId: string) => {
    if (!selectedTim) return;
    try {
      await removeMutation.mutateAsync({
        timId: selectedTim.id,
        anggotaId,
      });
      setRemoveMemberOpen(false);
      setMemberToRemove(null);
      // Force refresh anggota list
      await anggotaRes.refetch();
      // Also refresh tim list
      await timRes.refetch();
    } catch (error) {
      console.error("[UI] Failed to remove member:", error);
      // Error will be shown in the dialog via removeMutation.isError
    }
  };

  const handleToggleRole = async (anggotaId: string, isKetua: boolean) => {
    if (!selectedTim) return;
    try {
      await updateAnggotaMutation.mutateAsync({
        timId: selectedTim.id,
        anggotaId,
        isKetua,
      });
      await anggotaRes.refetch();
      await timRes.refetch();
    } catch {
      // Error handled by mutation
    }
  };

  function openRemoveMember(anggota: AnggotaTim) {
    setMemberToRemove(anggota);
    setRemoveMemberOpen(true);
  }

  function openChangeStatus(anggota: AnggotaTim) {
    setMemberToChangeStatus(anggota);
    setStatusMemberOpen(true);
  }

  const handleChangeStatus = async (status: "SESUAI" | "TIDAK_AKTIF", catatan?: string | null) => {
    if (!selectedTim || !memberToChangeStatus) return;
    await updateAnggotaStatusMutation.mutateAsync({
      timId: selectedTim.id,
      anggotaId: memberToChangeStatus.id,
      status,
      catatan,
    });
    // Tanpa refetch manual: onSuccess mutasi sudah meng-invalidate timKeys.anggota
    // (query aktif ikut di-refetch). Menunggu refetch kedua di sini menahan dialog
    // tetap terbuka (dan membatalkan refetch invalidasi yang sedang berjalan);
    // saat jaringan/DB lambat dialog tak tertutup padahal status sudah tersimpan.
  };

  return (
    <>
      {/* Stats Overview */}
      <TimStatsCards
        total={stats.total}
        active={stats.active}
        totalAnggota={stats.totalAnggota}
        totalRK={stats.totalRK}
      />

      {/* Search, Filter & Actions */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari tim..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 w-full sm:w-64 border-border rounded-lg"
            />
          </div>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger aria-label="Filter status tim" className={cn(
              "w-full sm:w-[180px] border-border rounded-lg transition-colors",
              filterStatus !== "all" && "border-border-strong bg-muted"
            )}>
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="active">Aktif</SelectItem>
              <SelectItem value="inactive">Tidak Aktif</SelectItem>
            </SelectContent>
          </Select>
          {(filterStatus !== "all" || search) && (
            <button
              onClick={() => {
                setFilterStatus("all");
                setSearch("");
              }}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors whitespace-nowrap"
            >
              <X className="h-3 w-3" />
              Reset filter
            </button>
          )}
        </div>
        {/* Hanya Kepala dan UMUM yang dapat membuat tim */}
        {isAdminUser && (
          <Button onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Tambah Tim
          </Button>
        )}
      </div>

      {/* Teams Table */}
      <TimListCard
        timList={timList}
        isLoading={timRes.isLoading}
        hasSearch={!!search}
        isAdminUser={isAdminUser}
        currentPegawaiId={currentPegawaiId}
        page={page}
        totalTim={totalTim}
        totalPages={totalPages}
        onPageChange={setPage}
        onEdit={openEdit}
        onDelete={openDelete}
        onAddMember={openAddMember}
        onManageMembers={openManageMembers}
        onOpenCreate={() => setCreateOpen(true)}
        onImportKipapp={isAuditorUser ? undefined : (tim) => setKipappImportTim(tim)}
      />

      {/* IMPOR KIPAPP KONTEKSTUAL TIM */}
      {kipappImportTim && kipappImportTim.kipappTimId && (
        <KipappTeamImportDialog
          open={true}
          onOpenChange={(open) => {
            if (!open) setKipappImportTim(null);
          }}
          teams={[
            {
              id: kipappImportTim.id,
              name: kipappImportTim.name,
              kipappTimId: kipappImportTim.kipappTimId,
            },
          ]}
        />
      )}

      {/* CREATE TIM DIALOG */}
      <TimCreateDialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) {
            setCreateStep(1);
            setSelectedNewMembers([]);
            setMemberSearchQuery("");
            createForm.reset();
          }
        }}
        createStep={createStep}
        onStep1Submit={handleCreateStep1Submit}
        onFinalSubmit={handleCreateFinalSubmit}
        onBackToStep1={() => setCreateStep(1)}
        register={createForm.register}
        control={createForm.control}
        errors={createForm.formState.errors}
        memberSearchQuery={memberSearchQuery}
        onMemberSearchChange={setMemberSearchQuery}
        selectedNewMembers={selectedNewMembers}
        onToggleMember={toggleNewMember}
        pegawaiOptions={filteredNewPegawai}
        availablePegawaiCount={availablePegawai.length}
        ikuList={ikuList}
        allPegawaiOptions={pegawaiRes.data?.data ?? []}
        isCreatePending={createMutation.isPending}
        isAddAnggotaPending={addAnggotaMutation.isPending}
        isCreateError={createMutation.isError}
      />

      {/* EDIT TIM DIALOG */}
      <TimEditDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        onSubmit={handleUpdate}
        register={editForm.register}
        control={editForm.control}
        errors={editForm.formState.errors}
        namaTim={selectedTim?.name}
        ikuList={ikuList}
        isPending={updateMutation.isPending}
        isError={updateMutation.isError}
      />

      {/* DELETE TIM DIALOG */}
      <TimDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={handleDelete}
        isPending={deleteMutation.isPending}
        isError={deleteMutation.isError}
        namaTim={selectedTim?.name}
      />

      {/* ADD MEMBER DIALOG */}
      <AddMemberDialog
        open={addMemberOpen}
        onOpenChange={setAddMemberOpen}
        title="Tambah Anggota Tim"
        entityName={selectedTim?.name ?? ""}
        currentMembers={selectedTim?.anggota ?? []}
        availablePegawai={availablePegawai}
        onAddMembers={handleAddMembers}
        onRemoveMember={async (anggotaId) => {
          if (!selectedTim) return;
          await removeMutation.mutateAsync({
            timId: selectedTim.id,
            anggotaId,
          });
          await timRes.refetch();
        }}
        onToggleRole={async (anggotaId, isKetua) => {
          if (!selectedTim) return;
          await updateAnggotaMutation.mutateAsync({
            timId: selectedTim.id,
            anggotaId,
            isKetua,
          });
          await timRes.refetch();
        }}
        isLoading={addAnggotaMutation.isPending}
      />

      {/* REMOVE MEMBER DIALOG */}
      <RemoveMemberDialog
        open={removeMemberOpen}
        onOpenChange={setRemoveMemberOpen}
        member={memberToRemove as any}
        timName={selectedTim?.name ?? ""}
        onRemove={handleRemoveMember}
        isLoading={removeMutation.isPending}
        error={removeMutation.isError ? "Gagal mengeluarkan anggota" : null}
      />

      {/* MANAGE MEMBERS DIALOG */}
      <TimManageMembersDialog
        readOnly={isAuditor(session)}
        open={manageMembersOpen}
        onOpenChange={setManageMembersOpen}
        timId={selectedTim?.id ?? ""}
        timName={selectedTim?.name ?? ""}
        members={anggotaList}
        isLoading={anggotaRes.isLoading}
        isError={anggotaRes.isError}
        onAddMember={() => {
          setManageMembersOpen(false);
          openAddMember(selectedTim!);
        }}
        onRemoveMember={(anggotaId) => {
          const anggota = anggotaList.find((a) => a.id === anggotaId);
          if (anggota) {
            openRemoveMember(anggota);
          }
        }}
        onToggleRole={handleToggleRole}
        onChangeStatus={(anggotaId) => {
          const anggota = anggotaList.find((a) => a.id === anggotaId);
          if (anggota) {
            openChangeStatus(anggota);
          }
        }}
      />

      {/* STATUS LAPANGAN DIALOG (issue #54) */}
      <StatusKeanggotaanDialog
        open={statusMemberOpen}
        onOpenChange={setStatusMemberOpen}
        member={memberToChangeStatus as any}
        onSubmitStatus={handleChangeStatus}
        isLoading={updateAnggotaStatusMutation.isPending}
        error={updateAnggotaStatusMutation.isError ? "Gagal mengubah status lapangan" : null}
      />

      {/* Success Toast Notification */}
      {successToast.visible && (
        <div className="fixed top-4 right-4 z-[100] animate-in fade-in-0 slide-in-from-top-2 duration-200 ease-out">
          <div className="bg-success text-success-foreground px-4 py-3 rounded-lg shadow-lg flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5" />
            <p className="text-sm font-medium">{successToast.message}</p>
            <button
              onClick={() => setSuccessToast(prev => ({ ...prev, visible: false }))}
              className="ml-2 text-success-foreground/80 hover:text-success-foreground transition-colors duration-fast ease-out"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
