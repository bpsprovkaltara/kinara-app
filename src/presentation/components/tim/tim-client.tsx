"use client";

/**
 * Modul: Client /tim
 * Tanggung jawab: Interaksi halaman tim — filter/status/paginasi via URL
 * (server fetch), form create/edit multi-step, manajemen anggota, dan mutasi
 * dengan router.refresh(). Data pendukung dialog (pegawai AKTIF, IKU, anggota
 * tim terpilih) tetap hook klien sesuai pola migrasi 016.
 */

import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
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

import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { cn } from "@/shared/utils/cn";
import {
  useCreateTim,
  useUpdateTim,
  useDeleteTim,
  useAnggotaTimList,
  useAddAnggotaTim,
  useUpdateAnggotaTim,
  useRemoveAnggotaTim,
  type Tim,
  type AnggotaTim,
} from "@/presentation/hooks/use-tim";
import { usePegawaiList } from "@/presentation/hooks/use-pegawai";
import { useIKUList } from "@/presentation/hooks/use-iku";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";

import { TimStatsCards } from "@/presentation/components/tim/tim-stats-cards";
import { TimListCard } from "@/presentation/components/tim/tim-list-card";
import { TimCreateDialog } from "@/presentation/components/tim/tim-create-dialog";
import { TimEditDialog } from "@/presentation/components/tim/tim-edit-dialog";
import { TimDeleteDialog } from "@/presentation/components/tim/tim-delete-dialog";
import { TimManageMembersDialog } from "@/presentation/components/tim/tim-manage-members-dialog";
import type { z } from "zod";

type CreateFormValues = CreateTimInput;
type UpdateFormValues = UpdateTimInput;

const AddMemberDialog = dynamic(() =>
  import("@/presentation/components/shared/add-member-dialog").then((m) => m.AddMemberDialog),
);
const RemoveMemberDialog = dynamic(() =>
  import("@/presentation/components/shared/remove-member-dialog").then((m) => m.RemoveMemberDialog),
);

export interface TimClientProps {
  q: string;
  status: string;
  page: number;
  timList: Tim[];
  total: number;
  totalPages: number;
  isAdminUser: boolean;
}

// URL memuat hanya nilai non-default agar bersih (page>1, status != all, q).
function buildTimUrl(overrides: { q?: string; status?: string; page?: number }) {
  const params = new URLSearchParams();
  const q = overrides.q;
  const status = overrides.status;
  const page = overrides.page ?? 1;
  if (q) params.set("q", q);
  if (status && status !== "all") params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/tim?${qs}` : "/tim";
}

// --- Main Client Component ---
export function TimClient({
  q,
  status,
  page,
  timList,
  total,
  totalPages,
  isAdminUser,
}: TimClientProps) {
  const router = useRouter();

  const [search, setSearch] = useState(q);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [filterStatus, setFilterStatus] = useState(status || "all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [removeMemberOpen, setRemoveMemberOpen] = useState(false);
  const [manageMembersOpen, setManageMembersOpen] = useState(false);
  const [selectedTimId, setSelectedTimId] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<AnggotaTim | null>(null);

  const [createStep, setCreateStep] = useState<1 | 2>(1);
  const [memberSearchQuery, setMemberSearchQuery] = useState("");
  const [selectedNewMembers, setSelectedNewMembers] = useState<{ pegawai: any; isKetua: boolean }[]>([]);
  const [successToast, setSuccessToast] = useState<{ message: string; visible: boolean }>({ message: "", visible: false });
  const isSubmittingRef = useRef(false);

  // Sinkronkan input lokal bila URL berubah (navigasi back/forward).
  useEffect(() => {
    setSearch(q);
  }, [q]);
  useEffect(() => {
    setFilterStatus(status || "all");
  }, [status]);

  // Debounce search → push URL (reset ke halaman 1).
  useEffect(() => {
    if (debouncedSearch === q) return;
    router.push(buildTimUrl({ q: debouncedSearch, status: filterStatus }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Queries — data pendukung dialog mutasi tetap di klien.
  const pegawaiRes = usePegawaiList({ status: "AKTIF" });
  const anggotaRes = useAnggotaTimList(selectedTimId ?? "");
  const ikuRes = useIKUList({});

  // Mutations
  const createMutation = useCreateTim();
  const updateMutation = useUpdateTim();
  const deleteMutation = useDeleteTim();
  const addAnggotaMutation = useAddAnggotaTim();
  const updateAnggotaMutation = useUpdateAnggotaTim();
  const removeMutation = useRemoveAnggotaTim();

  const totalTim = total;
  const pegawaiList = useMemo(
    () => pegawaiRes.data?.data ?? [],
    [pegawaiRes.data?.data],
  );
  const ikuList = ikuRes.data?.data ?? [];

  // Derive selectedTim from timList so it stays in sync after refresh
  const selectedTim = useMemo(
    () => timList.find((t: Tim) => t.id === selectedTimId) ?? null,
    [timList, selectedTimId],
  );
  const anggotaList = anggotaRes.data?.data ?? [];

  // Forms
  const createForm = useForm<z.input<typeof CreateTimSchema>, unknown, CreateFormValues>({
    resolver: zodResolver(CreateTimSchema),
    defaultValues: { isActive: true, ikuIds: [], ketuaPegawaiId: "" },
  });

  const editForm = useForm<z.input<typeof UpdateTimSchema>, unknown, UpdateFormValues>({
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
    const query = memberSearchQuery.toLowerCase();
    return baseList.filter(
      (p: any) =>
        p.namaLengkap.toLowerCase().includes(query) ||
        p.nip.toLowerCase().includes(query) ||
        p.jabatan.toLowerCase().includes(query)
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
    const totalAll = totalTim;
    const active = timList.filter((t: Tim) => t.isActive).length;
    const totalAnggota = timList.reduce(
      (sum: number, t: Tim) => sum + (t.anggota?.length ?? 0),
      0,
    );
    const totalRK = timList.reduce(
      (sum: number, t: Tim) => sum + (t.rkKetua?.length ?? 0),
      0,
    );
    return { total: totalAll, active, totalAnggota, totalRK };
  }, [timList, totalTim]);

  const handleStatusChange = useCallback((next: string) => {
    setFilterStatus(next);
    router.push(buildTimUrl({ q: search.trim(), status: next }));
  }, [router, search]);

  const handlePageChange = useCallback((next: number) => {
    router.push(buildTimUrl({ q, status, page: next }));
  }, [router, q, status]);

  const handleResetFilter = useCallback(() => {
    setSearch("");
    setFilterStatus("all");
    router.push("/tim");
  }, [router]);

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
    router.refresh();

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
      router.refresh();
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
      router.refresh();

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
      router.refresh();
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
      // Also refresh tim list (server component)
      router.refresh();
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
      router.refresh();
    } catch {
      // Error handled by mutation
    }
  };

  function openRemoveMember(anggota: AnggotaTim) {
    setMemberToRemove(anggota);
    setRemoveMemberOpen(true);
  }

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
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
            <Input
              placeholder="Cari tim..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 w-full sm:w-64 border-warm-200 rounded-lg"
            />
          </div>
          <Select value={filterStatus} onValueChange={handleStatusChange}>
            <SelectTrigger className={cn(
              "w-full sm:w-[180px] border-warm-200 rounded-lg transition-colors",
              filterStatus !== "all" && "border-navy-400 bg-navy-50"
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
              onClick={handleResetFilter}
              className="inline-flex items-center gap-1 text-xs text-navy-400 hover:text-red-500 transition-colors whitespace-nowrap"
            >
              <X className="h-3 w-3" />
              Reset filter
            </button>
          )}
        </div>
        {/* Hanya PPK dan ADMIN_HR yang dapat membuat tim */}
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
        isLoading={false}
        hasSearch={!!search}
        isAdminUser={isAdminUser}
        page={page}
        totalTim={totalTim}
        totalPages={totalPages}
        onPageChange={handlePageChange}
        onEdit={openEdit}
        onDelete={openDelete}
        onAddMember={openAddMember}
        onManageMembers={openManageMembers}
        onOpenCreate={() => setCreateOpen(true)}
      />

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
          router.refresh();
        }}
        onToggleRole={async (anggotaId, isKetua) => {
          if (!selectedTim) return;
          await updateAnggotaMutation.mutateAsync({
            timId: selectedTim.id,
            anggotaId,
            isKetua,
          });
          router.refresh();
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
        open={manageMembersOpen}
        onOpenChange={setManageMembersOpen}
        timId={selectedTim?.id ?? ""}
        timName={selectedTim?.name ?? ""}
        members={anggotaList}
        isLoading={anggotaRes.isLoading}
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
      />

      {/* Success Toast Notification */}
      {successToast.visible && (
        <div className="fixed top-4 right-4 z-[100] animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="bg-emerald-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5" />
            <p className="text-sm font-medium">{successToast.message}</p>
            <button
              onClick={() => setSuccessToast(prev => ({ ...prev, visible: false }))}
              className="ml-2 text-white/80 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
