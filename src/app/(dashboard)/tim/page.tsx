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
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  Loader2,
  AlertTriangle,
  MoreVertical,
  Building2,
} from "lucide-react";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { AvatarGroup } from "@/presentation/components/shared/avatar-group";
import { AddMemberDialog } from "@/presentation/components/shared/add-member-dialog";
import { RemoveMemberDialog } from "@/presentation/components/shared/remove-member-dialog";
import { MemberManagementPanel } from "@/presentation/components/shared/member-management-panel";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Checkbox } from "@/presentation/components/ui/checkbox";
import { Badge } from "@/presentation/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/presentation/components/ui/dropdown-menu";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/presentation/components/ui/collapsible";
import { cn } from "@/shared/utils/cn";
import {
  useTimList,
  useCreateTim,
  useUpdateTim,
  useDeleteTim,
  useAnggotaTimList,
  useAddAnggotaTim,
  useRemoveAnggotaTim,
  type Tim,
  type AnggotaTim,
} from "@/presentation/hooks/use-tim";
import { usePegawaiList } from "@/presentation/hooks/use-pegawai";

// --- Form Schemas ---
const createTimSchema = z.object({
  name: z.string().min(1, "Nama tim wajib diisi").max(255),
  description: z.string().max(1000).optional(),
  isActive: z.boolean().optional().default(true),
});

const updateTimSchema = z.object({
  name: z.string().min(1, "Nama tim wajib diisi").max(255),
  description: z.string().max(1000).optional(),
  isActive: z.boolean().optional(),
});

type CreateFormValues = z.infer<typeof createTimSchema>;
type UpdateFormValues = z.infer<typeof updateTimSchema>;

// --- Team Card Component ---
interface TeamCardProps {
  tim: Tim;
  onEdit: () => void;
  onDelete: () => void;
  onAddMember: () => void;
  onManageMembers: () => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

function TeamCard({
  tim,
  onEdit,
  onDelete,
  onAddMember,
  onManageMembers,
  isExpanded,
  onToggleExpand,
}: TeamCardProps) {
  const memberNames =
    tim.anggota?.slice(0, 3).map((a) => a.pegawai.namaLengkap) ?? [];
  const remainingCount = (tim.anggota?.length ?? 0) - 3;

  return (
    <Card className="overflow-hidden hover:shadow-md transition-shadow">
      <div className="p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-navy-500 to-navy-700 flex items-center justify-center flex-shrink-0">
                <Users2 className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-semibold text-navy-900 truncate">
                  {tim.name}
                </h3>
                <div className="flex items-center gap-2 mt-1">
                  <Badge
                    variant={tim.isActive ? "default" : "secondary"}
                    className="text-xs"
                  >
                    {tim.isActive ? "Aktif" : "Tidak Aktif"}
                  </Badge>
                  <span className="text-xs text-navy-500">
                    {tim.anggota?.length ?? 0} anggota
                  </span>
                </div>
              </div>
            </div>
            {tim.description && (
              <p className="text-sm text-navy-600 line-clamp-2 mt-2">
                {tim.description}
              </p>
            )}
          </div>

          {/* Actions Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="flex-shrink-0 h-8 w-8"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <Pencil className="h-4 w-4 mr-2" />
                Edit Tim
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onAddMember}>
                <Plus className="h-4 w-4 mr-2" />
                Tambah Anggota
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={onDelete}
                className="text-red-600 focus:text-red-600"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Hapus Tim
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Members Preview */}
        {tim.anggota && tim.anggota.length > 0 && (
          <div className="flex items-center justify-between py-3 px-4 bg-warm-50 rounded-lg">
            <div className="flex items-center gap-3">
              <AvatarGroup names={memberNames} max={3} size="sm" />
              <div className="text-sm">
                <p className="text-navy-700 font-medium">
                  {tim.anggota.length} Anggota
                </p>
                {tim.anggota.filter((a) => a.isKetua).length > 0 && (
                  <p className="text-xs text-navy-500">
                    {tim.anggota.filter((a) => a.isKetua).length} Ketua
                  </p>
                )}
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleExpand}
              className="gap-2"
            >
              {isExpanded ? (
                <>
                  Sembunyikan
                  <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  Lihat Detail
                  <ChevronDown className="h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div className="p-3 bg-navy-50 rounded-lg">
            <div className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-navy-600" />
              <span className="text-xs text-navy-600 font-medium">
                RK Ketua
              </span>
            </div>
            <p className="text-xl font-bold text-navy-900 mt-1">
              {tim._count?.rkKetua ?? 0}
            </p>
          </div>
          <div className="p-3 bg-emerald-50 rounded-lg">
            <div className="flex items-center gap-2">
              <Users2 className="h-4 w-4 text-emerald-600" />
              <span className="text-xs text-emerald-600 font-medium">
                Anggota
              </span>
            </div>
            <p className="text-xl font-bold text-emerald-900 mt-1">
              {tim.anggota?.length ?? 0}
            </p>
          </div>
        </div>
      </div>

      {/* Expanded Member Management */}
      <Collapsible open={isExpanded}>
        <CollapsibleContent>
          <div className="border-t border-warm-100 p-6 bg-warm-50/50">
            <Button
              onClick={onManageMembers}
              className="w-full"
              variant="outline"
            >
              <Users2 className="h-4 w-4 mr-2" />
              Kelola Anggota Tim
            </Button>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

// --- Main Page Component ---
export default function TimManagementPage() {
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [removeMemberOpen, setRemoveMemberOpen] = useState(false);
  const [manageMembersOpen, setManageMembersOpen] = useState(false);
  const [selectedTim, setSelectedTim] = useState<Tim | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<AnggotaTim | null>(null);
  const [expandedTeam, setExpandedTeam] = useState<string | null>(null);

  // Queries
  const timRes = useTimList({});
  const pegawaiRes = usePegawaiList({});
  const anggotaRes = useAnggotaTimList(selectedTim?.id ?? "");

  // Mutations
  const createMutation = useCreateTim();
  const updateMutation = useUpdateTim();
  const deleteMutation = useDeleteTim();
  const addAnggotaMutation = useAddAnggotaTim();
  const removeMutation = useRemoveAnggotaTim();

  const timList = timRes.data?.data ?? [];
  const pegawaiList = pegawaiRes.data?.data ?? [];
  const anggotaList = anggotaRes.data?.data ?? [];

  // Filtered teams
  const filteredTeams = useMemo(() => {
    if (!search) return timList;
    const q = search.toLowerCase();
    return timList.filter((t: Tim) => t.name.toLowerCase().includes(q));
  }, [timList, search]);

  // Statistics
  const stats = useMemo(() => {
    const total = timList.length;
    const active = timList.filter((t: Tim) => t.isActive).length;
    const totalAnggota = timList.reduce(
      (sum: number, t: Tim) => sum + (t.anggota?.length ?? 0),
      0,
    );
    const totalRK = timList.reduce(
      (sum: number, t: Tim) => sum + (t._count?.rkKetua ?? 0),
      0,
    );
    return { total, active, totalAnggota, totalRK };
  }, [timList]);

  // Forms
  const createForm = useForm<CreateFormValues>({
    resolver: zodResolver(createTimSchema),
    defaultValues: { isActive: true },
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
      });
      setCreateOpen(false);
      createForm.reset();
    } catch {
      // Error handled by mutation
    }
  });

  function openEdit(tim: Tim) {
    setSelectedTim(tim);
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
    setSelectedTim(tim);
    setDeleteOpen(true);
  }

  async function handleDelete() {
    if (!selectedTim) return;
    try {
      await deleteMutation.mutateAsync(selectedTim.id);
      setDeleteOpen(false);
      setSelectedTim(null);
    } catch {
      // Error handled by mutation
    }
  }

  function openAddMember(tim: Tim) {
    setSelectedTim(tim);
    setAddMemberOpen(true);
  }

  function openManageMembers(tim: Tim) {
    setSelectedTim(tim);
    setManageMembersOpen(true);
  }

  const availablePegawai = useMemo(() => {
    if (!selectedTim?.anggota) return pegawaiList;
    const existingIds = new Set(selectedTim.anggota.map((a) => a.pegawai.id));
    return pegawaiList.filter((p: any) => !existingIds.has(p.id));
  }, [pegawaiList, selectedTim]);

  const handleAddMembers = async (
    members: { pegawaiId: string; isKetua: boolean }[],
  ) => {
    if (!selectedTim) return;

    // Add members sequentially
    for (const member of members) {
      await addAnggotaMutation.mutateAsync({
        timId: selectedTim.id,
        pegawaiId: member.pegawaiId,
        isKetua: member.isKetua,
      });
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
      // Refresh anggota list if manage members dialog is open
      if (manageMembersOpen) {
        await anggotaRes.refetch();
      }
    } catch (error) {
      console.error("Failed to remove member:", error);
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
          trend={stats.active > 0 ? "up" : undefined}
          trendValue={`${stats.active} aktif`}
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

      {/* Search and Actions */}
      <div className="flex items-center gap-4 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
          <Input
            placeholder="Cari tim..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 rounded-xl border-warm-200"
          />
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Buat Tim Baru
        </Button>
      </div>

      {/* Teams Grid */}
      {timRes.isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-navy-400" />
        </div>
      ) : filteredTeams.length === 0 ? (
        <EmptyState
          icon={Users2}
          title={search ? "Tim tidak ditemukan" : "Belum ada tim"}
          description={
            search
              ? "Coba gunakan kata kunci lain"
              : "Buat tim pertama untuk mulai mengelola anggota"
          }
          action={
            !search && (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Buat Tim Baru
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredTeams.map((tim: Tim) => (
            <TeamCard
              key={tim.id}
              tim={tim}
              onEdit={() => openEdit(tim)}
              onDelete={() => openDelete(tim)}
              onAddMember={() => openAddMember(tim)}
              onManageMembers={() => openManageMembers(tim)}
              isExpanded={expandedTeam === tim.id}
              onToggleExpand={() =>
                setExpandedTeam(expandedTeam === tim.id ? null : tim.id)
              }
            />
          ))}
        </div>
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
        timName={selectedTim?.name ?? ""}
        currentMembers={selectedTim?.anggota ?? []}
        availablePegawai={availablePegawai}
        onAddMembers={handleAddMembers}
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
            />
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
