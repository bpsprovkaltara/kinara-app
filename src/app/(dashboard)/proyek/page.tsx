"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Search,
  Plus,
  SlidersHorizontal,
  Pencil,
  Eye,
  Trash2,
  FolderKanban,
  Loader2,
  AlertTriangle,
  Calendar,
} from "lucide-react";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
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
import {
  useProyekList,
  useCreateProyek,
  useUpdateProyek,
  useDeleteProyek,
  type Proyek,
} from "@/presentation/hooks/use-proyek";
import { useRKKetuaList } from "@/presentation/hooks/use-rk-ketua";
import { usePegawaiList } from "@/presentation/hooks/use-pegawai";

// --- Zod schemas for form validation ---

const createProyekSchema = z.object({
  code: z.string().min(1, "Kode proyek wajib diisi").max(50),
  name: z.string().min(1, "Nama proyek wajib diisi").max(500),
  description: z.string().max(2000).optional(),
  rkKetuaId: z.string().min(1, "RK Ketua wajib dipilih"),
  picId: z.string().min(1, "PIC wajib dipilih"),
  status: z.enum(["DRAFT", "BERJALAN", "SELESAI", "DIBATALKAN"]).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

const updateProyekSchema = z.object({
  name: z.string().min(1, "Nama proyek wajib diisi").max(500),
  description: z.string().max(2000).optional(),
  picId: z.string().min(1, "PIC wajib dipilih"),
  status: z.enum(["DRAFT", "BERJALAN", "SELESAI", "DIBATALKAN"]),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

type CreateFormValues = z.infer<typeof createProyekSchema>;
type UpdateFormValues = z.infer<typeof updateProyekSchema>;

// --- Helper ---

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// --- Page Component ---

export default function ProyekPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedProyek, setSelectedProyek] = useState<Proyek | null>(null);

  // Queries
  const { data: proyekRes, isLoading, isError } = useProyekList();
  const { data: rkKetuaRes } = useRKKetuaList();
  const { data: pegawaiRes } = usePegawaiList();

  // Mutations
  const createMutation = useCreateProyek();
  const updateMutation = useUpdateProyek();
  const deleteMutation = useDeleteProyek();

  // Data
  const proyekList = proyekRes?.data ?? [];
  const rkKetuaList = rkKetuaRes?.data ?? [];
  const pegawaiList = pegawaiRes?.data?.data ?? [];

  // Client-side search filter
  const filteredData = useMemo(() => {
    if (!searchQuery.trim()) return proyekList;
    const q = searchQuery.toLowerCase();
    return proyekList.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.pic?.namaLengkap?.toLowerCase().includes(q),
    );
  }, [proyekList, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const total = proyekList.length;
    const berjalan = proyekList.filter((p) => p.status === "BERJALAN").length;
    const draft = proyekList.filter((p) => p.status === "DRAFT").length;
    const selesai = proyekList.filter((p) => p.status === "SELESAI").length;
    return { total, berjalan, draft, selesai };
  }, [proyekList]);

  // --- Create Form ---
  const createForm = useForm<CreateFormValues>({
    resolver: zodResolver(createProyekSchema),
    defaultValues: { status: "DRAFT" },
  });

  const handleCreate = createForm.handleSubmit(async (values) => {
    try {
      await createMutation.mutateAsync({
        ...values,
        description: values.description || undefined,
        startDate: values.startDate || undefined,
        endDate: values.endDate || undefined,
      });
      setCreateOpen(false);
      createForm.reset();
    } catch {
      // Error handled by mutation state
    }
  });

  // --- Edit Form ---
  const editForm = useForm<UpdateFormValues>({
    resolver: zodResolver(updateProyekSchema),
  });

  function openEdit(proyek: Proyek) {
    setSelectedProyek(proyek);
    editForm.reset({
      name: proyek.name,
      description: proyek.description || "",
      picId: proyek.picId,
      status: proyek.status as UpdateFormValues["status"],
      startDate: proyek.startDate ? proyek.startDate.split("T")[0] : "",
      endDate: proyek.endDate ? proyek.endDate.split("T")[0] : "",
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
        startDate: values.startDate || undefined,
        endDate: values.endDate || undefined,
      });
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

  return (
    <AppShell title="Proyek" description="Daftar proyek kinerja aktif">
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Proyek"
            value={stats.total}
            icon={FolderKanban}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
          />
          <StatCard
            title="Berjalan"
            value={stats.berjalan}
            icon={Loader2}
            iconBgColor="bg-sky-50"
            iconColor="text-sky-700"
          />
          <StatCard
            title="Draft"
            value={stats.draft}
            icon={Pencil}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-700"
          />
          <StatCard
            title="Selesai"
            value={stats.selesai}
            icon={Calendar}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
          />
        </div>

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari proyek..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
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
            Tambah Proyek
          </Button>
        </div>

        {/* Loading State */}
        {isLoading && (
          <Card className="border-warm-200 p-12">
            <div className="flex flex-col items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
              <p className="text-sm text-navy-500">Memuat data proyek...</p>
            </div>
          </Card>
        )}

        {/* Error State */}
        {isError && (
          <Card className="border-warm-200 p-12">
            <div className="flex flex-col items-center justify-center">
              <AlertTriangle className="h-8 w-8 text-red-400 mb-3" />
              <p className="text-sm text-red-600">Gagal memuat data proyek</p>
            </div>
          </Card>
        )}

        {/* Empty State */}
        {!isLoading && !isError && filteredData.length === 0 && (
          <Card className="border-warm-200">
            <EmptyState
              icon={FolderKanban}
              title={
                searchQuery ? "Proyek tidak ditemukan" : "Belum ada proyek"
              }
              description={
                searchQuery
                  ? "Coba ubah kata kunci pencarian"
                  : "Mulai dengan membuat proyek baru"
              }
              action={
                !searchQuery ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      createForm.reset();
                      setCreateOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Tambah Proyek
                  </Button>
                ) : undefined
              }
            />
          </Card>
        )}

        {/* Table */}
        {!isLoading && !isError && filteredData.length > 0 && (
          <Card className="border-warm-200 overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-warm-50 hover:bg-warm-50">
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Proyek
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Tim
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      PIC
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Status
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Tanggal
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 text-center">
                      RK Anggota
                    </TableHead>
                    <TableHead className="px-6 w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((proyek) => (
                    <TableRow key={proyek.id} className="hover:bg-warm-50/50">
                      <TableCell className="px-6 py-3.5">
                        <Link
                          href={`/proyek/${proyek.id}`}
                          className="block group"
                        >
                          <p className="font-medium text-navy-900 group-hover:text-navy-700 transition-colors">
                            {proyek.name}
                          </p>
                          <p className="text-xs text-navy-400 mt-0.5">
                            {proyek.code}
                            {proyek.rkKetua && (
                              <> &middot; {proyek.rkKetua.code}</>
                            )}
                          </p>
                        </Link>
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-navy-500">
                        {proyek.rkKetua?.tim?.name ?? "-"}
                      </TableCell>
                      <TableCell className="px-6 py-3.5">
                        {proyek.pic ? (
                          <div className="flex items-center gap-2">
                            <AvatarInitials
                              name={proyek.pic.namaLengkap}
                              size="sm"
                            />
                            <span className="text-navy-700">
                              {proyek.pic.namaLengkap}
                            </span>
                          </div>
                        ) : (
                          <span className="text-navy-400">-</span>
                        )}
                      </TableCell>
                      <TableCell className="px-6 py-3.5">
                        <StatusBadge status={proyek.status} />
                      </TableCell>
                      <TableCell className="px-6 py-3.5">
                        <div className="text-sm text-navy-600">
                          {formatDate(proyek.startDate)}
                        </div>
                        {proyek.endDate && (
                          <div className="text-xs text-navy-400">
                            s.d. {formatDate(proyek.endDate)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-center">
                        <span className="text-sm font-medium text-navy-700">
                          {proyek._count?.rkAnggota ?? 0}
                        </span>
                      </TableCell>
                      <TableCell className="px-6 py-3.5">
                        <TooltipProvider delayDuration={300}>
                          <div className="flex items-center gap-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  asChild
                                >
                                  <Link href={`/proyek/${proyek.id}`}>
                                    <Eye className="h-3.5 w-3.5 text-navy-400" />
                                  </Link>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Lihat Detail</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => openEdit(proyek)}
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
                                  className="h-8 w-8"
                                  onClick={() => openDelete(proyek)}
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
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-6 py-3 border-t border-warm-100">
              <p className="text-xs text-navy-400">
                Menampilkan {filteredData.length} dari {proyekList.length}{" "}
                proyek
              </p>
            </div>
          </Card>
        )}

        {/* ==================== CREATE DIALOG ==================== */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Tambah Proyek Baru</DialogTitle>
              <DialogDescription>
                Buat proyek baru di bawah RK Ketua yang dipilih.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Kode Proyek</Label>
                  <Input
                    placeholder="Contoh: PRY-01"
                    className="rounded-xl border-warm-200"
                    {...createForm.register("code")}
                  />
                  {createForm.formState.errors.code && (
                    <p className="text-xs text-red-500 mt-1">
                      {createForm.formState.errors.code.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Status</Label>
                  <Select
                    value={createForm.watch("status") || "DRAFT"}
                    onValueChange={(v) =>
                      createForm.setValue(
                        "status",
                        v as CreateFormValues["status"],
                      )
                    }
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DRAFT">Draft</SelectItem>
                      <SelectItem value="BERJALAN">Berjalan</SelectItem>
                      <SelectItem value="SELESAI">Selesai</SelectItem>
                      <SelectItem value="DIBATALKAN">Dibatalkan</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-navy-700 mb-1.5">Nama Proyek</Label>
                <Input
                  placeholder="Nama proyek"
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
                  placeholder="Deskripsi singkat proyek"
                  className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
                  {...createForm.register("description")}
                />
              </div>

              <div>
                <Label className="text-navy-700 mb-1.5">RK Ketua</Label>
                <Select
                  value={createForm.watch("rkKetuaId") || ""}
                  onValueChange={(v) => createForm.setValue("rkKetuaId", v)}
                >
                  <SelectTrigger className="rounded-xl border-warm-200">
                    <SelectValue placeholder="Pilih RK Ketua" />
                  </SelectTrigger>
                  <SelectContent>
                    {rkKetuaList.map((rk) => (
                      <SelectItem key={rk.id} value={rk.id}>
                        {rk.code} - {rk.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {createForm.formState.errors.rkKetuaId && (
                  <p className="text-xs text-red-500 mt-1">
                    {createForm.formState.errors.rkKetuaId.message}
                  </p>
                )}
              </div>

              <div>
                <Label className="text-navy-700 mb-1.5">
                  PIC (Penanggung Jawab)
                </Label>
                <Select
                  value={createForm.watch("picId") || ""}
                  onValueChange={(v) => createForm.setValue("picId", v)}
                >
                  <SelectTrigger className="rounded-xl border-warm-200">
                    <SelectValue placeholder="Pilih Pegawai" />
                  </SelectTrigger>
                  <SelectContent>
                    {pegawaiList.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.namaLengkap} - {p.jabatan}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {createForm.formState.errors.picId && (
                  <p className="text-xs text-red-500 mt-1">
                    {createForm.formState.errors.picId.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Tanggal Mulai</Label>
                  <Input
                    type="date"
                    className="rounded-xl border-warm-200"
                    {...createForm.register("startDate")}
                  />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Tanggal Selesai
                  </Label>
                  <Input
                    type="date"
                    className="rounded-xl border-warm-200"
                    {...createForm.register("endDate")}
                  />
                </div>
              </div>

              {createMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal membuat proyek. Silakan coba lagi.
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
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    "Simpan Proyek"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* ==================== EDIT DIALOG ==================== */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Edit Proyek</DialogTitle>
              <DialogDescription>
                Ubah informasi proyek {selectedProyek?.code}.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleUpdate} className="space-y-4 py-2">
              <div>
                <Label className="text-navy-700 mb-1.5">Nama Proyek</Label>
                <Input
                  placeholder="Nama proyek"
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
                  placeholder="Deskripsi singkat proyek"
                  className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
                  {...editForm.register("description")}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Status</Label>
                  <Select
                    value={editForm.watch("status")}
                    onValueChange={(v) =>
                      editForm.setValue(
                        "status",
                        v as UpdateFormValues["status"],
                      )
                    }
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DRAFT">Draft</SelectItem>
                      <SelectItem value="BERJALAN">Berjalan</SelectItem>
                      <SelectItem value="SELESAI">Selesai</SelectItem>
                      <SelectItem value="DIBATALKAN">Dibatalkan</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">PIC</Label>
                  <Select
                    value={editForm.watch("picId")}
                    onValueChange={(v) => editForm.setValue("picId", v)}
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue placeholder="Pilih Pegawai" />
                    </SelectTrigger>
                    <SelectContent>
                      {pegawaiList.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.namaLengkap} - {p.jabatan}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Tanggal Mulai</Label>
                  <Input
                    type="date"
                    className="rounded-xl border-warm-200"
                    {...editForm.register("startDate")}
                  />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Tanggal Selesai
                  </Label>
                  <Input
                    type="date"
                    className="rounded-xl border-warm-200"
                    {...editForm.register("endDate")}
                  />
                </div>
              </div>

              {updateMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal mengubah proyek. Silakan coba lagi.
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

        {/* ==================== DELETE DIALOG ==================== */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-red-600">Hapus Proyek</DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin menghapus proyek{" "}
                <strong>{selectedProyek?.name}</strong>? Tindakan ini tidak
                dapat dibatalkan.
              </DialogDescription>
            </DialogHeader>
            {deleteMutation.isError && (
              <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                Gagal menghapus proyek. Silakan coba lagi.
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
                  "Hapus Proyek"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
