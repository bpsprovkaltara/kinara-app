"use client";


/**
 * Modul: Halaman: /tim
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState, useMemo, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateTimSchema, UpdateTimSchema, type CreateTimInput, type UpdateTimInput } from "@/shared/validations/tim.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import {
  Search,
  Plus,
  Users2,
  FolderKanban,
  Pencil,
  Trash2,
  Loader2,
  Building2,
  Crown,
  UserPlus,
  AlertTriangle,
  X,
  CheckCircle2,
} from "lucide-react";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { AvatarGroup } from "@/presentation/components/shared/avatar-group";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { Checkbox } from "@/presentation/components/ui/checkbox";
import { Badge } from "@/presentation/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import { cn } from "@/shared/utils/cn";
import { Combobox } from "@/presentation/components/ui/combobox";
import {
  useTimList,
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
import { useSession } from "next-auth/react";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";

type CreateFormValues = CreateTimInput;
type UpdateFormValues = UpdateTimInput;
const PAGE_LIMIT = 20;

const AddMemberDialog = dynamic(() =>
  import("@/presentation/components/shared/add-member-dialog").then((m) => m.AddMemberDialog),
);
const RemoveMemberDialog = dynamic(() =>
  import("@/presentation/components/shared/remove-member-dialog").then((m) => m.RemoveMemberDialog),
);
const MemberManagementPanel = dynamic(() =>
  import("@/presentation/components/shared/member-management-panel").then(
    (m) => m.MemberManagementPanel,
  ),
);

// --- Main Page Component ---
export default function TimManagementPage() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [page, setPage] = useState(1);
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

  const { data: session } = useSession();
  // Hanya PPK dan ADMIN_HR yang boleh membuat, mengubah, atau menghapus tim
  const isAdminUser = useMemo(() => {
    const role = (session?.user as any)?.pegawai?.role;
    return role === "PPK" || role === "ADMIN_HR";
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
  const handleCreateStep1Submit = async () => {
    const isValid = await createForm.trigger();
    if (isValid) {
      setCreateStep(2);
    }
  };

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
      console.log("[UI] Removing member:", {
        timId: selectedTim.id,
        anggotaId,
      });
      await removeMutation.mutateAsync({
        timId: selectedTim.id,
        anggotaId,
      });
      console.log("[UI] Remove successful, closing dialog and refreshing");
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

  return (
    <>
      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <StatCard
          title="Total Tim"
          value={stats.total}
          icon={Users2}
          iconColor="navy"
        />
        <StatCard
          title="Tim Aktif"
          value={stats.active}
          icon={Building2}
          subtitle="Tim yang sedang aktif"
          iconColor="emerald"
        />
        <StatCard
          title="Total Anggota"
          value={stats.totalAnggota}
          icon={Users2}
          subtitle="Semua anggota tim"
          iconColor="sky"
        />
        <StatCard
          title="RK Ketua"
          value={stats.totalRK}
          icon={FolderKanban}
          subtitle="Rencana kinerja"
          iconColor="amber"
        />
      </div>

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
          <Select value={filterStatus} onValueChange={setFilterStatus}>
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
              onClick={() => {
                setFilterStatus("all");
                setSearch("");
              }}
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
      {timRes.isLoading ? (
        <Card className="border-warm-200 p-12">
          <div className="flex flex-col items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
            <p className="text-sm text-navy-500">Memuat data tim...</p>
          </div>
        </Card>
      ) : timList.length === 0 ? (
        <Card className="border-warm-200">
          <EmptyState
            icon={Users2}
            title={search ? "Tim tidak ditemukan" : "Belum ada tim"}
            description={
              search
                ? "Coba gunakan kata kunci lain"
                : "Buat tim pertama untuk mulai mengelola anggota"
            }
            action={
              !search && isAdminUser ? (
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Buat Tim Baru
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <Card className="border-warm-200 overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-warm-50 hover:bg-warm-50">
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                    Nama Tim
                  </TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28 text-center">
                    Status
                  </TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                    Ketua
                  </TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                    Anggota
                  </TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28 text-center">
                    RK Ketua
                  </TableHead>
                  <TableHead className="px-6 w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {timList.map((tim: Tim) => {
                  const ketuaList = tim.anggota?.filter((a) => a.isKetua) ?? [];
                  const memberNames =
                    tim.anggota?.slice(0, 3).map((a) => a.pegawai.namaLengkap) ?? [];

                  return (
                    <TableRow key={tim.id} className="hover:bg-warm-50/50">
                      <TableCell className="px-6 py-3.5">
                        <p className="font-medium text-navy-900">{tim.name}</p>
                        {tim.description && (
                          <p className="text-xs text-navy-400 mt-0.5 line-clamp-1">
                            {tim.description}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-center">
                        <Badge
                          variant={tim.isActive ? "default" : "secondary"}
                          className="text-xs"
                        >
                          {tim.isActive ? "Aktif" : "Tidak Aktif"}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-6 py-3.5">
                        {ketuaList.length > 0 ? (
                          <div className="flex items-center gap-1.5">
                            <Crown className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />
                            <span className="text-sm text-navy-700">
                              {ketuaList.map((a) => a.pegawai.namaLengkap).join(", ")}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-navy-400">Belum ada</span>
                        )}
                      </TableCell>
                      <TableCell className="px-6 py-3.5">
                        {tim.anggota && tim.anggota.length > 0 ? (
                          <button 
                            onClick={() => openManageMembers(tim)}
                            className="flex items-center gap-2 hover:bg-navy-50 p-1.5 -ml-1.5 rounded-lg transition-colors group cursor-pointer"
                            title="Kelola Anggota"
                          >
                            <AvatarGroup names={memberNames} max={3} size="sm" />
                            <span className="text-xs text-navy-500 font-medium group-hover:text-navy-700">
                              {tim.anggota.length}
                            </span>
                          </button>
                        ) : (
                          <span className="text-xs text-navy-400">0</span>
                        )}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-center">
                        <Badge
                          variant="outline"
                          className="bg-navy-50 text-navy-600 border-navy-200 rounded-full text-[11px]"
                        >
                          {tim.rkKetua?.length ?? 0}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-6 py-3.5">
                        <TooltipProvider delayDuration={300}>
                          <div className="flex items-center gap-1">
                            {/* Edit dan hapus hanya untuk PPK/ADMIN_HR */}
                            {isAdminUser && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                                    onClick={() => openEdit(tim)}
                                  >
                                    <Pencil className="h-3.5 w-3.5 text-navy-400" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Edit</TooltipContent>
                              </Tooltip>
                            )}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                                  onClick={() => openManageMembers(tim)}
                                >
                                  <Users2 className="h-3.5 w-3.5 text-navy-400" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Kelola Anggota</TooltipContent>
                            </Tooltip>
                            {isAdminUser && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                                    onClick={() => openAddMember(tim)}
                                  >
                                    <UserPlus className="h-3.5 w-3.5 text-navy-400" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Tambah Anggota</TooltipContent>
                              </Tooltip>
                            )}
                            {isAdminUser && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-red-50"
                                    onClick={() => openDelete(tim)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-red-400" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Hapus</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        </TooltipProvider>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <ListPagination
            currentCount={timList.length}
            itemLabel="tim"
            page={page}
            total={totalTim}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </Card>
      )}

      {/* CREATE TIM DIALOG */}
      <Dialog 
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
      >
        <DialogContent className={cn("rounded-2xl transition-all duration-300", createStep === 2 ? "sm:max-w-3xl p-0" : "sm:max-w-lg")}>
          {createStep === 1 ? (
            <>
              <DialogHeader>
                <DialogTitle>Buat Tim Baru</DialogTitle>
                <DialogDescription>
                  Langkah 1: Masukkan informasi tim dan IKU yang akan dicapai
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={createForm.handleSubmit(handleCreateStep1Submit)} className="space-y-4 py-2">
                <div>
                  <Label className="text-navy-700 mb-1.5">Nama Tim</Label>
                  <Input
                    placeholder="Contoh: Tim Survei Ekonomi"
                    {...createForm.register("name")}
                    className={cn("rounded-xl border-warm-200", createForm.formState.errors.name && "border-red-400")}
                  />
                  <FormError message={createForm.formState.errors.name?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
                  <textarea
                    rows={3}
                    placeholder="Deskripsi singkat tim"
                    {...createForm.register("description")}
                    className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
                  />
                  <FormError message={createForm.formState.errors.description?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Ketua Tim <span className="text-red-500">*</span>
                  </Label>
                  <Controller
                    name="ketuaPegawaiId"
                    control={createForm.control}
                    render={({ field }) => (
                      <Combobox
                        options={(pegawaiRes.data?.data ?? []).map((p: any) => ({
                          value: p.id,
                          label: p.namaLengkap,
                          description: p.jabatan,
                        }))}
                        value={field.value}
                        onValueChange={field.onChange}
                        placeholder="Pilih ketua tim"
                        searchPlaceholder="Cari nama/jabatan..."
                        className={cn(createForm.formState.errors.ketuaPegawaiId && "border-red-400")}
                      />
                    )}
                  />
                  <FormError message={createForm.formState.errors.ketuaPegawaiId?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Pilih IKU <span className="text-red-500">*</span>
                  </Label>
                  <Controller
                    name="ikuIds"
                    control={createForm.control}
                    render={({ field }) => (
                      <div className={cn("max-h-48 overflow-y-auto border border-warm-200 rounded-xl p-3 space-y-2", createForm.formState.errors.ikuIds && "border-red-400")}>
                        {ikuList.length === 0 ? (
                          <p className="text-sm text-navy-400 text-center py-4">
                            Belum ada IKU. Silakan buat IKU terlebih dahulu.
                          </p>
                        ) : (
                          ikuList.map((iku) => (
                            <div key={iku.id} className="flex items-start gap-3">
                              <Checkbox
                                id={`iku-${iku.id}`}
                                checked={field.value?.includes(iku.id)}
                                onCheckedChange={(checked) => {
                                  const current = field.value || [];
                                  if (checked) {
                                    field.onChange([...current, iku.id]);
                                  } else {
                                    field.onChange(
                                      current.filter((id: string) => id !== iku.id)
                                    );
                                  }
                                }}
                              />
                              <Label
                                htmlFor={`iku-${iku.id}`}
                                className="text-sm text-navy-700 font-normal cursor-pointer flex-1"
                              >
                                <span className="font-medium">{iku.code}</span> - {iku.name}
                              </Label>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  />
                  <FormError message={createForm.formState.errors.ikuIds?.message} />
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-3">
                    <Controller
                      name="isActive"
                      control={createForm.control}
                      render={({ field }) => (
                        <Checkbox
                          id="create-isActive"
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      )}
                    />
                    <Label
                      htmlFor="create-isActive"
                      className="text-sm text-navy-700 font-normal cursor-pointer"
                    >
                      Tim aktif
                    </Label>
                  </div>
                  <FormError message={createForm.formState.errors.isActive?.message} />
                </div>

                {createMutation.isError && (
                  <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                    Gagal membuat tim. Silakan coba lagi.
                  </p>
                )}

                <DialogFooter className="pt-4">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setCreateOpen(false)}
                  >
                    Batal
                  </Button>
                  <Button type="submit">
                    Selanjutnya
                  </Button>
                </DialogFooter>
              </form>
            </>
          ) : (

            <>
              <DialogHeader className="px-6 pt-6 pb-4 border-b border-warm-100">
                <DialogTitle className="flex items-center gap-2">
                  <UserPlus className="h-5 w-5 text-navy-600" />
                  Pilih Anggota Tim Baru
                </DialogTitle>
                <DialogDescription>
                  Langkah 2: Pilih anggota yang akan dimasukkan ke dalam tim
                </DialogDescription>
              </DialogHeader>

              <div className="px-6 space-y-4 pt-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
                  <Input
                    placeholder="Cari berdasarkan nama, NIP, atau jabatan..."
                    value={memberSearchQuery}
                    onChange={(e) => setMemberSearchQuery(e.target.value)}
                    className="pl-10 rounded-xl border-warm-200"
                  />
                  {memberSearchQuery && (
                    <button
                      onClick={() => setMemberSearchQuery("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="px-6 pb-6 pt-2">
                {availablePegawai.length === 0 ? (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-center">
                    <Users2 className="h-12 w-12 text-amber-600 mx-auto mb-3" />
                    <p className="text-sm text-amber-800 font-medium mb-1">
                      Tidak Ada Pegawai Tersedia
                    </p>
                    <p className="text-xs text-amber-700">
                      Belum ada data pegawai di sistem.
                    </p>
                  </div>
                ) : filteredNewPegawai.length === 0 ? (
                  <div className="bg-navy-50 rounded-lg p-6 text-center">
                    <Search className="h-12 w-12 text-navy-400 mx-auto mb-3" />
                    <p className="text-sm text-navy-600 font-medium mb-1">
                      Tidak Ditemukan
                    </p>
                    <p className="text-xs text-navy-500">
                      Tidak ada pegawai yang cocok dengan pencarian &quot;{memberSearchQuery}&quot;
                    </p>
                  </div>
                ) : (
                  <>
                    <Label className="text-xs text-navy-500 mb-2 block">
                      Pilih Pegawai ({filteredNewPegawai.length})
                    </Label>
                    <div className="h-[300px] overflow-y-auto rounded-lg border border-warm-200">
                      <div className="p-2 space-y-1">
                        {filteredNewPegawai.map((pegawai: any) => {
                          const selected = selectedNewMembers.some((m) => m.pegawai.id === pegawai.id);
                          return (
                            <button
                              key={pegawai.id}
                              type="button"
                              onClick={() => toggleNewMember(pegawai)}
                              className={cn(
                                "w-full flex items-center gap-3 p-3 rounded-lg transition-all text-left",
                                selected
                                  ? "bg-emerald-50 border-2 border-emerald-300"
                                  : "bg-white hover:bg-warm-50 border-2 border-transparent"
                              )}
                            >
                              <div
                                className={cn(
                                  "flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors",
                                  selected
                                    ? "bg-emerald-500 border-emerald-500"
                                    : "border-warm-300"
                                )}
                              >
                                {selected && <CheckCircle2 className="h-4 w-4 text-white" />}
                              </div>
                              <AvatarInitials name={pegawai.namaLengkap} size="md" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-navy-900 truncate">
                                  {pegawai.namaLengkap}
                                </p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-xs text-navy-500 font-mono">{pegawai.nip}</span>
                                  <span className="text-xs text-navy-400">•</span>
                                  <span className="text-xs text-navy-500 truncate">{pegawai.jabatan}</span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <DialogFooter className="px-6 pb-6 pt-2 border-t border-warm-100 flex items-center justify-between">
                <Button variant="ghost" onClick={() => setCreateStep(1)} disabled={createMutation.isPending || addAnggotaMutation.isPending}>
                  Kembali
                </Button>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={createMutation.isPending || addAnggotaMutation.isPending}>
                    Batal
                  </Button>
                  <Button onClick={handleCreateFinalSubmit} disabled={createMutation.isPending || addAnggotaMutation.isPending}>
                    {createMutation.isPending || addAnggotaMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Menyimpan...
                      </>
                    ) : (
                      <>Simpan Tim {selectedNewMembers.length > 0 && `(+${selectedNewMembers.length} Akun)`}</>
                    )}
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>Edit Tim</DialogTitle>
            <DialogDescription>
              Ubah informasi tim {selectedTim?.name}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4 py-2">
            <div>
              <Label className="text-navy-700 mb-1.5">Nama Tim</Label>
              <Input
                placeholder="Nama tim"
                {...editForm.register("name")}
                className={cn("rounded-xl border-warm-200", editForm.formState.errors.name && "border-red-400")}
              />
              <FormError message={editForm.formState.errors.name?.message} />
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
              <textarea
                rows={3}
                placeholder="Deskripsi singkat tim"
                {...editForm.register("description")}
                className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
              />
              <FormError message={editForm.formState.errors.description?.message} />
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">
                Pilih IKU <span className="text-red-500">*</span>
              </Label>
              <Controller
                name="ikuIds"
                control={editForm.control}
                render={({ field }) => (
                  <div className={cn("max-h-48 overflow-y-auto border border-warm-200 rounded-xl p-3 space-y-2", editForm.formState.errors.ikuIds && "border-red-400")}>
                    {ikuList.length === 0 ? (
                      <p className="text-sm text-navy-400 text-center py-4">
                        Belum ada IKU. Silakan buat IKU terlebih dahulu.
                      </p>
                    ) : (
                      ikuList.map((iku) => (
                        <div key={iku.id} className="flex items-start gap-3">
                          <Checkbox
                            id={`edit-iku-${iku.id}`}
                            checked={field.value?.includes(iku.id)}
                            onCheckedChange={(checked) => {
                              const current = field.value || [];
                              if (checked) {
                                field.onChange([...current, iku.id]);
                              } else {
                                field.onChange(
                                  current.filter((id: string) => id !== iku.id)
                                );
                              }
                            }}
                          />
                          <Label
                            htmlFor={`edit-iku-${iku.id}`}
                            className="text-sm text-navy-700 font-normal cursor-pointer flex-1"
                          >
                            <span className="font-medium">{iku.code}</span> - {iku.name}
                          </Label>
                        </div>
                      ))
                    )}
                  </div>
                )}
              />
              <FormError message={editForm.formState.errors.ikuIds?.message} />
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <Controller
                  name="isActive"
                  control={editForm.control}
                  render={({ field }) => (
                    <Checkbox
                      id="edit-isActive"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
                <Label
                  htmlFor="edit-isActive"
                  className="text-sm text-navy-700 font-normal cursor-pointer"
                >
                  Tim aktif
                </Label>
              </div>
              <FormError message={editForm.formState.errors.isActive?.message} />
            </div>

            {updateMutation.isError && (
              <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                Gagal mengubah tim. Silakan coba lagi.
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
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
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

      {/* DELETE TIM DIALOG */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-red-600">Hapus Tim</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus tim{" "}
              <strong>{selectedTim?.name}</strong>? Semua anggota akan
              dikeluarkan dari tim ini.
            </DialogDescription>
          </DialogHeader>
          {deleteMutation.isError && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              Gagal menghapus tim. Silakan coba lagi.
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
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Menghapus...
                </>
              ) : (
                "Hapus Tim"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
      <Dialog open={manageMembersOpen} onOpenChange={setManageMembersOpen}>
        <DialogContent className="sm:max-w-5xl rounded-2xl p-0 max-h-[90vh] overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-warm-100">
            <DialogTitle>Kelola Anggota Tim</DialogTitle>
            <DialogDescription>
              Kelola anggota untuk tim {selectedTim?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
            <MemberManagementPanel
              timId={selectedTim?.id ?? ""}
              timName={selectedTim?.name ?? ""}
              members={anggotaList as any}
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
          </div>
        </DialogContent>
      </Dialog>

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
