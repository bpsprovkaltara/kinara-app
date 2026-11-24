"use client";


/**
 * Modul: Halaman: /iku
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  FileText,
  Target,
  Loader2,
  TrendingUp,
  X,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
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
  useIKUList,
  useCreateIKU,
  useUpdateIKU,
  useDeleteIKU,
  type IKU,
} from "@/presentation/hooks/use-iku";
import { useTimList } from "@/presentation/hooks/use-tim";
import { usePeriodeList } from "@/presentation/hooks/use-periode";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateIKUSchema, UpdateIKUSchema, type CreateIKUInput, type UpdateIKUInput } from "@/shared/validations/iku.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";

const PAGE_LIMIT = 20;

// --- Create Dialog ---
function CreateIKUDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: timRes } = useTimList();
  const { data: periodeRes } = usePeriodeList();
  const createMutation = useCreateIKU();

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CreateIKUInput>({
    resolver: zodResolver(CreateIKUSchema),
    defaultValues: {
      code: "",
      name: "",
      description: "",
      timId: null,
      target: 0,
      periodeId: "",
    },
  });

  const timList = useMemo(() => timRes?.data ?? [], [timRes?.data]);
  const periodeList = useMemo(() => periodeRes?.data ?? [], [periodeRes?.data]);

  const [errorMessage, setErrorMessage] = useState("");

  // Auto-select active period on mount
  useEffect(() => {
    if (open && periodeList.length > 0) {
      const activePeriode = periodeList.find((p) => p.isActive);
      if (activePeriode) {
        setValue("periodeId", activePeriode.id);
      } else if (periodeList.length > 0) {
        setValue("periodeId", periodeList[0].id);
      }
    }
  }, [periodeList, open, setValue]);

  const onSubmit = (values: CreateIKUInput) => {
    setErrorMessage("");

    const payload = {
      ...values,
      code: values.code?.trim() || undefined,
      timId: values.timId && values.timId !== "none" ? values.timId : undefined,
    };

    createMutation.mutate(payload as any, {
      onSuccess: () => {
        reset();
        onOpenChange(false);
      },
      onError: (error: any) => {
        setErrorMessage(error?.message || "Terjadi kesalahan saat membuat IKU");
      },
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) reset();
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-2xl rounded-2xl p-4 sm:p-6 overflow-y-auto max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Tambah IKU Baru</DialogTitle>
          <DialogDescription>
            Buat Indikator Kinerja Utama baru untuk periode aktif.
          </DialogDescription>
        </DialogHeader>
        {errorMessage && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
            <p className="font-medium">Error:</p>
            <p>{errorMessage}</p>
          </div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">
                Kode <span className="text-navy-400">(opsional)</span>
              </Label>
              <Input
                placeholder="Auto-generated (misal: IKU-01)"
                {...register("code")}
                className={cn("rounded-xl border-warm-200", errors.code && "border-red-400")}
              />
              <FormError message={errors.code?.message} />
              <p className="text-xs text-navy-400 mt-1">
                Kosongkan untuk generate otomatis.
              </p>
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Target (%)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                placeholder="0-100"
                {...register("target", { valueAsNumber: true })}
                className={cn("rounded-xl border-warm-200", errors.target && "border-red-400")}
              />
              <FormError message={errors.target?.message} />
              <p className="text-xs text-navy-400 mt-1">
                Target pencapaian 0-100%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">
                Tahun / Periode <span className="text-red-500">*</span>
              </Label>
              <Controller
                name="periodeId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className={cn("rounded-xl border-warm-200", errors.periodeId && "border-red-400")}>
                      <SelectValue placeholder="Pilih periode..." />
                    </SelectTrigger>
                    <SelectContent>
                      {periodeList.map((periode) => (
                        <SelectItem key={periode.id} value={periode.id}>
                          {periode.name} {periode.isActive && "(Aktif)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={errors.periodeId?.message} />
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Tim (Opsional)</Label>
              <Controller
                name="timId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || "none"} onValueChange={field.onChange}>
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue placeholder="Pilih tim (opsional)..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Tidak ada tim</SelectItem>
                      {timList.map((tim) => (
                        <SelectItem key={tim.id} value={tim.id}>
                          {tim.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={errors.timId?.message} />
            </div>
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Nama</Label>
            <Input
              placeholder="Nama indikator kinerja utama"
              {...register("name")}
              className={cn("rounded-xl border-warm-200", errors.name && "border-red-400")}
            />
            <FormError message={errors.name?.message} />
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat (opsional)"
              {...register("description")}
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
            />
            <FormError message={errors.description?.message} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// --- Edit Dialog ---
function EditIKUDialog({
  item,
  open,
  onOpenChange,
}: {
  item: IKU | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: timRes } = useTimList();
  const updateMutation = useUpdateIKU();

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<UpdateIKUInput>({
    resolver: zodResolver(UpdateIKUSchema),
  });

  const timList = timRes?.data ?? [];

  // Sync form when item changes
  useEffect(() => {
    if (item && open) {
      reset({
        name: item.name,
        description: item.description ?? "",
        timId: item.timId ?? "none" as any,
        target: item.target,
        code: item.code,
      });
    }
  }, [item, open, reset]);

  const onSubmit = (values: UpdateIKUInput) => {
    if (!item) return;

    updateMutation.mutate(
      {
        id: item.id,
        ...values,
        timId: values.timId && values.timId !== "none" ? values.timId : null,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl rounded-2xl p-4 sm:p-6 overflow-y-auto max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Edit IKU</DialogTitle>
          <DialogDescription>
            Perbarui data indikator kinerja utama.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          {item && (
            <div className="rounded-lg bg-warm-50 px-4 py-3 text-sm text-navy-600 space-y-1">
              <p>
                <span className="font-medium">Kode:</span> {item.code}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">Target (%)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                placeholder="0-100"
                {...register("target", { valueAsNumber: true })}
                className={cn("rounded-xl border-warm-200", errors.target && "border-red-400")}
              />
              <FormError message={errors.target?.message} />
              <p className="text-xs text-navy-400 mt-1">
                Target pencapaian 0-100%
              </p>
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Tim (Opsional)</Label>
              <Controller
                name="timId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || "none"} onValueChange={field.onChange}>
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue placeholder="Pilih tim (opsional)..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Tidak ada tim</SelectItem>
                      {timList.map((tim) => (
                        <SelectItem key={tim.id} value={tim.id}>
                          {tim.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={errors.timId?.message} />
            </div>
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Nama</Label>
            <Input
              placeholder="Nama indikator kinerja utama"
              {...register("name")}
              className={cn("rounded-xl border-warm-200", errors.name && "border-red-400")}
            />
            <FormError message={errors.name?.message} />
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat (opsional)"
              {...register("description")}
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
            />
            <FormError message={errors.description?.message} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Simpan Perubahan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// --- Delete Confirmation Dialog ---
function DeleteIKUDialog({
  item,
  open,
  onOpenChange,
}: {
  item: IKU | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const deleteMutation = useDeleteIKU();

  const handleDelete = () => {
    if (!item) return;
    deleteMutation.mutate(item.id, {
      onSuccess: () => {
        onOpenChange(false);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Hapus IKU</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus indikator kinerja utama ini?
            Tindakan ini dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>
        {item && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 space-y-1">
            <p className="font-medium">
              {item.code} - {item.name}
            </p>
            {item.tim?.name && (
              <p className="text-red-600">Tim: {item.tim.name}</p>
            )}
            <p className="text-red-600">Target: {item.target}%</p>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Hapus
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// --- Main Page ---
export default function IKUPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<IKU | null>(null);
  const [deleteItem, setDeleteItem] = useState<IKU | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);
  const [filterTimId, setFilterTimId] = useState<string>("all");
  const [filterPeriodeId, setFilterPeriodeId] = useState<string>("all");
  const [page, setPage] = useState(1);

  const { data: periodeResPage } = usePeriodeList();
  const periodeListPage = useMemo(() => periodeResPage?.data ?? [], [periodeResPage?.data]);

  // Set default active period for filter
  useEffect(() => {
    if (filterPeriodeId === "all" && periodeListPage.length > 0) {
      const activePeriode = periodeListPage.find((p) => p.isActive);
      if (activePeriode) {
        setFilterPeriodeId(activePeriode.id);
      } else {
        setFilterPeriodeId(periodeListPage[0].id);
      }
    }
  }, [periodeListPage, filterPeriodeId]);

  // Build API filters from selected dropdowns
  const apiFilters = useMemo(() => {
    const filters: Record<string, string | undefined> = {};
    if (filterTimId !== "all") filters.timId = filterTimId;
    if (filterPeriodeId !== "all") filters.periodeId = filterPeriodeId;
    if (debouncedSearch) filters.search = debouncedSearch;
    filters.page = String(page);
    filters.limit = String(PAGE_LIMIT);
    return filters;
  }, [debouncedSearch, filterPeriodeId, filterTimId, page]);

  const { data: ikuRes, isLoading } = useIKUList(apiFilters);
  const { data: timRes } = useTimList();

  const ikuList = useMemo(() => ikuRes?.data ?? [], [ikuRes?.data]);
  const timList = useMemo(() => timRes?.data ?? [], [timRes?.data]);
  const total = ikuRes?.total ?? 0;
  const totalPages = ikuRes?.pagination?.totalPages ?? Math.max(1, Math.ceil(total / PAGE_LIMIT));

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterPeriodeId, filterTimId]);

  // Stats
  const stats = useMemo(() => {
    const all = ikuList;
    const avgTarget =
      all.length > 0
        ? all.reduce((sum, iku) => sum + iku.target, 0) / all.length
        : 0;
    return {
      total: all.length,
      avgTarget: avgTarget.toFixed(1),
      withTim: all.filter((iku) => iku.timId).length,
      noTim: all.filter((iku) => !iku.timId).length,
    };
  }, [ikuList]);

  return (
    <>
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total IKU"
            value={stats.total}
            icon={FileText}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle="Periode aktif"
          />
          <StatCard
            title="Rata-rata Target"
            value={`${stats.avgTarget}%`}
            icon={Target}
            iconBgColor="bg-blue-50"
            iconColor="text-blue-600"
            subtitle="Target pencapaian"
          />
          <StatCard
            title="Dengan Tim"
            value={stats.withTim}
            icon={TrendingUp}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-600"
            subtitle="Assigned ke tim"
          />
          <StatCard
            title="Tanpa Tim"
            value={stats.noTim}
            icon={FileText}
            iconBgColor="bg-warm-100"
            iconColor="text-navy-500"
            subtitle="Belum assigned"
          />
        </div>

        {/* Search, Filter & Actions */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari IKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full sm:w-64 border-warm-200 rounded-lg"
              />
            </div>
            <Select value={filterPeriodeId} onValueChange={setFilterPeriodeId}>
              <SelectTrigger className={cn(
                "w-full sm:w-[180px] border-warm-200 rounded-lg transition-colors",
                filterPeriodeId !== "all" && "border-navy-400 bg-navy-50"
              )}>
                <SelectValue placeholder="Semua Tahun" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Tahun</SelectItem>
                {periodeListPage.map((periode) => (
                  <SelectItem key={periode.id} value={periode.id}>
                    {periode.name} {periode.isActive && "(Aktif)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filterTimId} onValueChange={setFilterTimId}>
              <SelectTrigger className={cn(
                "w-full sm:w-[180px] border-warm-200 rounded-lg transition-colors",
                filterTimId !== "all" && "border-navy-400 bg-navy-50"
              )}>
                <SelectValue placeholder="Semua Tim" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Tim</SelectItem>
                {timList.map((tim) => (
                  <SelectItem key={tim.id} value={tim.id}>
                    {tim.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Tambah IKU
          </Button>
        </div>

        {/* Table */}
        <Card className="border-warm-200 overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
              <span className="ml-2 text-sm text-navy-500">Memuat data...</span>
            </div>
          ) : ikuList.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada IKU"
              description={
                searchQuery
                  ? "Tidak ditemukan data yang sesuai dengan pencarian."
                  : "Buat indikator kinerja utama pertama untuk memulai."
              }
              action={
                !searchQuery ? (
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Tambah IKU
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
                      Nama IKU
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Tim
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28 text-center">
                      Target
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-24 text-center">
                      RK Ketua
                    </TableHead>
                    <TableHead className="px-6 w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ikuList.map((iku) => (
                    <TableRow key={iku.id} className="hover:bg-warm-50/50">
                      <TableCell className="px-6 py-4">
                        <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-md bg-navy-800 text-white text-xs font-bold whitespace-nowrap">
                          {iku.code}
                        </span>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <div>
                          <p className="font-medium text-navy-900">
                            {iku.name}
                          </p>
                          {iku.description && (
                            <p className="text-xs text-navy-400 mt-0.5 line-clamp-1">
                              {iku.description}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        {iku.tim?.name ? (
                          <p className="text-sm text-navy-700">
                            {iku.tim.name}
                          </p>
                        ) : (
                          <span className="text-xs text-navy-400">
                            Tidak ada tim
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center">
                        <Badge
                          variant="outline"
                          className="bg-blue-50 text-blue-700 border-blue-200 rounded-full text-xs font-semibold"
                        >
                          {iku.target}%
                        </Badge>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center">
                        <Badge
                          variant="outline"
                          className="bg-navy-50 text-navy-600 border-navy-200 rounded-full text-[11px]"
                        >
                          {iku._count?.rkKetua ?? 0}
                        </Badge>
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
                                  onClick={() => setEditItem(iku)}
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
                                  onClick={() => setDeleteItem(iku)}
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
          )}

          {/* Footer */}
          {ikuList.length > 0 && (
            <ListPagination
              currentCount={ikuList.length}
              itemLabel="IKU"
              page={page}
              total={total}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          )}
        </Card>

        {/* Dialogs */}
        <CreateIKUDialog open={createOpen} onOpenChange={setCreateOpen} />
        <EditIKUDialog
          item={editItem}
          open={!!editItem}
          onOpenChange={(v) => {
            if (!v) setEditItem(null);
          }}
        />
        <DeleteIKUDialog
          item={deleteItem}
          open={!!deleteItem}
          onOpenChange={(v) => {
            if (!v) setDeleteItem(null);
          }}
        />
      </div>
    </>
  );
}
