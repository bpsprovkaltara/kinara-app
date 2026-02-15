"use client";

import { useState, useMemo } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  Target,
  TrendingUp,
  Award,
  FileText,
} from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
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
  useIKIAnggotaList,
  useCreateIKIAnggota,
  useUpdateIKIAnggota,
  useDeleteIKIAnggota,
} from "@/presentation/hooks/use-iki-anggota";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";

const initialFormState = {
  rkAnggotaId: "",
  code: "",
  name: "",
  description: "",
  bobot: 0,
};

export default function IKIAnggotaPage() {
  const { data: session } = useSession();
  const pegawaiId = session?.user?.pegawai?.id;

  const [searchQuery, setSearchQuery] = useState("");
  const [rkAnggotaFilter, setRKAnggotaFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedIKI, setSelectedIKI] = useState<any>(null);
  const [form, setForm] = useState(initialFormState);
  const [formError, setFormError] = useState("");

  // Fetch data
  const filters: Record<string, string> = {};
  if (rkAnggotaFilter !== "all") filters.rkAnggotaId = rkAnggotaFilter;

  const { data: ikiListData, isLoading } = useIKIAnggotaList(filters);
  const { data: rkAnggotaListData } = useRKAnggotaList({});
  const createMutation = useCreateIKIAnggota();
  const updateMutation = useUpdateIKIAnggota();
  const deleteMutation = useDeleteIKIAnggota();

  const ikiList = ikiListData?.data || [];
  const rkAnggotaList = rkAnggotaListData?.data || [];

  // Client-side search
  const filteredIKIs = useMemo(() => {
    if (!searchQuery) return ikiList;
    const query = searchQuery.toLowerCase();
    return ikiList.filter(
      (iki: any) =>
        iki.name.toLowerCase().includes(query) ||
        iki.code.toLowerCase().includes(query) ||
        iki.description?.toLowerCase().includes(query)
    );
  }, [ikiList, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const all = ikiList;
    const totalBobot = all.reduce((sum: number, iki: any) => sum + (iki.bobot || 0), 0);
    const avgBobot = all.length > 0 ? (totalBobot / all.length).toFixed(1) : 0;

    return {
      total: all.length,
      totalBobot: totalBobot.toFixed(0),
      avgBobot,
      withTarget: all.filter((iki: any) => (iki.bobot || 0) > 0).length,
    };
  }, [ikiList]);

  function handleFormChange(field: string, value: string | number) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormError("");
  }

  function handleCreate() {
    setForm(initialFormState);
    setFormError("");
    setCreateOpen(true);
  }

  function handleEdit(iki: any) {
    setSelectedIKI(iki);
    setForm({
      rkAnggotaId: iki.rkAnggotaId || "",
      code: iki.code || "",
      name: iki.name || "",
      description: iki.description || "",
      bobot: iki.bobot || 0,
    });
    setFormError("");
    setEditOpen(true);
  }

  function handleDelete(iki: any) {
    setSelectedIKI(iki);
    setDeleteOpen(true);
  }

  async function submitCreate() {
    if (!form.rkAnggotaId || !form.code || !form.name) {
      setFormError("RK Anggota, Code, dan Name harus diisi");
      return;
    }

    try {
      await createMutation.mutateAsync(form);
      setCreateOpen(false);
      setForm(initialFormState);
    } catch (error: any) {
      setFormError(error.message || "Failed to create IKI Anggota");
    }
  }

  async function submitEdit() {
    if (!form.code || !form.name) {
      setFormError("Code dan Name harus diisi");
      return;
    }

    try {
      await updateMutation.mutateAsync({ id: selectedIKI.id, ...form });
      setEditOpen(false);
      setSelectedIKI(null);
    } catch (error: any) {
      setFormError(error.message || "Failed to update IKI Anggota");
    }
  }

  async function submitDelete() {
    try {
      await deleteMutation.mutateAsync(selectedIKI.id);
      setDeleteOpen(false);
      setSelectedIKI(null);
    } catch (error: any) {
      setFormError(error.message || "Failed to delete IKI Anggota");
    }
  }

  const isSubmitting =
    createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  return (
    <AppShell title="IKI Anggota" description="Kelola Indikator Kinerja Individu Anggota">
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total IKI"
            value={stats.total}
            icon={Target}
            iconColor="text-navy-500"
            iconBgColor="bg-navy-50"
          />
          <StatCard
            title="Total Bobot"
            value={stats.totalBobot}
            icon={TrendingUp}
            iconColor="text-amber-500"
            iconBgColor="bg-amber-50"
          />
          <StatCard
            title="Rata-rata Bobot"
            value={stats.avgBobot}
            icon={Award}
            iconColor="text-emerald-500"
            iconBgColor="bg-emerald-50"
          />
          <StatCard
            title="Dengan Bobot"
            value={stats.withTarget}
            icon={FileText}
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
                placeholder="Cari IKI Anggota..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={rkAnggotaFilter} onValueChange={setRKAnggotaFilter}>
              <SelectTrigger className="w-full sm:w-[250px]">
                <SelectValue placeholder="Filter RK Anggota" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua RK Anggota</SelectItem>
                {rkAnggotaList.map((rk: any) => (
                  <SelectItem key={rk.id} value={rk.id}>
                    {rk.code} - {rk.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={handleCreate} className="whitespace-nowrap">
              <Plus className="h-4 w-4 mr-2" />
              Tambah IKI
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
                  <TableHead>Nama IKI</TableHead>
                  <TableHead>RK Anggota</TableHead>
                  <TableHead>Bobot</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-navy-400" />
                    </TableCell>
                  </TableRow>
                ) : filteredIKIs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-navy-400">
                      Tidak ada IKI Anggota ditemukan
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredIKIs.map((iki: any) => {
                    const rkAnggota = rkAnggotaList.find(
                      (rk: any) => rk.id === iki.rkAnggotaId
                    );
                    return (
                      <TableRow key={iki.id}>
                        <TableCell className="font-mono text-sm">
                          {iki.code}
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{iki.name}</p>
                            {iki.description && (
                              <p className="text-sm text-navy-400 line-clamp-1">
                                {iki.description}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {rkAnggota ? (
                            <div className="text-sm">
                              <p className="font-medium">{rkAnggota.code}</p>
                              <p className="text-navy-400 line-clamp-1">
                                {rkAnggota.name}
                              </p>
                            </div>
                          ) : (
                            <span className="text-navy-400">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="font-semibold text-amber-600">
                            {iki.bobot || 0}%
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <TooltipProvider delayDuration={300}>
                            <div className="flex items-center justify-end gap-1">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(iki)}>
                                    <Pencil className="h-4 w-4 text-navy-400" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Edit</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDelete(iki)}>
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
              <DialogTitle>Tambah IKI Anggota</DialogTitle>
              <DialogDescription>
                Tambahkan Indikator Kinerja Individu Anggota baru
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="rkAnggotaId">
                  RK Anggota <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={form.rkAnggotaId}
                  onValueChange={(val) => handleFormChange("rkAnggotaId", val)}
                >
                  <SelectTrigger id="rkAnggotaId">
                    <SelectValue placeholder="Pilih RK Anggota" />
                  </SelectTrigger>
                  <SelectContent>
                    {rkAnggotaList.map((rk: any) => (
                      <SelectItem key={rk.id} value={rk.id}>
                        {rk.code} - {rk.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                    placeholder="IKI-A-001"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bobot">Bobot (%)</Label>
                  <Input
                    id="bobot"
                    type="number"
                    min="0"
                    max="100"
                    value={form.bobot}
                    onChange={(e) => handleFormChange("bobot", parseFloat(e.target.value) || 0)}
                    placeholder="0"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">
                  Nama IKI <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(e) => handleFormChange("name", e.target.value)}
                  placeholder="Nama Indikator Kinerja"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Deskripsi</Label>
                <Textarea
                  id="description"
                  value={form.description}
                  onChange={(e) => handleFormChange("description", e.target.value)}
                  placeholder="Deskripsi IKI (opsional)"
                  rows={3}
                />
              </div>
              {formError && (
                <p className="text-sm text-red-600">{formError}</p>
              )}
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
              <DialogTitle>Edit IKI Anggota</DialogTitle>
              <DialogDescription>
                Ubah informasi Indikator Kinerja Individu Anggota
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
                  <Label htmlFor="edit-bobot">Bobot (%)</Label>
                  <Input
                    id="edit-bobot"
                    type="number"
                    min="0"
                    max="100"
                    value={form.bobot}
                    onChange={(e) => handleFormChange("bobot", parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-name">
                  Nama IKI <span className="text-red-500">*</span>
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
                  onChange={(e) => handleFormChange("description", e.target.value)}
                  rows={3}
                />
              </div>
              {formError && (
                <p className="text-sm text-red-600">{formError}</p>
              )}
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
              <DialogTitle>Hapus IKI Anggota</DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin menghapus IKI Anggota &quot;
                {selectedIKI?.name}&quot;? Semua Task Item terkait juga akan
                terhapus. Tindakan ini tidak dapat dibatalkan.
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
