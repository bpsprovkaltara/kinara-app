"use client";

import { useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Search,
  Plus,
  SlidersHorizontal,
  Users2,
  FolderKanban,
  ChevronDown,
  Pencil,
  Trash2,
  UserPlus,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { AvatarGroup } from "@/presentation/components/shared/avatar-group";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { StatCard } from "@/presentation/components/shared/stat-card";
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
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

// --- Helper: generate initials + color ---

const bgColors = [
  "bg-navy-800",
  "bg-amber-600",
  "bg-navy-600",
  "bg-emerald-600",
  "bg-sky-600",
  "bg-purple-600",
  "bg-rose-600",
  "bg-teal-600",
];

function getTeamInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function getTeamColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++)
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  return bgColors[Math.abs(hash) % bgColors.length];
}

// --- Anggota Sub-Component (lazy loaded per expanded team) ---

function AnggotaSection({
  tim,
  onAddClick,
}: {
  tim: Tim;
  onAddClick: () => void;
}) {
  const { data: anggotaRes, isLoading } = useAnggotaTimList(tim.id);
  const removeMutation = useRemoveAnggotaTim();
  const [removeTarget, setRemoveTarget] = useState<AnggotaTim | null>(null);

  const anggotaList = anggotaRes?.data ?? [];

  return (
    <div className="border-t border-warm-100">
      <div className="px-6 py-3 flex items-center justify-between bg-warm-50/50">
        <h4 className="text-sm font-semibold text-navy-700">
          Anggota Tim ({anggotaList.length})
        </h4>
        <Button
          variant="outline"
          size="sm"
          className="border-warm-200"
          onClick={onAddClick}
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Anggota
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-navy-400" />
          <span className="ml-2 text-sm text-navy-500">Memuat anggota...</span>
        </div>
      ) : anggotaList.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-sm text-navy-400">Belum ada anggota</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={onAddClick}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Tambah Anggota Pertama
          </Button>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-warm-50 hover:bg-warm-50">
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Anggota
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                NIP
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Jabatan
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Role
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {anggotaList.map((a) => (
              <TableRow key={a.id} className="hover:bg-warm-50/50">
                <TableCell className="px-6 py-3">
                  <div className="flex items-center gap-3">
                    <AvatarInitials
                      name={a.pegawai?.namaLengkap ?? "?"}
                      size="md"
                    />
                    <span className="font-medium text-navy-900">
                      {a.pegawai?.namaLengkap ?? "-"}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="px-6 py-3 text-navy-500 font-mono text-xs">
                  {a.pegawai?.nip ?? "-"}
                </TableCell>
                <TableCell className="px-6 py-3 text-navy-600">
                  {a.pegawai?.jabatan ?? "-"}
                </TableCell>
                <TableCell className="px-6 py-3">
                  <Badge
                    variant="outline"
                    className={cn(
                      "rounded-full text-[11px]",
                      a.isKetua
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-navy-50 text-navy-600 border-navy-200",
                    )}
                  >
                    {a.isKetua ? "Ketua" : "Anggota"}
                  </Badge>
                </TableCell>
                <TableCell className="px-6 py-3">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-400 hover:text-red-600 hover:bg-red-50"
                    onClick={() => setRemoveTarget(a)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {/* Remove Anggota Confirmation */}
      <Dialog open={!!removeTarget} onOpenChange={() => setRemoveTarget(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-red-600">Hapus Anggota</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus{" "}
              <strong>{removeTarget?.pegawai?.namaLengkap}</strong> dari tim
              ini?
            </DialogDescription>
          </DialogHeader>
          {removeMutation.isError && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              Gagal menghapus anggota. Silakan coba lagi.
            </p>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRemoveTarget(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              disabled={removeMutation.isPending}
              onClick={async () => {
                if (!removeTarget) return;
                try {
                  await removeMutation.mutateAsync({
                    timId: tim.id,
                    anggotaId: removeTarget.id,
                  });
                  setRemoveTarget(null);
                } catch {
                  // handled by mutation state
                }
              }}
            >
              {removeMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menghapus...
                </>
              ) : (
                "Hapus Anggota"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// --- Main Page ---

export default function TimPage() {
  // State
  const [search, setSearch] = useState("");
  const [expandedTeam, setExpandedTeam] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addAnggotaOpen, setAddAnggotaOpen] = useState(false);
  const [selectedTim, setSelectedTim] = useState<Tim | null>(null);

  // Add anggota state
  const [addPegawaiId, setAddPegawaiId] = useState("");
  const [addIsKetua, setAddIsKetua] = useState(false);

  // Queries
  const filters: Record<string, string> = {};
  const { data: timRes, isLoading, isError } = useTimList(filters);
  const { data: pegawaiRes } = usePegawaiList();

  // Mutations
  const createMutation = useCreateTim();
  const updateMutation = useUpdateTim();
  const deleteMutation = useDeleteTim();
  const addAnggotaMutation = useAddAnggotaTim();

  // Data
  const timList = useMemo(() => timRes?.data ?? [], [timRes?.data]);
  const pegawaiList = useMemo(
    () => pegawaiRes?.data ?? [],
    [pegawaiRes?.data],
  );

  // Client-side search
  const filteredTeams = useMemo(() => {
    if (!search.trim()) return timList;
    const q = search.toLowerCase();
    return timList.filter((t) => t.name.toLowerCase().includes(q));
  }, [timList, search]);

  // Stats
  const stats = useMemo(() => {
    const total = timList.length;
    const active = timList.filter((t) => t.isActive).length;
    const totalAnggota = timList.reduce(
      (sum, t) => sum + (t.anggota?.length ?? 0),
      0,
    );
    const totalProyek = timList.reduce(
      (sum, t) => sum + (t._count?.rkKetua ?? 0),
      0,
    );
    return { total, active, totalAnggota, totalProyek };
  }, [timList]);

  // --- Create Form ---
  const createForm = useForm<CreateFormValues>({
    resolver: zodResolver(createTimSchema),
    defaultValues: { isActive: true },
  });

  const handleCreate = createForm.handleSubmit(async (values) => {
    try {
      const result = await createMutation.mutateAsync({
        ...values,
        description: values.description || undefined,
        ikuIds: [], // Added to match interface, backup file doesn't have IKU selection UI
      });
      setCreateOpen(false);
      createForm.reset();

      // Auto-open add anggota dialog after successful creation
      if (result?.data) {
        setSelectedTim(result.data as Tim);
        setAddPegawaiId("");
        setAddIsKetua(false);
        setAddAnggotaOpen(true);
      }
    } catch {
      // handled by mutation state
    }
  });

  // --- Edit Form ---
  const editForm = useForm<UpdateFormValues>({
    resolver: zodResolver(updateTimSchema),
  });

  function openEdit(tim: Tim) {
    setSelectedTim(tim);
    editForm.reset({
      name: tim.name,
      description: tim.description || "",
      isActive: tim.isActive,
    });
    setEditOpen(true);
  }

  const handleUpdate = editForm.handleSubmit(async (values) => {
    if (!selectedTim) return;
    try {
      await updateMutation.mutateAsync({
        id: selectedTim.id,
        ...values,
        description: values.description || undefined,
      });
      setEditOpen(false);
      setSelectedTim(null);
    } catch {
      // handled by mutation state
    }
  });

  // --- Delete ---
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
      if (expandedTeam === selectedTim.id) setExpandedTeam(null);
    } catch {
      // handled by mutation state
    }
  }

  // --- Add Anggota ---
  function openAddAnggota(tim: Tim) {
    setSelectedTim(tim);
    setAddPegawaiId("");
    setAddIsKetua(false);
    setAddAnggotaOpen(true);
  }

  async function handleAddAnggota() {
    if (!selectedTim || !addPegawaiId) return;
    try {
      await addAnggotaMutation.mutateAsync({
        timId: selectedTim.id,
        pegawaiId: addPegawaiId,
        isKetua: addIsKetua,
      });
      // Reset form but keep dialog open for adding more members
      setAddPegawaiId("");
      setAddIsKetua(false);
    } catch {
      // handled by mutation state
    }
  }

  // Close add anggota dialog
  function closeAddAnggota() {
    setAddAnggotaOpen(false);
    setSelectedTim(null);
    setAddPegawaiId("");
    setAddIsKetua(false);
  }

  // Filter pegawai who are not already in the selected team
  const availablePegawai = useMemo(() => {
    if (!selectedTim?.anggota) return pegawaiList;
    const existingIds = new Set(selectedTim.anggota.map((a) => a.pegawai.id));
    return pegawaiList.filter((p: any) => !existingIds.has(p.id));
  }, [pegawaiList, selectedTim]);

  return (
    <AppShell title="Tim" description="Kelola tim dan anggota">
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Tim"
            value={stats.total}
            icon={Users2}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
          />
          <StatCard
            title="Tim Aktif"
            value={stats.active}
            icon={Users2}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
          />
          <StatCard
            title="Total Anggota"
            value={stats.totalAnggota}
            icon={UserPlus}
            iconBgColor="bg-sky-50"
            iconColor="text-sky-700"
          />
          <StatCard
            title="RK Ketua"
            value={stats.totalProyek}
            icon={FolderKanban}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-700"
          />
        </div>

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari tim..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 w-64 border-warm-200 rounded-lg"
              />
            </div>
            <Button variant="outline" size="sm" className="border-warm-200">
              <SlidersHorizontal className="h-4 w-4" />
              Filter
            </Button>
          </div>
          <Button
            onClick={() => {
              createForm.reset();
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Buat Tim Baru
          </Button>
        </div>

        {/* Loading */}
        {isLoading && (
          <Card className="border-warm-200 p-12">
            <div className="flex flex-col items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
              <p className="text-sm text-navy-500">Memuat data tim...</p>
            </div>
          </Card>
        )}

        {/* Error */}
        {isError && (
          <Card className="border-warm-200 p-12">
            <div className="flex flex-col items-center justify-center">
              <AlertTriangle className="h-8 w-8 text-red-400 mb-3" />
              <p className="text-sm text-red-600">Gagal memuat data tim</p>
            </div>
          </Card>
        )}

        {/* Empty */}
        {!isLoading && !isError && filteredTeams.length === 0 && (
          <Card className="border-warm-200">
            <EmptyState
              icon={Users2}
              title={search ? "Tim tidak ditemukan" : "Belum ada tim"}
              description={
                search
                  ? "Coba ubah kata kunci pencarian"
                  : "Mulai dengan membuat tim baru"
              }
              action={
                !search ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      createForm.reset();
                      setCreateOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Buat Tim Baru
                  </Button>
                ) : undefined
              }
            />
          </Card>
        )}

        {/* Teams grid */}
        {!isLoading && !isError && filteredTeams.length > 0 && (
          <div className="grid grid-cols-1 gap-4">
            {filteredTeams.map((team) => {
              const isExpanded = expandedTeam === team.id;
              const memberNames =
                team.anggota?.map((a) => a.pegawai.namaLengkap) ?? [];

              return (
                <Card key={team.id} className="border-warm-200 overflow-hidden">
                  {/* Team header */}
                  <div
                    className="px-6 py-5 cursor-pointer hover:bg-warm-50/50 transition-colors"
                    onClick={() => setExpandedTeam(isExpanded ? null : team.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div
                          className={cn(
                            "w-12 h-12 rounded-xl flex items-center justify-center text-sm font-bold text-white",
                            getTeamColor(team.id),
                          )}
                        >
                          {getTeamInitials(team.name)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-semibold text-navy-900">
                              {team.name}
                            </h3>
                            <StatusBadge
                              status={team.isActive ? "AKTIF" : "DRAFT"}
                            />
                          </div>
                          <div className="flex items-center gap-4 mt-1 text-sm text-navy-500">
                            <span className="flex items-center gap-1">
                              <Users2 className="h-3.5 w-3.5" />
                              {team.anggota?.length ?? 0} anggota
                            </span>
                            <span className="flex items-center gap-1">
                              <FolderKanban className="h-3.5 w-3.5" />
                              {team._count?.rkKetua ?? 0} RK Ketua
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        {memberNames.length > 0 && (
                          <div className="hidden sm:flex items-center gap-3">
                            <AvatarGroup
                              names={memberNames}
                              max={4}
                              size="sm"
                            />
                          </div>
                        )}
                        <TooltipProvider delayDuration={300}>
                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => openEdit(team)}
                                >
                                  <Pencil className="h-3.5 w-3.5 text-navy-400" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Edit Tim</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => openAddAnggota(team)}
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
                                  className="h-8 w-8"
                                  onClick={() => openDelete(team)}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-red-400" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Hapus Tim</TooltipContent>
                            </Tooltip>
                          </div>
                        </TooltipProvider>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 text-navy-400 transition-transform",
                            isExpanded && "rotate-180",
                          )}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Expanded anggota section */}
                  {isExpanded && (
                    <AnggotaSection
                      tim={team}
                      onAddClick={() => openAddAnggota(team)}
                    />
                  )}
                </Card>
              );
            })}
          </div>
        )}

        {/* ==================== CREATE TIM DIALOG ==================== */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Buat Tim Baru</DialogTitle>
              <DialogDescription>
                Buat tim baru untuk koordinasi rencana kinerja.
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

              {/* Info about next step */}
              <div className="bg-sky-50 border border-sky-200 rounded-lg p-3 flex gap-3">
                <div className="flex-shrink-0 mt-0.5">
                  <svg
                    className="h-5 w-5 text-sky-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-sm text-sky-800 font-medium mb-1">
                    Langkah Selanjutnya
                  </p>
                  <p className="text-xs text-sky-700">
                    Setelah tim dibuat, Anda akan diminta untuk menambahkan
                    anggota tim. Anda dapat menambahkan beberapa anggota secara
                    berurutan.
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
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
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

        {/* ==================== EDIT TIM DIALOG ==================== */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Edit Tim</DialogTitle>
              <DialogDescription>
                Ubah informasi tim {selectedTim?.name}.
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
                      <Loader2 className="h-4 w-4 animate-spin" />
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

        {/* ==================== DELETE TIM DIALOG ==================== */}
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
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  "Hapus Tim"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ==================== ADD ANGGOTA DIALOG ==================== */}
        <Dialog
          open={addAnggotaOpen}
          onOpenChange={(open) => {
            if (!open) closeAddAnggota();
          }}
        >
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Tambah Anggota Tim</DialogTitle>
              <DialogDescription>
                Tambahkan pegawai ke tim{" "}
                <span className="font-semibold text-navy-900">
                  {selectedTim?.name}
                </span>
                . Anda dapat menambahkan beberapa anggota secara berurutan.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {/* Current members summary */}
              {selectedTim &&
                selectedTim.anggota &&
                selectedTim.anggota.length > 0 && (
                  <div className="bg-navy-50 rounded-lg p-3">
                    <p className="text-xs text-navy-600 font-medium mb-2">
                      Anggota saat ini ({selectedTim.anggota.length}):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedTim.anggota.map((a) => (
                        <Badge
                          key={a.id}
                          variant={a.isKetua ? "default" : "secondary"}
                          className="text-xs"
                        >
                          {a.pegawai.namaLengkap}
                          {a.isKetua && " (Ketua)"}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

              {availablePegawai.length === 0 ? (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-center">
                  <Users2 className="h-8 w-8 text-amber-600 mx-auto mb-2" />
                  <p className="text-sm text-amber-800 font-medium mb-1">
                    Tidak Ada Pegawai Tersedia
                  </p>
                  <p className="text-xs text-amber-700">
                    Semua pegawai sudah menjadi anggota tim ini, atau belum ada
                    data pegawai di sistem.
                  </p>
                </div>
              ) : (
                <div>
                  <Label className="text-navy-700 mb-1.5">Pilih Pegawai</Label>
                  <Select value={addPegawaiId} onValueChange={setAddPegawaiId}>
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue placeholder="Pilih pegawai..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availablePegawai.map((p: any) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.namaLengkap} - {p.jabatan}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {availablePegawai.length > 0 && (
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="add-isKetua"
                    checked={addIsKetua}
                    onCheckedChange={(checked) => setAddIsKetua(!!checked)}
                  />
                  <Label
                    htmlFor="add-isKetua"
                    className="text-sm text-navy-700 font-normal cursor-pointer"
                  >
                    Jadikan Ketua Tim
                  </Label>
                </div>
              )}

              {addAnggotaMutation.isSuccess &&
                !addAnggotaMutation.isPending && (
                  <p className="text-sm text-emerald-600 bg-emerald-50 p-3 rounded-lg flex items-center gap-2">
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    Anggota berhasil ditambahkan! Anda dapat menambahkan anggota
                    lain atau klik Selesai.
                  </p>
                )}

              {addAnggotaMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal menambahkan anggota. Mungkin pegawai sudah terdaftar di
                  tim ini.
                </p>
              )}
            </div>
            <DialogFooter className="flex-col sm:flex-row gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeAddAnggota}
                className="order-2 sm:order-1"
              >
                Selesai
              </Button>
              <Button
                type="button"
                onClick={handleAddAnggota}
                disabled={
                  addAnggotaMutation.isPending ||
                  !addPegawaiId ||
                  availablePegawai.length === 0
                }
                className="order-1 sm:order-2"
              >
                {addAnggotaMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Menambahkan...
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4 mr-2" />
                    Tambah Anggota
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
