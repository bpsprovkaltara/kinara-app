"use client";


/**
 * Modul: Halaman: /rk-anggota
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState, useMemo, useEffect } from "react";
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
  Send,
  X,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { useSession } from "next-auth/react";
import { isAuditor } from "@/application/policies/role-policy";
import Link from "next/link";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { Button } from "@/presentation/components/registry-ui/button";
import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import { Card } from "@/presentation/components/registry-ui/card";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { Textarea } from "@/presentation/components/registry-ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/registry-ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import {
  useRKAnggotaList,
  useCreateRKAnggota,
  useUpdateRKAnggota,
  useDeleteRKAnggota,
} from "@/presentation/hooks/use-rk-anggota";
import { useProyekList } from "@/presentation/hooks/use-proyek";
import { useAnggotaTimList } from "@/presentation/hooks/use-tim";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import { MultiSelectCombobox } from "@/presentation/components/shared/multi-select-combobox";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateRKAnggotaSchema, UpdateRKAnggotaSchema, type CreateRKAnggotaInput, type UpdateRKAnggotaInput } from "@/shared/validations/rk-anggota.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import { useSearchQueryParam } from "@/presentation/hooks/use-search-query-param";
import { isAdminRole } from "@/shared/constants/role.constants";

const statusOptions = [
  { value: "DRAFT", label: "Draft" },
  { value: "DIAJUKAN", label: "Diajukan" },
  { value: "DISETUJUI", label: "Disetujui" },
  { value: "REVISI", label: "Revisi" },
  { value: "FINAL", label: "Final" },
];

const EMPTY_LIST: [] = [];
const PAGE_LIMIT = 20;

export default function RKAnggotaPage() {
  const { data: session, status: sessionStatus } = useSession();
  const readOnly = sessionStatus === "loading" || isAuditor(session);

  const [searchQuery, setSearchQuery] = useState("");
  // `?q=` dari pencarian global topbar langsung mengisi kotak cari.
  useSearchQueryParam(setSearchQuery);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [proyekFilter, setProyekFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedRK, setSelectedRK] = useState<any>(null);
  const debouncedSearchQuery = useDebouncedValue(searchQuery.trim(), 300);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearchQuery, proyekFilter, statusFilter]);

  // Fetch data
  const listFilters = useMemo(
    () => ({
      ...(proyekFilter !== "all" ? { proyekId: proyekFilter } : {}),
      ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      ...(debouncedSearchQuery ? { search: debouncedSearchQuery } : {}),
      page: String(page),
      limit: String(PAGE_LIMIT),
    }),
    [debouncedSearchQuery, page, proyekFilter, statusFilter],
  );
  const statsFilters = useMemo(
    () => ({
      ...(proyekFilter !== "all" ? { proyekId: proyekFilter } : {}),
      limit: "100",
    }),
    [proyekFilter],
  );

  const { data: rkListData, isLoading } = useRKAnggotaList(listFilters);
  const { data: statsRKListData } = useRKAnggotaList(statsFilters);
  const { data: proyekListData } = useProyekList({ limit: "100" });
  const createMutation = useCreateRKAnggota();
  const updateMutation = useUpdateRKAnggota();
  const deleteMutation = useDeleteRKAnggota();

  const rkList = useMemo(() => rkListData?.data || [], [rkListData?.data]);
  const statsRKList = useMemo(() => statsRKListData?.data || [], [statsRKListData?.data]);
  const totalRK = rkListData?.total ?? rkList.length;
  const totalPages = rkListData?.pagination?.totalPages ?? Math.max(1, Math.ceil(totalRK / PAGE_LIMIT));
  const proyekList = useMemo(() => proyekListData?.data ?? EMPTY_LIST, [proyekListData?.data]);

  const createForm = useForm<CreateRKAnggotaInput>({
    resolver: zodResolver(CreateRKAnggotaSchema),
    defaultValues: { status: "DRAFT", pegawaiIds: [] },
  });

  const editForm = useForm<UpdateRKAnggotaInput>({
    resolver: zodResolver(UpdateRKAnggotaSchema),
  });

  const userRole = session?.user?.pegawai?.role || "";
  const isAdmin = isAdminRole(userRole);

  const createProyekId = createForm.watch("proyekId");
  const createProyek = useMemo(() => proyekList.find((p: any) => p.id === createProyekId), [proyekList, createProyekId]);
  const createTimId = createProyek?.rkKetua?.tim?.id || "";
  const { data: createAnggotaRes } = useAnggotaTimList(createTimId);
  const createAnggotaList = useMemo(() => createAnggotaRes?.data ?? EMPTY_LIST, [createAnggotaRes?.data]);

  const createPegawaiList = useMemo(() => {
    if (!createTimId) return [];
    return createAnggotaList.map((a: any) => ({
      id: a.pegawai?.id || a.pegawaiId,
      namaLengkap: a.pegawai?.namaLengkap || "?",
      jabatan: a.pegawai?.jabatan || "",
    }));
  }, [createTimId, createAnggotaList]);

  // Reset pegawaiIds in create form if the selected IDs are no longer in the filtered list
  useEffect(() => {
    const currentPegawaiIds = createForm.getValues("pegawaiIds") || [];
    const validIds = currentPegawaiIds.filter(id => createPegawaiList.some(p => p.id === id));
    if (validIds.length !== currentPegawaiIds.length) {
      createForm.setValue("pegawaiIds", validIds);
    }
  }, [createPegawaiList, createForm]);

  const isCreateKetua = useMemo(() => {
    return createAnggotaList.some(
      (a: any) => a.pegawaiId === session?.user?.pegawai?.id && a.isKetua === true
    );
  }, [createAnggotaList, session?.user?.pegawai?.id]);

  const canApproveCreate = isAdmin || isCreateKetua;

  const createStatusOptions = useMemo(() => {
    if (canApproveCreate) return statusOptions;
    return statusOptions.filter((opt) => opt.value !== "DISETUJUI" && opt.value !== "REVISI");
  }, [canApproveCreate]);

  // --- Edit Form Watching and Filtered Pegawai List ---
  const editProyekId = selectedRK?.proyekId || "";
  const editProyek = useMemo(() => proyekList.find((p: any) => p.id === editProyekId), [proyekList, editProyekId]);
  const editTimId = editProyek?.rkKetua?.tim?.id || "";
  const { data: editAnggotaRes } = useAnggotaTimList(editTimId);
  const editAnggotaList = useMemo(() => editAnggotaRes?.data ?? EMPTY_LIST, [editAnggotaRes?.data]);

  const isEditKetua = useMemo(() => {
    return editAnggotaList.some(
      (a: any) => a.pegawaiId === session?.user?.pegawai?.id && a.isKetua === true
    );
  }, [editAnggotaList, session?.user?.pegawai?.id]);

  const canApproveEdit = isAdmin || isEditKetua;

  const editStatusOptions = useMemo(() => {
    if (canApproveEdit) return statusOptions;
    return statusOptions.filter((opt) => opt.value !== "DISETUJUI" && opt.value !== "REVISI");
  }, [canApproveEdit]);

  // Stats
  const stats = useMemo(() => {
    const all = statsRKList;
    return {
      total: all.length,
      draft: all.filter((rk: any) => rk.status === "DRAFT").length,
      disetujui: all.filter((rk: any) => rk.status === "DISETUJUI").length,
      final: all.filter((rk: any) => rk.status === "FINAL").length,
    };
  }, [statsRKList]);

  function handleCreate() {
    createForm.reset({
      status: "DRAFT",
      proyekId: proyekFilter !== "all" ? proyekFilter : "",
      // @ts-ignore - session.user.pegawai usually exists in this project's next-auth config
      pegawaiIds: session?.user?.pegawai?.id ? [session.user.pegawai.id] : (session?.user?.id ? [session.user.id] : []),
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
      createForm.reset();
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

  // false menahan ConfirmDialog tetap terbuka saat hapus gagal.
  async function submitDelete() {
    if (!selectedRK) return false;
    try {
      await deleteMutation.mutateAsync(selectedRK.id);
      setDeleteOpen(false);
      setSelectedRK(null);
      return true;
    } catch {
      return false;
    }
  }

  const isSubmitting =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  return (
    <>
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total RK"
            value={stats.total}
            icon={FileText}
            iconColor="text-content-secondary"
            iconBgColor="bg-surface-sunken"
          />
          <StatCard
            title="Draft"
            value={stats.draft}
            icon={FileEdit}
            iconColor="text-content-secondary"
            iconBgColor="bg-surface-sunken"
          />
          <StatCard
            title="Disetujui"
            value={stats.disetujui}
            icon={CheckCircle2}
            iconColor="text-feedback-success"
            iconBgColor="bg-feedback-success-bg"
          />
          <StatCard
            title="Final"
            value={stats.final}
            icon={CheckCircle2}
            iconColor="text-feedback-info"
            iconBgColor="bg-feedback-info-bg"
          />
        </div>

        {/* Search, Filter & Actions */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-content-secondary" />
              <Input
                placeholder="Cari RK Anggota..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full sm:w-64 border-border-subtle rounded-lg"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger aria-label="Filter status" className={cn(
                "w-full sm:w-[180px] border-border-subtle rounded-lg transition-colors",
                statusFilter !== "all" && "border-primary bg-surface-sunken"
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
              <SelectTrigger aria-label="Filter proyek" className={cn(
                "w-full sm:w-[200px] border-border-subtle rounded-lg transition-colors",
                proyekFilter !== "all" && "border-primary bg-surface-sunken"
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
          </div>
          {!readOnly && (
            <Button onClick={handleCreate} className="w-full sm:w-auto">
              <Plus className="h-4 w-4" />
              Tambah RK Anggota
            </Button>
          )}
        </div>

        {/* Table */}
        <Card variant="surface" className="overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-content-secondary" />
              <span className="ml-2 text-sm text-content-secondary">Memuat data...</span>
            </div>
          ) : rkList.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada RK Anggota"
              description={
                searchQuery || statusFilter !== "all" || proyekFilter !== "all"
                  ? "Tidak ditemukan data yang sesuai dengan pencarian."
                  : readOnly ? "Belum ada rencana kinerja anggota untuk ditampilkan." : "Buat rencana kinerja anggota pertama untuk memulai."
              }
              action={
                !readOnly && !searchQuery ? (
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
                  <TableRow className="bg-surface-canvas hover:bg-surface-canvas">
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6 w-20">
                      Kode
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6">
                      Nama RK Anggota
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6">
                      Proyek
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6">
                      Pegawai
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6 w-28">
                      Status
                    </TableHead>
                    <TableHead className="px-6 w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rkList.map((rk: any) => {
                    const proyek = proyekList.find(
                      (p: any) => p.id === rk.proyekId,
                    );
                    const pegawai = Array.isArray(rk.anggota) ? rk.anggota[0]?.pegawai : null;
                    return (
                      <TableRow key={rk.id} className="hover:bg-surface-canvas/50">
                        <TableCell className="px-6 py-4">
                          <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-md bg-primary text-primary-foreground text-xs font-bold whitespace-nowrap">
                            {rk.code}
                          </span>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <div>
                            <p className="font-medium text-content-primary">{rk.name}</p>
                            {rk.description && (
                              <p className="text-xs text-content-secondary mt-0.5 line-clamp-1">
                                {rk.description}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {proyek ? (
                            <div className="max-w-[200px]">
                              <p className="text-sm text-content-primary truncate">{proyek.name}</p>
                              <p className="text-xs text-content-secondary">{proyek.code}</p>
                            </div>
                          ) : (
                            <span className="text-xs text-content-secondary">-</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {pegawai ? (
                            <div className="flex items-center gap-2">
                              <AvatarInitials name={pegawai.namaLengkap} size="sm" />
                              <div className="text-sm">
                                <p className="font-medium text-content-primary">
                                  {pegawai.namaLengkap}
                                  {Array.isArray(rk.anggota) && rk.anggota.length > 1 && (
                                    <span className="ml-1.5 text-[10px] text-content-secondary font-normal">
                                      +{rk.anggota.length - 1} lainnya
                                    </span>
                                  )}
                                </p>
                                <p className="text-xs text-content-secondary">{pegawai.jabatan}</p>
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-content-secondary">-</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <StatusBadge status={rk.status} />
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {!readOnly && (
                            <TooltipProvider delayDuration={300}>
                              <div className="flex items-center gap-1">
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button aria-label="Edit RK Anggota"
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-surface-sunken"
                                      onClick={() => handleEdit(rk)}
                                    >
                                      <Pencil className="h-3.5 w-3.5 text-content-secondary" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Edit</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button aria-label="Hapus RK Anggota"
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-feedback-danger-bg"
                                      onClick={() => handleDelete(rk)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5 text-feedback-danger" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Hapus</TooltipContent>
                                </Tooltip>
                              </div>
                            </TooltipProvider>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Footer */}
          {rkList.length > 0 && (
            <div className="border-t border-border-subtle">
              <ListPagination
                currentCount={rkList.length}
                itemLabel="RK Anggota"
                page={page}
                total={totalRK}
                totalPages={totalPages}
                onPageChange={setPage}
              />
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
                <div className="space-y-2">
                  <Label>
                    Proyek <span className="text-feedback-danger">*</span>
                  </Label>
                  <Controller
                    name="proyekId"
                    control={createForm.control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger aria-label="Proyek" className={cn(createForm.formState.errors.proyekId && "border-feedback-danger")}>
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
                    )}
                  />
                  <FormError message={createForm.formState.errors.proyekId?.message} />
                </div>
                <div className="space-y-2">
                  <Label>
                    Pegawai <span className="text-feedback-danger">*</span>
                  </Label>
                  <Controller
                    name="pegawaiIds"
                    control={createForm.control}
                    render={({ field }) => (
                      <MultiSelectCombobox
                        options={createPegawaiList.map((p: any) => ({
                          value: p.id,
                          label: p.namaLengkap,
                          description: p.jabatan,
                        }))}
                        value={Array.isArray(field.value) ? field.value : []}
                        onChange={(val) => field.onChange(val)}
                        placeholder={createProyekId ? "Pilih Pegawai (bisa lebih dari satu)" : "Pilih Proyek terlebih dahulu"}
                        disabled={!createProyekId}
                        className={cn(createForm.formState.errors.pegawaiIds && "border-feedback-danger")}
                      />
                    )}
                  />
                  <FormError message={createForm.formState.errors.pegawaiIds?.message as string | undefined} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>
                    Code <span className="text-content-secondary">(opsional)</span>
                  </Label>
                  <Input
                    {...createForm.register("code", { setValueAs: (value: string) => value || undefined })}
                    placeholder="Auto-generated (misal: RKA-01)"
                    className={cn(createForm.formState.errors.code && "border-feedback-danger")}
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
                        <SelectTrigger aria-label="Status">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {createStatusOptions.map((opt) => (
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
                  Nama RK <span className="text-feedback-danger">*</span>
                </Label>
                <Input
                  {...createForm.register("name")}
                  placeholder="Nama Rencana Kinerja"
                  className={cn(createForm.formState.errors.name && "border-feedback-danger")}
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
                <p className="text-sm text-feedback-danger bg-feedback-danger-bg p-3 rounded-lg">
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
                    Code <span className="text-feedback-danger">*</span>
                  </Label>
                  <Input
                    {...editForm.register("code")}
                    className={cn(editForm.formState.errors.code && "border-feedback-danger")}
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
                        <SelectTrigger aria-label="Status">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {editStatusOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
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
                  Nama RK <span className="text-feedback-danger">*</span>
                </Label>
                <Input
                  {...editForm.register("name")}
                  className={cn(editForm.formState.errors.name && "border-feedback-danger")}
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
                <p className="text-sm text-feedback-danger bg-feedback-danger-bg p-3 rounded-lg">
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
        <ConfirmDialog
          open={deleteOpen}
          onOpenChange={(open) => {
            setDeleteOpen(open);
            if (!open) deleteMutation.reset();
          }}
          title="Hapus RK Anggota"
          description={`Apakah Anda yakin ingin menghapus RK Anggota "${selectedRK?.name}"? Semua IKI Anggota dan Task Item terkait juga akan terhapus. Tindakan ini tidak dapat dibatalkan.`}
          confirmLabel="Hapus"
          busyLabel="Menghapus…"
          variant="destructive"
          showReason={false}
          busy={isSubmitting}
          error={deleteMutation.error?.message}
          onConfirm={submitDelete}
        />
      </div>
    </>
  );
}
