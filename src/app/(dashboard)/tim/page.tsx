"use client";

import { useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
} from "lucide-react";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { AvatarGroup } from "@/presentation/components/shared/avatar-group";
import { AddMemberDialog } from "@/presentation/components/shared/add-member-dialog";
import { RemoveMemberDialog } from "@/presentation/components/shared/remove-member-dialog";
import { MemberManagementPanel } from "@/presentation/components/shared/member-management-panel";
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

// --- Form Schemas ---
const createTimSchema = z.object({
  name: z.string().min(1, "Nama tim wajib diisi").max(255),
  description: z.string().max(1000).optional(),
  isActive: z.boolean().optional().default(true),
  ikuIds: z.array(z.string()).min(1, "Pilih minimal 1 IKU"),
});

const updateTimSchema = z.object({
  name: z.string().min(1, "Nama tim wajib diisi").max(255),
  description: z.string().max(1000).optional(),
  isActive: z.boolean().optional(),
});

type CreateFormValues = z.infer<typeof createTimSchema>;
type UpdateFormValues = z.infer<typeof updateTimSchema>;

// --- Main Page Component ---
export default function TimManagementPage() {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [removeMemberOpen, setRemoveMemberOpen] = useState(false);
  const [manageMembersOpen, setManageMembersOpen] = useState(false);
  const [selectedTimId, setSelectedTimId] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<AnggotaTim | null>(null);

  // Queries
  const timRes = useTimList({});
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

  // Filtered teams
  const filteredTeams = useMemo(() => {
    let result = timList;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((t: Tim) => t.name.toLowerCase().includes(q));
    }
    if (filterStatus === "active") {
      result = result.filter((t: Tim) => t.isActive);
    } else if (filterStatus === "inactive") {
      result = result.filter((t: Tim) => !t.isActive);
    }
    return result;
  }, [timList, search, filterStatus]);

  // Statistics
  const stats = useMemo(() => {
    const total = timList.length;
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
  }, [timList]);

  // Forms
  const createForm = useForm<CreateFormValues>({
    resolver: zodResolver(createTimSchema),
    defaultValues: { isActive: true, ikuIds: [] },
  });

  const editForm = useForm<UpdateFormValues>({
    resolver: zodResolver(updateTimSchema),
  });

  // Handlers
  const handleCreate = createForm.handleSubmit(async (data) => {
    try {
      await createMutation.mutateAsync({
        name: data.name,
        description: data.description || undefined,
        isActive: data.isActive,
        ikuIds: data.ikuIds,
      });
      setCreateOpen(false);
      createForm.reset();
    } catch {
      // Error handled by mutation
    }
  });

  function openEdit(tim: Tim) {
    setSelectedTimId(tim.id);
    editForm.reset({
      name: tim.name,
      description: tim.description ?? "",
      isActive: tim.isActive,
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

  const availablePegawai = useMemo(() => {
    // Show all active employees (AddMemberDialog will handle disabling existing ones)
    return pegawaiList.filter((p: any) => p.status === "AKTIF");
  }, [pegawaiList]);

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
    <AppShell
      title="Manajemen Tim"
      description="Kelola tim dan anggota untuk koordinasi rencana kinerja"
    >
      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <StatCard
          title="Total Tim"
          value={stats.total}
          icon={Users2}
          trend={stats.active > 0 ? { value: `${stats.active} aktif`, positive: true } : undefined}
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
        <Button onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          Tambah Tim
        </Button>
      </div>

      {/* Teams Table */}
      {timRes.isLoading ? (
        <Card className="border-warm-200 p-12">
          <div className="flex flex-col items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
            <p className="text-sm text-navy-500">Memuat data tim...</p>
          </div>
        </Card>
      ) : filteredTeams.length === 0 ? (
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
              !search ? (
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
                {filteredTeams.map((tim: Tim) => {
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
                          <div className="flex items-center gap-2">
                            <AvatarGroup names={memberNames} max={3} size="sm" />
                            <span className="text-xs text-navy-500 font-medium">
                              {tim.anggota.length}
                            </span>
                          </div>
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
                          </div>
                        </TooltipProvider>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-6 py-3 border-t border-warm-100">
            <p className="text-xs text-navy-400">
              Menampilkan {filteredTeams.length} dari {timList.length} tim
            </p>
          </div>
        </Card>
      )}

      {/* CREATE TIM DIALOG */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>Buat Tim Baru</DialogTitle>
            <DialogDescription>
              Buat tim baru untuk koordinasi rencana kinerja
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 py-2">
            <div>
              <Label className="text-navy-700 mb-1.5">Nama Tim</Label>
              <Input
                placeholder="Contoh: Tim Survei Ekonomi"
                className="rounded-xl border-warm-200"
                {...createForm.register("name")}
              />
              {createForm.formState.errors.name && (
                <p className="text-xs text-red-500 mt-1">
                  {createForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
              <textarea
                rows={3}
                placeholder="Deskripsi singkat tim"
                className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
                {...createForm.register("description")}
              />
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">
                Pilih IKU <span className="text-red-500">*</span>
              </Label>
              <div className="max-h-48 overflow-y-auto border border-warm-200 rounded-xl p-3 space-y-2">
                {ikuList.length === 0 ? (
                  <p className="text-sm text-navy-400 text-center py-4">
                    Belum ada IKU. Silakan buat IKU terlebih dahulu.
                  </p>
                ) : (
                  ikuList.map((iku) => (
                    <div key={iku.id} className="flex items-start gap-3">
                      <Checkbox
                        id={`iku-${iku.id}`}
                        checked={createForm.watch("ikuIds")?.includes(iku.id)}
                        onCheckedChange={(checked) => {
                          const current = createForm.watch("ikuIds") || [];
                          if (checked) {
                            createForm.setValue("ikuIds", [...current, iku.id]);
                          } else {
                            createForm.setValue(
                              "ikuIds",
                              current.filter((id) => id !== iku.id)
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
              {createForm.formState.errors.ikuIds && (
                <p className="text-xs text-red-500 mt-1">
                  {createForm.formState.errors.ikuIds.message}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Checkbox
                id="create-isActive"
                checked={createForm.watch("isActive")}
                onCheckedChange={(checked) =>
                  createForm.setValue("isActive", !!checked)
                }
              />
              <Label
                htmlFor="create-isActive"
                className="text-sm text-navy-700 font-normal cursor-pointer"
              >
                Tim aktif
              </Label>
            </div>

            <div className="bg-sky-50 border border-sky-200 rounded-lg p-3 flex gap-3">
              <AlertTriangle className="h-5 w-5 text-sky-600 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm text-sky-800 font-medium mb-1">
                  Langkah Selanjutnya
                </p>
                <p className="text-xs text-sky-700">
                  Setelah tim dibuat, tambahkan anggota menggunakan tombol
                  &quot;Tambah Anggota&quot;
                </p>
              </div>
            </div>

            {createMutation.isError && (
              <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                Gagal membuat tim. Silakan coba lagi.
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
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Menyimpan...
                  </>
                ) : (
                  "Buat Tim"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT TIM DIALOG */}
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
                className="rounded-xl border-warm-200"
                {...editForm.register("name")}
              />
              {editForm.formState.errors.name && (
                <p className="text-xs text-red-500 mt-1">
                  {editForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
              <textarea
                rows={3}
                placeholder="Deskripsi singkat tim"
                className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
                {...editForm.register("description")}
              />
            </div>
            <div className="flex items-center gap-3">
              <Checkbox
                id="edit-isActive"
                checked={editForm.watch("isActive")}
                onCheckedChange={(checked) =>
                  editForm.setValue("isActive", !!checked)
                }
              />
              <Label
                htmlFor="edit-isActive"
                className="text-sm text-navy-700 font-normal cursor-pointer"
              >
                Tim aktif
              </Label>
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
    </AppShell>
  );
}
