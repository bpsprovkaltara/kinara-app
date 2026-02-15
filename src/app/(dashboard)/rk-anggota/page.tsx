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
} from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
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

  const rkList = rkListData?.data || [];
  const proyekList = proyekListData?.data || [];
  const pegawaiList = pegawaiListData?.data?.data || [];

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

        {/* Filters */}
        <Card className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari RK Anggota..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Filter Status" />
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
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Filter Proyek" />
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
            <Button onClick={handleCreate} className="whitespace-nowrap">
              <Plus className="h-4 w-4 mr-2" />
              Tambah RK
            </Button>
          </div>
        </Card>

        {/* Table */}
        <Card>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Nama RK</TableHead>
                  <TableHead>Proyek</TableHead>
                  <TableHead>Pegawai</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-navy-400" />
                    </TableCell>
                  </TableRow>
                ) : filteredRKs.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center py-8 text-navy-400"
                    >
                      Tidak ada RK Anggota ditemukan
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRKs.map((rk: any) => {
                    const proyek = proyekList.find(
                      (p: any) => p.id === rk.proyekId,
                    );
                    const pegawai = pegawaiList.find(
                      (p: any) => p.id === rk.pegawaiId,
                    );
                    return (
                      <TableRow key={rk.id}>
                        <TableCell className="font-mono text-sm">
                          {rk.code}
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{rk.name}</p>
                            {rk.description && (
                              <p className="text-sm text-navy-400 line-clamp-1">
                                {rk.description}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {proyek ? (
                            <div className="text-sm">
                              <p className="font-medium">{proyek.code}</p>
                              <p className="text-navy-400 line-clamp-1">
                                {proyek.name}
                              </p>
                            </div>
                          ) : (
                            <span className="text-navy-400">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {pegawai ? (
                            <div className="flex items-center gap-2">
                              <AvatarInitials
                                name={pegawai.namaLengkap}
                                size="sm"
                              />
                              <div className="text-sm">
                                <p className="font-medium">
                                  {pegawai.namaLengkap}
                                </p>
                                <p className="text-navy-400">
                                  {pegawai.jabatan}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <span className="text-navy-400">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={rk.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <TooltipProvider delayDuration={300}>
                            <div className="flex items-center justify-end gap-1">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => handleEdit(rk)}
                                  >
                                    <Pencil className="h-4 w-4 text-navy-400" />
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
                                    onClick={() => handleDelete(rk)}
                                  >
                                    <Trash2 className="h-4 w-4 text-red-400" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Hapus</TooltipContent>
                              </Tooltip>
                            </div>
                          </TooltipProvider>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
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
