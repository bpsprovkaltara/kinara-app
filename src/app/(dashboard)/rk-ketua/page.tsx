"use client";


/**
 * Modul: Halaman: /rk-ketua
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState, useMemo, useEffect } from "react";
import { useSession } from "next-auth/react";
import { canAccessIKU, isAuditor, isKepala } from "@/application/policies/role-policy";
import type { Tim } from "@/presentation/hooks/use-tim";
import {
  Plus,
  Search,
  Pencil,
  Eye,
  Trash2,
  FileText,
  CheckCircle2,
  Clock,
  Send,
  Loader2,
  X,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Button } from "@/presentation/components/registry-ui/button";
import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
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
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateRKKetuaSchema, UpdateRKKetuaSchema, type CreateRKKetuaInput, type UpdateRKKetuaInput } from "@/shared/validations/rk-ketua.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import {
  useRKKetuaList,
  useCreateRKKetua,
  useUpdateRKKetua,
  useDeleteRKKetua,
  type RKKetua,
} from "@/presentation/hooks/use-rk-ketua";
import { Combobox } from "@/presentation/components/registry-ui/combobox";
import { useIKUList } from "@/presentation/hooks/use-iku";
import { useTimList } from "@/presentation/hooks/use-tim";
import { useSearchQueryParam } from "@/presentation/hooks/use-search-query-param";
import { hasKepalaRights } from "@/shared/constants/role.constants";

const statusOptions = [
  { value: "DRAFT", label: "Draft", color: "bg-border-strong" },
  { value: "DIAJUKAN", label: "Diajukan", color: "bg-primary" },
  { value: "DISETUJUI", label: "Disetujui", color: "bg-feedback-success" },
  { value: "REVISI", label: "Revisi", color: "bg-feedback-warning" },
  { value: "FINAL", label: "Final", color: "bg-feedback-info" },
];

// --- Create Dialog ---
type SelectableIku = { id: string; code: string; name: string; timId?: string | null };

function CreateRKKetuaDialog({
  open,
  onOpenChange,
  ikuList,
  timList,
  useTeamIku,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ikuList: SelectableIku[];
  timList: Tim[];
  useTeamIku: boolean;
}) {
  const createMutation = useCreateRKKetua();

  const ikuOptions = useMemo(() => 
    ikuList.map((iku: any) => ({
      value: iku.id,
      label: iku.code,
      description: iku.name
    })), [ikuList]);

  const timOptions = useMemo(() => 
    timList.map((tim: any) => ({
      value: tim.id,
      label: tim.name
    })), [timList]);

  const form = useForm<CreateRKKetuaInput>({
    resolver: zodResolver(CreateRKKetuaSchema),
    defaultValues: { status: "DRAFT" },
  });

  const selectedIkuId = form.watch("ikuId");

  const filteredTimOptions = useMemo(() => {
    if (!selectedIkuId) return timOptions;
    if (useTeamIku) {
      return timOptions.filter(({ value }) => timList.some(
        (tim) => tim.id === value && tim.iku?.some((iku) => iku.id === selectedIkuId),
      ));
    }
    const selectedIku = ikuList.find((iku) => iku.id === selectedIkuId);
    if (!selectedIku?.timId) return timOptions;
    return timOptions.filter((tim) => tim.value === selectedIku.timId);
  }, [selectedIkuId, timOptions, ikuList, timList, useTeamIku]);

  useEffect(() => {
    if (!selectedIkuId) return;
    if (filteredTimOptions.some((tim) => tim.value === form.getValues("timId"))) return;
    form.setValue("timId", filteredTimOptions.length === 1 ? filteredTimOptions[0].value : "");
  }, [selectedIkuId, filteredTimOptions, form]);

  const onSubmit = form.handleSubmit((values) => {
    createMutation.mutate(
      { 
        ...values,
        description: values.description || undefined,
      },
      {
        onSuccess: () => {
          form.reset();
          onOpenChange(false);
        },
      }
    );
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) form.reset();
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Tambah RK Ketua Baru</DialogTitle>
          <DialogDescription>
            Buat rencana kinerja ketua baru untuk IKU yang dipilih.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 py-2">
          <div>
            <Label className="text-content-primary mb-1.5">IKU <span className="text-feedback-danger">*</span></Label>
            <Controller
              name="ikuId"
              control={form.control}
              render={({ field }) => (
                <Combobox
                allowDeselect={false}
                  options={ikuOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Pilih IKU..."
                  searchPlaceholder="Cari kode/nama IKU..."
                  className={cn("rounded-xl border-border-subtle", form.formState.errors.ikuId && "border-feedback-danger")}
                />
              )}
            />
            <FormError message={form.formState.errors.ikuId?.message} />
          </div>
          <div>
            <Label className="text-content-primary mb-1.5">Tim <span className="text-feedback-danger">*</span></Label>
            <Controller
              name="timId"
              control={form.control}
              render={({ field }) => (
                <Combobox
                allowDeselect={false}
                  options={filteredTimOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Pilih tim..."
                  searchPlaceholder="Cari nama tim..."
                  className={cn("rounded-xl border-border-subtle", form.formState.errors.timId && "border-feedback-danger")}
                />
              )}
            />
            <FormError message={form.formState.errors.timId?.message} />
          </div>
          <div>
            <Label className="text-content-primary mb-1.5">Kode <span className="text-content-secondary">(opsional)</span></Label>
            <Input
              placeholder="Contoh: RKK-01"
              {...form.register("code", { setValueAs: (value: string) => value || undefined })}
              className={cn("rounded-xl border-border-subtle", form.formState.errors.code && "border-feedback-danger")}
            />
            <FormError message={form.formState.errors.code?.message} />
          </div>
          <div>
            <Label className="text-content-primary mb-1.5">Nama <span className="text-feedback-danger">*</span></Label>
            <Input
              placeholder="Nama rencana kinerja ketua"
              {...form.register("name")}
              className={cn("rounded-xl border-border-subtle", form.formState.errors.name && "border-feedback-danger")}
            />
            <FormError message={form.formState.errors.name?.message} />
          </div>
          <div>
            <Label className="text-content-primary mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat (opsional)"
              {...form.register("description")}
              className="w-full px-4 py-2.5 rounded-xl border border-border-subtle text-sm text-content-primary placeholder:text-content-tertiary hover:border-border-default focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-[color,border-color,box-shadow] duration-fast ease-out resize-none"
            />
            <FormError message={form.formState.errors.description?.message} />
          </div>

          {createMutation.isError && (
            <p className="text-sm text-feedback-danger bg-feedback-danger-bg p-3 rounded-lg">
              Gagal membuat RK Ketua. Silakan coba lagi.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// --- Edit Dialog ---
function EditRKKetuaDialog({
  item,
  open,
  onOpenChange,
}: {
  item: RKKetua | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const updateMutation = useUpdateRKKetua();
  const { data: session } = useSession();

  // Hanya Kepala yang berwenang menyetujui atau meminta revisi RK Ketua
  const canApprove = useMemo(() => {
    const role = (session?.user as any)?.pegawai?.role;
    return hasKepalaRights(role);
  }, [session]);

  const filteredStatusOptions = useMemo(() => {
    if (canApprove) return statusOptions;
    return statusOptions.filter(
      (opt) => opt.value === "DRAFT" || opt.value === "DIAJUKAN"
    );
  }, [canApprove]);

  const form = useForm<UpdateRKKetuaInput>({
    resolver: zodResolver(UpdateRKKetuaSchema),
  });

  // Sync form when item changes
  useEffect(() => {
    if (item && open) {
      form.reset({
        name: item.name,
        description: item.description ?? "",
        status: item.status as any,
      });
    }
  }, [item, open, form]);

  const onSubmit = form.handleSubmit((values) => {
    if (!item) return;
    updateMutation.mutate(
      { 
        id: item.id, 
        ...values,
        description: values.description || undefined,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      }
    );
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit RK Ketua</DialogTitle>
          <DialogDescription>
            Perbarui data rencana kinerja ketua.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 py-2">
          {item && (
            <div className="rounded-lg bg-surface-canvas px-4 py-3 text-sm text-content-secondary space-y-1">
              <p>
                <span className="font-medium">Kode:</span> {item.code}
              </p>
              <p>
                <span className="font-medium">IKU:</span> {item.iku?.name ?? item.ikuId}
              </p>
              <p>
                <span className="font-medium">Tim:</span> {item.tim?.name ?? item.timId}
              </p>
            </div>
          )}
          <div>
            <Label className="text-content-primary mb-1.5">Nama <span className="text-feedback-danger">*</span></Label>
            <Input
              placeholder="Nama rencana kinerja ketua"
              {...form.register("name")}
              className={cn("rounded-xl border-border-subtle", form.formState.errors.name && "border-feedback-danger")}
            />
            <FormError message={form.formState.errors.name?.message} />
          </div>
          <div>
            <Label className="text-content-primary mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat (opsional)"
              {...form.register("description")}
              className="w-full px-4 py-2.5 rounded-xl border border-border-subtle text-sm text-content-primary placeholder:text-content-tertiary hover:border-border-default focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-[color,border-color,box-shadow] duration-fast ease-out resize-none"
            />
            <FormError message={form.formState.errors.description?.message} />
          </div>
          <div>
            <Label className="text-content-primary mb-1.5">Status</Label>
            <Controller
              name="status"
              control={form.control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger aria-label="Status" className="rounded-xl border-border-subtle">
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
            <FormError message={form.formState.errors.status?.message} />
          </div>

          {updateMutation.isError && (
            <p className="text-sm text-feedback-danger bg-feedback-danger-bg p-3 rounded-lg">
              Gagal mengubah RK Ketua. Silakan coba lagi.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// --- Delete Confirmation Dialog ---
function DeleteRKKetuaDialog({
  item,
  open,
  onOpenChange,
}: {
  item: RKKetua | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const deleteMutation = useDeleteRKKetua();

  // false menahan ConfirmDialog tetap terbuka saat hapus gagal.
  const handleDelete = async () => {
    if (!item) return false;
    try {
      await deleteMutation.mutateAsync(item.id);
      return true;
    } catch {
      return false;
    }
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) deleteMutation.reset();
      }}
      title="Hapus RK Ketua"
      description={
        <>
          <p>Apakah Anda yakin ingin menghapus rencana kinerja ketua ini? Tindakan ini dapat dibatalkan.</p>
          {item && (
            <div className="mt-3 rounded-lg bg-feedback-danger-bg px-4 py-3 text-sm text-crimson-700 space-y-1">
              <p className="font-medium">{item.code} - {item.name}</p>
              {item.tim?.name && <p>Tim: {item.tim.name}</p>}
            </div>
          )}
        </>
      }
      confirmLabel="Hapus"
      busyLabel="Menghapus…"
      variant="destructive"
      showReason={false}
      busy={deleteMutation.isPending}
      error={deleteMutation.error?.message}
      onConfirm={handleDelete}
    />
  );
}

// --- Main Page ---
export default function RKKetuaPage() {
  const { data: session, status: sessionStatus } = useSession();
  const readOnly = sessionStatus === "loading" || isAuditor(session);
  const userIsKepala = isKepala(session);
  const pegawaiId = session?.user?.pegawai?.id;
  const canListIku = canAccessIKU(session);
  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<RKKetua | null>(null);
  const [deleteItem, setDeleteItem] = useState<RKKetua | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  // `?q=` dari pencarian global topbar langsung mengisi kotak cari.
  useSearchQueryParam(setSearchQuery);
  const [filterIkuId, setFilterIkuId] = useState<string>("all");
  const [filterTimId, setFilterTimId] = useState<string>("all");
  const updateMutation = useUpdateRKKetua();

  // Build API filters from selected dropdowns
  const apiFilters = useMemo(() => {
    const filters: Record<string, string | undefined> = {};
    if (filterIkuId !== "all") filters.ikuId = filterIkuId;
    if (filterTimId !== "all") filters.timId = filterTimId;
    return filters;
  }, [filterIkuId, filterTimId]);

  const { data: rkRes, isLoading } = useRKKetuaList(apiFilters);
  const { data: ikuRes } = useIKUList({}, { enabled: canListIku });
  const { data: timRes } = useTimList();
  const { data: ledTeamsRes } = useTimList(
    { ketuaPegawaiId: pegawaiId, isActive: true, limit: 100 },
    { enabled: !!pegawaiId && !userIsKepala && !readOnly },
  );

  const rkKetuaList = useMemo(() => rkRes?.data ?? [], [rkRes?.data]);
  const timList = useMemo(() => timRes?.data ?? [], [timRes?.data]);
  const ledTeams = useMemo(() => ledTeamsRes?.data ?? [], [ledTeamsRes?.data]);
  const teamIku = useMemo(() => Array.from(new Map(
    ledTeams.flatMap((team) => (team.iku ?? []).map((iku) => [iku.id, iku] as const)),
  ).values()), [ledTeams]);
  const ikuList = canListIku ? ikuRes?.data ?? [] : teamIku;
  const canCreate = !readOnly && (userIsKepala || ledTeams.length > 0);
  const total = rkRes?.total ?? 0;

  // Client-side search filter
  const filteredData = useMemo(() => {
    if (!searchQuery.trim()) return rkKetuaList;
    const q = searchQuery.toLowerCase();
    return rkKetuaList.filter(
      (rk) =>
        rk.name.toLowerCase().includes(q) ||
        rk.code.toLowerCase().includes(q) ||
        rk.iku?.name?.toLowerCase().includes(q) ||
        rk.tim?.name?.toLowerCase().includes(q)
    );
  }, [rkKetuaList, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const all = rkKetuaList;
    return {
      total: all.length,
      draft: all.filter((r) => r.status === "DRAFT").length,
      diajukan: all.filter((r) => r.status === "DIAJUKAN").length,
      disetujui: all.filter((r) => r.status === "DISETUJUI" || r.status === "FINAL").length,
    };
  }, [rkKetuaList]);

  return (
    <>
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total RK Ketua"
            value={stats.total}
            icon={FileText}
            iconBgColor="bg-surface-sunken"
            iconColor="text-content-primary"
            subtitle="Periode aktif"
          />
          <StatCard
            title="Draft"
            value={stats.draft}
            icon={Clock}
            iconBgColor="bg-surface-sunken"
            iconColor="text-content-secondary"
            subtitle="Belum diajukan"
          />
          <StatCard
            title="Diajukan"
            value={stats.diajukan}
            icon={Send}
            iconBgColor="bg-surface-sunken"
            iconColor="text-content-primary"
            subtitle="Menunggu persetujuan"
          />
          <StatCard
            title="Disetujui / Final"
            value={stats.disetujui}
            icon={CheckCircle2}
            iconBgColor="bg-feedback-success-bg"
            iconColor="text-feedback-success"
            subtitle="Sudah berjalan"
          />
        </div>

        {/* Search, Filter & Actions */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-content-secondary" />
              <Input
                placeholder="Cari RK Ketua..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full sm:w-64 border-border-subtle rounded-lg"
              />
            </div>
            <Select value={filterIkuId} onValueChange={setFilterIkuId}>
              <SelectTrigger aria-label="Filter IKU" className={cn(
                "w-full sm:w-[200px] border-border-subtle rounded-lg transition-colors",
                filterIkuId !== "all" && "border-primary bg-surface-sunken"
              )}>
                <SelectValue placeholder="Semua IKU" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua IKU</SelectItem>
                {ikuList.map((iku) => (
                  <SelectItem key={iku.id} value={iku.id}>
                    {iku.code} - {iku.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterTimId} onValueChange={setFilterTimId}>
              <SelectTrigger aria-label="Filter tim" className={cn(
                "w-full sm:w-[180px] border-border-subtle rounded-lg transition-colors",
                filterTimId !== "all" && "border-primary bg-surface-sunken"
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
          {canCreate && (
            <Button onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
              <Plus className="h-4 w-4" />
              Tambah RK Ketua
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
          ) : filteredData.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada RK Ketua"
              description={
                searchQuery
                  ? "Tidak ditemukan data yang sesuai dengan pencarian."
                  : canCreate ? "Buat rencana kinerja ketua pertama untuk memulai." : "Belum ada rencana kinerja ketua untuk ditampilkan."
              }
              action={
                canCreate && !searchQuery ? (
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Tambah RK Ketua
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
                      Nama RK Ketua
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6">
                      IKU
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6">
                      Tim
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6 w-28">
                      Status
                    </TableHead>
                    <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6 w-24 text-center">
                      Proyek
                    </TableHead>
                    <TableHead className="px-6 w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((rk) => (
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
                        <div className="max-w-[200px]">
                          <p className="text-sm text-content-primary truncate">
                            {rk.iku?.name ?? "-"}
                          </p>
                          {rk.iku?.code && (
                            <p className="text-xs text-content-secondary">{rk.iku.code}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <p className="text-sm text-content-primary">
                          {rk.tim?.name ?? "-"}
                        </p>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <StatusBadge status={rk.status} />
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center">
                        <Badge
                          variant="outline"
                          className="bg-surface-sunken text-content-secondary border-border-default rounded-full text-[11px]"
                        >
                          {rk._count?.proyek ?? 0}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        {!readOnly && (
                          <TooltipProvider delayDuration={300}>
                            <div className="flex items-center gap-1">
                              {(rk.status === "DRAFT" || rk.status === "REVISI") && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button aria-label="Ajukan RK"
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-primary"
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
                                  <Button aria-label="Edit RK Ketua" variant="ghost" size="icon" className="h-8 w-8 opacity-85 hover:opacity-100 hover:bg-surface-sunken" onClick={() => setEditItem(rk)}>
                                    <Pencil className="h-3.5 w-3.5 text-content-secondary" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Edit</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button aria-label="Hapus RK Ketua" variant="ghost" size="icon" className="h-8 w-8 opacity-85 hover:opacity-100 hover:bg-feedback-danger-bg" onClick={() => setDeleteItem(rk)}>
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
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Footer */}
          {filteredData.length > 0 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-border-subtle">
              <p className="text-xs text-content-secondary">
                Menampilkan {filteredData.length} dari {total} RK Ketua
              </p>
            </div>
          )}
        </Card>

        {/* Dialogs */}
        {canCreate && <CreateRKKetuaDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          ikuList={userIsKepala ? ikuList : teamIku}
          timList={userIsKepala ? timList : ledTeams}
          useTeamIku={!userIsKepala}
        />}
        <EditRKKetuaDialog
          item={editItem}
          open={!!editItem}
          onOpenChange={(v) => {
            if (!v) setEditItem(null);
          }}
        />
        <DeleteRKKetuaDialog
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
