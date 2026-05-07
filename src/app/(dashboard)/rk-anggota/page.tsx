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
  ExternalLink,
  Send,
  ChevronsUpDown,
} from "lucide-react";
import { Combobox } from "@/presentation/components/ui/combobox";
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

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateRKAnggotaSchema, UpdateRKAnggotaSchema, type CreateRKAnggotaInput, type UpdateRKAnggotaInput } from "@/shared/validations/rk-anggota.validation";
import { FormError } from "@/presentation/components/ui/form-error";
const statusOptions = [
  { value: "DRAFT", label: "Draft", color: "bg-slate-400" },
  { value: "DIAJUKAN", label: "Diajukan", color: "bg-purple-500" },
  { value: "DISETUJUI", label: "Disetujui", color: "bg-emerald-500" },
  { value: "REVISI", label: "Revisi", color: "bg-orange-500" },
  { value: "FINAL", label: "Final", color: "bg-blue-500" },
];

export default function RKAnggotaPage() {
  const { data: session } = useSession();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [proyekFilter, setProyekFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedRK, setSelectedRK] = useState<any>(null);

  // Fetch data
  const apiFilters: Record<string, string> = {};
  if (proyekFilter !== "all") apiFilters.proyekId = proyekFilter;

  const { data: rkListData, isLoading } = useRKAnggotaList(apiFilters);
  const { data: proyekListData } = useProyekList({});
  const { data: pegawaiListData } = usePegawaiList({ status: "AKTIF" });
  const createMutation = useCreateRKAnggota();
  const updateMutation = useUpdateRKAnggota();
  const deleteMutation = useDeleteRKAnggota();

  const rkList = useMemo(() => rkListData?.data || [], [rkListData?.data]);
  const proyekList = proyekListData?.data || [];
  const pegawaiList = pegawaiListData?.data || [];

  const proyekOptions = useMemo(() => 
    proyekList.map((p: any) => ({
      value: p.id,
      label: p.code,
      description: p.name
    })), [proyekList]);

  const pegawaiOptions = useMemo(() => 
    pegawaiList.map((p: any) => ({
      value: p.id,
      label: p.namaLengkap,
      description: p.jabatan
    })), [pegawaiList]);

  const createForm = useForm<CreateRKAnggotaInput>({
    resolver: zodResolver(CreateRKAnggotaSchema),
    defaultValues: { status: "DRAFT", code: "" },
  });

  const editForm = useForm<UpdateRKAnggotaInput>({
    resolver: zodResolver(UpdateRKAnggotaSchema),
  });

  const canApprove = useMemo(() => {
    const role = (session?.user as any)?.pegawai?.role;
    return role === "ADMIN_HR" || role === "PPK" || role === "ATASAN";
  }, [session]);

  const filteredStatusOptions = useMemo(() => {
    if (canApprove) return statusOptions;
    return statusOptions.filter(
      (opt) => opt.value === "DRAFT" || opt.value === "DIAJUKAN"
    );
  }, [canApprove]);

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

  function handleCreate() {
    const defaultPegawaiId = (session?.user as any)?.pegawai?.id;
    createForm.reset({ 
      status: "DRAFT", 
      code: "",
      pegawaiId: defaultPegawaiId 
    });
    setCreateOpen(true);
  }

  function handleEdit(rk: any) {
    setSelectedRK(rk);
    editForm.reset({
      code: rk.code || "",
      name: rk.name || "",
      description: rk.description || "",
      status: rk.status || "DRAFT",
    });
    setEditOpen(true);
  }

  function handleDelete(rk: any) {
    setSelectedRK(rk);
    setDeleteOpen(true);
  }

  const submitCreate = createForm.handleSubmit(async (values) => {
    try {
      await createMutation.mutateAsync({
        ...values,
        description: values.description || undefined,
      });
      setCreateOpen(false);
      createForm.reset({
        status: "DRAFT",
        code: "",
        pegawaiId: (session?.user as any)?.pegawai?.id
      });
    } catch (error: any) {
      // Handled by createMutation state
    }
  });

  const submitEdit = editForm.handleSubmit(async (values) => {
    if (!selectedRK) return;
    try {
      await updateMutation.mutateAsync({ 
        id: selectedRK.id, 
        ...values,
        description: values.description || undefined,
      });
      setEditOpen(false);
      setSelectedRK(null);
    } catch (error: any) {
      // Handled by updateMutation state
    }
  });

  async function submitDelete() {
    if (!selectedRK) return;
    try {
      await deleteMutation.mutateAsync(selectedRK.id);
      setDeleteOpen(false);
      setSelectedRK(null);
    } catch (error: any) {
      // Handled by deleteMutation state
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
                    <div className="flex items-center gap-2">
                      <div className={cn("h-2 w-2 rounded-full", opt.color)} />
                      <span>{opt.label}</span>
                    </div>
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
                          {(rk.proyek || proyek) ? (
                            <div className="max-w-[200px]">
                              <p className="text-sm text-navy-700 truncate">{(rk.proyek || proyek).name}</p>
                              <p className="text-xs text-navy-400">{(rk.proyek || proyek).code}</p>
                            </div>
                          ) : (
                            <span className="text-xs text-navy-400">-</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {(rk.pegawai || pegawai) ? (
                            <div className="flex items-center gap-2">
                              <AvatarInitials name={(rk.pegawai || pegawai).namaLengkap} size="sm" />
                              <div className="text-sm">
                                <p className="font-medium text-navy-900">{(rk.pegawai || pegawai).namaLengkap}</p>
                                <p className="text-xs text-navy-400">{(rk.pegawai || pegawai).nip || (rk.pegawai || pegawai).jabatan}</p>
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
                              {(rk.status === "DRAFT" || rk.status === "REVISI") && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button 
                                      variant="ghost" 
                                      size="icon" 
                                      className="h-8 w-8 text-purple-600 hover:text-purple-700 hover:bg-purple-50"
                                      onClick={() => {
                                        if (confirm(`Ajukan RK "${rk.name}"?`)) {
                                          updateMutation.mutate({ id: rk.id, status: "DIAJUKAN" as any });
                                        }
                                      }}
                                    >
                                      <Send className="h-3.5 w-3.5" /> 
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Ajukan RK</TooltipContent>
                                </Tooltip>
                              )}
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
            <form onSubmit={submitCreate} className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className={cn("space-y-2", !canApprove && "col-span-2")}>
                  <Label>
                    Proyek <span className="text-red-500">*</span>
                  </Label>
                  <Controller
                    name="proyekId"
                    control={createForm.control}
                    render={({ field }) => (
                      <Combobox
                        options={proyekOptions}
                        value={field.value}
                        onValueChange={field.onChange}
                        placeholder="Pilih Proyek"
                        searchPlaceholder="Cari kode/nama proyek..."
                        className={cn(createForm.formState.errors.proyekId && "border-red-400")}
                      />
                    )}
                  />
                  <FormError message={createForm.formState.errors.proyekId?.message} />
                </div>
                {canApprove && (
                  <div className="space-y-2">
                    <Label>
                      Pegawai <span className="text-red-500">*</span>
                    </Label>
                    <Controller
                      name="pegawaiId"
                      control={createForm.control}
                      render={({ field }) => (
                        <Combobox
                          options={pegawaiOptions}
                          value={field.value}
                          onValueChange={field.onChange}
                          placeholder="Pilih Pegawai"
                          searchPlaceholder="Cari nama/jabatan..."
                          className={cn(createForm.formState.errors.pegawaiId && "border-red-400")}
                        />
                      )}
                    />
                    <FormError message={createForm.formState.errors.pegawaiId?.message} />
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>
                    Code <span className="text-navy-400">(opsional)</span>
                  </Label>
                  <Input
                    {...createForm.register("code")}
                    placeholder="Auto-generated (misal: RKA-01)"
                    className={cn(createForm.formState.errors.code && "border-red-400")}
                  />
                  <FormError message={createForm.formState.errors.code?.message} />
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Controller
                    name="status"
                    control={createForm.control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {filteredStatusOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={createForm.formState.errors.status?.message} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>
                  Nama RK <span className="text-red-500">*</span>
                </Label>
                <Input
                  {...createForm.register("name")}
                  placeholder="Nama Rencana Kinerja"
                  className={cn(createForm.formState.errors.name && "border-red-400")}
                />
                <FormError message={createForm.formState.errors.name?.message} />
              </div>
              <div className="space-y-2">
                <Label>Deskripsi</Label>
                <Textarea
                  {...createForm.register("description")}
                  placeholder="Deskripsi RK (opsional)"
                  rows={3}
                />
                <FormError message={createForm.formState.errors.description?.message} />
              </div>
              
              {createMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal membuat RK Anggota. Silakan coba lagi.
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  Simpan
                </Button>
              </DialogFooter>
            </form>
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
            <form onSubmit={submitEdit} className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>
                    Code <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    {...editForm.register("code")}
                    className={cn(editForm.formState.errors.code && "border-red-400")}
                  />
                  <FormError message={editForm.formState.errors.code?.message} />
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Controller
                    name="status"
                    control={editForm.control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {filteredStatusOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              <div className="flex items-center gap-2">
                                <div className={cn("h-2 w-2 rounded-full", opt.color)} />
                                <span>{opt.label}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={editForm.formState.errors.status?.message} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>
                  Nama RK <span className="text-red-500">*</span>
                </Label>
                <Input
                  {...editForm.register("name")}
                  className={cn(editForm.formState.errors.name && "border-red-400")}
                />
                <FormError message={editForm.formState.errors.name?.message} />
              </div>
              <div className="space-y-2">
                <Label>Deskripsi</Label>
                <Textarea
                  {...editForm.register("description")}
                  rows={3}
                />
                <FormError message={editForm.formState.errors.description?.message} />
              </div>

              {updateMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal mengubah RK Anggota. Silakan coba lagi.
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  Simpan Perubahan
                </Button>
              </DialogFooter>
            </form>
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
