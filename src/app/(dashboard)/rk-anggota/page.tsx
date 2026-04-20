"use client";

import { useState, useMemo } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  FileText,
  Users2,
  CheckCircle2,
  FileEdit,
  X,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Textarea } from "@/presentation/components/ui/textarea";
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
  useRKAnggotaList,
  useCreateRKAnggota,
  useUpdateRKAnggota,
  useDeleteRKAnggota,
} from "@/presentation/hooks/use-rk-anggota";
import { useProyekList } from "@/presentation/hooks/use-proyek";
import { usePegawaiList } from "@/presentation/hooks/use-pegawai";

const initialFormState = {
  proyekId: "",
  pegawaiId: "",
  code: "",
  name: "",
  description: "",
  status: "DRAFT" as const,
};

type RKStatus = "DRAFT" | "DIAJUKAN" | "DISETUJUI" | "REVISI" | "FINAL";

const statusOptions: { value: RKStatus; label: string }[] = [
  { value: "DRAFT", label: "Draft" },
  { value: "DIAJUKAN", label: "Diajukan" },
  { value: "DISETUJUI", label: "Disetujui" },
  { value: "REVISI", label: "Revisi" },
  { value: "FINAL", label: "Final" },
];

export default function RKAnggotaPage() {
  const { data: session } = useSession();
  const pegawaiId = session?.user?.pegawai?.id;

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [proyekFilter, setProyekFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedRK, setSelectedRK] = useState<any>(null);
  const [form, setForm] = useState(initialFormState);
  const [formError, setFormError] = useState("");

  // Fetch data
  const filters: Record<string, string> = {};
  if (proyekFilter !== "all") filters.proyekId = proyekFilter;

  const { data: rkListData, isLoading } = useRKAnggotaList(filters);
  const { data: proyekListData } = useProyekList({});
  const { data: pegawaiListData } = usePegawaiList({});
  const createMutation = useCreateRKAnggota();
  const updateMutation = useUpdateRKAnggota();
  const deleteMutation = useDeleteRKAnggota();

  const rkList = useMemo(() => rkListData?.data || [], [rkListData?.data]);
  const proyekList = proyekListData?.data || [];
  const pegawaiList = pegawaiListData?.data || [];

  // Client-side search and status filter
  const filteredRKs = useMemo(() => {
    let result = rkList;

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (rk: any) =>
          rk.name.toLowerCase().includes(query) ||
          rk.code.toLowerCase().includes(query) ||
          rk.description?.toLowerCase().includes(query),
      );
    }

    // Status filter
    if (statusFilter !== "all") {
      result = result.filter((rk: any) => rk.status === statusFilter);
    }

    return result;
  }, [rkList, searchQuery, statusFilter]);

  // Stats
  const stats = useMemo(() => {
    const all = rkList;
    return {
      total: all.length,
      draft: all.filter((rk: any) => rk.status === "DRAFT").length,
      disetujui: all.filter((rk: any) => rk.status === "DISETUJUI").length,
      final: all.filter((rk: any) => rk.status === "FINAL").length,
    };
  }, [rkList]);

  function handleFormChange(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormError("");
  }

  function handleCreate() {
    setForm(initialFormState);
    setFormError("");
    setCreateOpen(true);
  }

  function handleEdit(rk: any) {
    setSelectedRK(rk);
    setForm({
      proyekId: rk.proyekId || "",
      pegawaiId: rk.pegawaiId || "",
      code: rk.code || "",
      name: rk.name || "",
      description: rk.description || "",
      status: rk.status || "DRAFT",
    });
    setFormError("");
    setEditOpen(true);
  }

  function handleDelete(rk: any) {
    setSelectedRK(rk);
    setDeleteOpen(true);
  }

  async function submitCreate() {
    if (!form.proyekId || !form.pegawaiId || !form.code || !form.name) {
      setFormError("Proyek, Pegawai, Code, dan Name harus diisi");
      return;
    }

    try {
      await createMutation.mutateAsync(form);
      setCreateOpen(false);
      setForm(initialFormState);
    } catch (error: any) {
      setFormError(error.message || "Failed to create RK Anggota");
    }
  }

  async function submitEdit() {
    if (!form.code || !form.name) {
      setFormError("Code dan Name harus diisi");
      return;
    }

    try {
      await updateMutation.mutateAsync({ id: selectedRK.id, ...form });
      setEditOpen(false);
      setSelectedRK(null);
    } catch (error: any) {
      setFormError(error.message || "Failed to update RK Anggota");
    }
  }

  async function submitDelete() {
    try {
      await deleteMutation.mutateAsync(selectedRK.id);
      setDeleteOpen(false);
      setSelectedRK(null);
    } catch (error: any) {
      setFormError(error.message || "Failed to delete RK Anggota");
    }
  }

  const isSubmitting =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  return (
    <AppShell title="RK Anggota" description="Kelola Rencana Kinerja Anggota">
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total RK"
            value={stats.total}
            icon={FileText}
            iconColor="text-navy-500"
            iconBgColor="bg-navy-50"
          />
          <StatCard
            title="Draft"
            value={stats.draft}
            icon={FileEdit}
            iconColor="text-gray-500"
            iconBgColor="bg-gray-50"
          />
          <StatCard
            title="Disetujui"
            value={stats.disetujui}
            icon={CheckCircle2}
            iconColor="text-emerald-500"
            iconBgColor="bg-emerald-50"
          />
          <StatCard
            title="Final"
            value={stats.final}
            icon={CheckCircle2}
            iconColor="text-blue-500"
            iconBgColor="bg-blue-50"
          />
        </div>

        {/* Search, Filter & Actions */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari RK Anggota..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full sm:w-64 border-warm-200 rounded-lg"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className={cn(
                "w-full sm:w-[180px] border-warm-200 rounded-lg transition-colors",
                statusFilter !== "all" && "border-navy-400 bg-navy-50"
              )}>
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                {statusOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={proyekFilter} onValueChange={setProyekFilter}>
              <SelectTrigger className={cn(
                "w-full sm:w-[200px] border-warm-200 rounded-lg transition-colors",
                proyekFilter !== "all" && "border-navy-400 bg-navy-50"
              )}>
                <SelectValue placeholder="Semua Proyek" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Proyek</SelectItem>
                {proyekList.map((proyek: any) => (
                  <SelectItem key={proyek.id} value={proyek.id}>
                    {proyek.code} - {proyek.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(statusFilter !== "all" || proyekFilter !== "all") && (
              <button
                onClick={() => { setStatusFilter("all"); setProyekFilter("all"); }}
                className="inline-flex items-center gap-1 text-xs text-navy-400 hover:text-red-500 transition-colors whitespace-nowrap"
              >
                <X className="h-3 w-3" />
                Reset filter
              </button>
            )}
          </div>
          <Button onClick={handleCreate} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Tambah RK Anggota
          </Button>
        </div>

        {/* Table */}
        <Card className="border-warm-200 overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
              <span className="ml-2 text-sm text-navy-500">Memuat data...</span>
            </div>
          ) : filteredRKs.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada RK Anggota"
              description={
                searchQuery || statusFilter !== "all" || proyekFilter !== "all"
                  ? "Tidak ditemukan data yang sesuai dengan pencarian."
                  : "Buat rencana kinerja anggota pertama untuk memulai."
              }
              action={
                searchQuery === "" && statusFilter === "all" && proyekFilter === "all" ? (
                  <Button size="sm" onClick={handleCreate}>
                    <Plus className="h-4 w-4" />
                    Tambah RK Anggota
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-warm-50 hover:bg-warm-50">
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-20">
                      Kode
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Nama RK Anggota
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Proyek
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Pegawai
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28">
                      Status
                    </TableHead>
                    <TableHead className="px-6 w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRKs.map((rk: any) => {
                    const proyek = proyekList.find(
                      (p: any) => p.id === rk.proyekId,
                    );
                    const pegawai = pegawaiList.find(
                      (p: any) => p.id === rk.pegawaiId,
                    );
                    return (
                      <TableRow key={rk.id} className="hover:bg-warm-50/50">
                        <TableCell className="px-6 py-4">
                          <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-md bg-navy-800 text-white text-xs font-bold whitespace-nowrap">
                            {rk.code}
                          </span>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <div>
                            <p className="font-medium text-navy-900">{rk.name}</p>
                            {rk.description && (
                              <p className="text-xs text-navy-400 mt-0.5 line-clamp-1">
                                {rk.description}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {proyek ? (
                            <div className="max-w-[200px]">
                              <p className="text-sm text-navy-700 truncate">{proyek.name}</p>
                              <p className="text-xs text-navy-400">{proyek.code}</p>
                            </div>
                          ) : (
                            <span className="text-xs text-navy-400">-</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {pegawai ? (
                            <div className="flex items-center gap-2">
                              <AvatarInitials name={pegawai.namaLengkap} size="sm" />
                              <div className="text-sm">
                                <p className="font-medium text-navy-900">{pegawai.namaLengkap}</p>
                                <p className="text-xs text-navy-400">{pegawai.jabatan}</p>
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-navy-400">-</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <StatusBadge status={rk.status} />
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <TooltipProvider delayDuration={300}>
                            <div className="flex items-center gap-1">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                                    onClick={() => handleEdit(rk)}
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
                                    className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-red-50"
                                    onClick={() => handleDelete(rk)}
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
          )}

          {/* Footer */}
          {filteredRKs.length > 0 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-warm-100">
              <p className="text-xs text-navy-400">
                Menampilkan {filteredRKs.length} dari {rkList.length} RK Anggota
              </p>
            </div>
          )}
        </Card>

        {/* Create Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Tambah RK Anggota</DialogTitle>
              <DialogDescription>
                Tambahkan Rencana Kinerja Anggota baru
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="proyekId">
                    Proyek <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    value={form.proyekId}
                    onValueChange={(val) => handleFormChange("proyekId", val)}
                  >
                    <SelectTrigger id="proyekId">
                      <SelectValue placeholder="Pilih Proyek" />
                    </SelectTrigger>
                    <SelectContent>
                      {proyekList.map((proyek: any) => (
                        <SelectItem key={proyek.id} value={proyek.id}>
                          {proyek.code} - {proyek.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pegawaiId">
                    Pegawai <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    value={form.pegawaiId}
                    onValueChange={(val) => handleFormChange("pegawaiId", val)}
                  >
                    <SelectTrigger id="pegawaiId">
                      <SelectValue placeholder="Pilih Pegawai" />
                    </SelectTrigger>
                    <SelectContent>
                      {pegawaiList.map((pegawai: any) => (
                        <SelectItem key={pegawai.id} value={pegawai.id}>
                          {pegawai.namaLengkap} - {pegawai.jabatan}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="code">
                    Code <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="code"
                    value={form.code}
                    onChange={(e) => handleFormChange("code", e.target.value)}
                    placeholder="RKA-001"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(val) => handleFormChange("status", val)}
                  >
                    <SelectTrigger id="status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">
                  Nama RK <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(e) => handleFormChange("name", e.target.value)}
                  placeholder="Nama Rencana Kinerja"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Deskripsi</Label>
                <Textarea
                  id="description"
                  value={form.description}
                  onChange={(e) =>
                    handleFormChange("description", e.target.value)
                  }
                  placeholder="Deskripsi RK (opsional)"
                  rows={3}
                />
              </div>
              {formError && <p className="text-sm text-red-600">{formError}</p>}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button onClick={submitCreate} disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Simpan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Edit RK Anggota</DialogTitle>
              <DialogDescription>
                Ubah informasi Rencana Kinerja Anggota
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-code">
                    Code <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="edit-code"
                    value={form.code}
                    onChange={(e) => handleFormChange("code", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-status">Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(val) => handleFormChange("status", val)}
                  >
                    <SelectTrigger id="edit-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-name">
                  Nama RK <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="edit-name"
                  value={form.name}
                  onChange={(e) => handleFormChange("name", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-description">Deskripsi</Label>
                <Textarea
                  id="edit-description"
                  value={form.description}
                  onChange={(e) =>
                    handleFormChange("description", e.target.value)
                  }
                  rows={3}
                />
              </div>
              {formError && <p className="text-sm text-red-600">{formError}</p>}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setEditOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button onClick={submitEdit} disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Dialog */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Hapus RK Anggota</DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin menghapus RK Anggota &quot;
                {selectedRK?.name}&quot;? Semua IKI Anggota dan Task Item
                terkait juga akan terhapus. Tindakan ini tidak dapat dibatalkan.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setDeleteOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={submitDelete}
                disabled={isSubmitting}
              >
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Hapus
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
