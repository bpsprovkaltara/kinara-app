"use client";

import { useState, useMemo, useEffect } from "react";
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
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { Badge } from "@/presentation/components/ui/badge";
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
  useRKKetuaList,
  useCreateRKKetua,
  useUpdateRKKetua,
  useDeleteRKKetua,
  type RKKetua,
} from "@/presentation/hooks/use-rk-ketua";
import { useIKUList } from "@/presentation/hooks/use-iku";
import { useTimList } from "@/presentation/hooks/use-tim";

// --- Create Dialog ---
function CreateRKKetuaDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [ikuId, setIkuId] = useState("");
  const [timId, setTimId] = useState("");

  const { data: ikuRes } = useIKUList();
  const { data: timRes } = useTimList();
  const createMutation = useCreateRKKetua();

  const ikuList = ikuRes?.data ?? [];
  const timList = timRes?.data ?? [];

  const resetForm = () => {
    setCode("");
    setName("");
    setDescription("");
    setIkuId("");
    setTimId("");
  };

  const handleSubmit = () => {
    if (!code.trim() || !name.trim() || !ikuId || !timId) return;
    createMutation.mutate(
      { code, name, description: description || undefined, ikuId, timId, status: "DRAFT" },
      {
        onSuccess: () => {
          resetForm();
          onOpenChange(false);
        },
      }
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm();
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
        <div className="space-y-4 py-2">
          <div>
            <Label className="text-navy-700 mb-1.5">IKU</Label>
            <Select value={ikuId} onValueChange={setIkuId}>
              <SelectTrigger className="rounded-xl border-warm-200">
                <SelectValue placeholder="Pilih IKU..." />
              </SelectTrigger>
              <SelectContent>
                {ikuList.map((iku) => (
                  <SelectItem key={iku.id} value={iku.id}>
                    {iku.code} - {iku.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Tim</Label>
            <Select value={timId} onValueChange={setTimId}>
              <SelectTrigger className="rounded-xl border-warm-200">
                <SelectValue placeholder="Pilih tim..." />
              </SelectTrigger>
              <SelectContent>
                {timList.map((tim) => (
                  <SelectItem key={tim.id} value={tim.id}>
                    {tim.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Kode</Label>
            <Input
              placeholder="Contoh: RK-K-01"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="rounded-xl border-warm-200"
            />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Nama</Label>
            <Input
              placeholder="Nama rencana kinerja ketua"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border-warm-200"
            />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat (opsional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!code.trim() || !name.trim() || !ikuId || !timId || createMutation.isPending}
          >
            {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Simpan
          </Button>
        </DialogFooter>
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
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("DRAFT");

  const updateMutation = useUpdateRKKetua();

  // Sync form when item changes
  useEffect(() => {
    if (item && open) {
      setName(item.name);
      setDescription(item.description ?? "");
      setStatus(item.status);
    }
  }, [item, open]);

  const handleOpenChange = (v: boolean) => {
    onOpenChange(v);
  };

  const handleSubmit = () => {
    if (!item || !name.trim()) return;
    updateMutation.mutate(
      { id: item.id, name, description: description || undefined, status },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit RK Ketua</DialogTitle>
          <DialogDescription>
            Perbarui data rencana kinerja ketua.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {item && (
            <div className="rounded-lg bg-warm-50 px-4 py-3 text-sm text-navy-600 space-y-1">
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
            <Label className="text-navy-700 mb-1.5">Nama</Label>
            <Input
              placeholder="Nama rencana kinerja ketua"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border-warm-200"
            />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat (opsional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
            />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="rounded-xl border-warm-200">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="DIAJUKAN">Diajukan</SelectItem>
                <SelectItem value="DISETUJUI">Disetujui</SelectItem>
                <SelectItem value="REVISI">Revisi</SelectItem>
                <SelectItem value="FINAL">Final</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!name.trim() || updateMutation.isPending}
          >
            {updateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Simpan Perubahan
          </Button>
        </DialogFooter>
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
          <DialogTitle>Hapus RK Ketua</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus rencana kinerja ketua ini? Tindakan ini dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>
        {item && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 space-y-1">
            <p className="font-medium">{item.code} - {item.name}</p>
            {item.tim?.name && <p className="text-red-600">Tim: {item.tim.name}</p>}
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
            {deleteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Hapus
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// --- Main Page ---
export default function RKKetuaPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<RKKetua | null>(null);
  const [deleteItem, setDeleteItem] = useState<RKKetua | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterIkuId, setFilterIkuId] = useState<string>("all");
  const [filterTimId, setFilterTimId] = useState<string>("all");

  // Build API filters from selected dropdowns
  const apiFilters = useMemo(() => {
    const filters: Record<string, string | undefined> = {};
    if (filterIkuId !== "all") filters.ikuId = filterIkuId;
    if (filterTimId !== "all") filters.timId = filterTimId;
    return filters;
  }, [filterIkuId, filterTimId]);

  const { data: rkRes, isLoading } = useRKKetuaList(apiFilters);
  const { data: ikuRes } = useIKUList();
  const { data: timRes } = useTimList();

  const rkKetuaList = useMemo(() => rkRes?.data ?? [], [rkRes?.data]);
  const ikuList = ikuRes?.data ?? [];
  const timList = timRes?.data ?? [];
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
    <AppShell title="RK Ketua" description="Rencana Kinerja Ketua Tim">
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total RK Ketua"
            value={stats.total}
            icon={FileText}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle="Periode aktif"
          />
          <StatCard
            title="Draft"
            value={stats.draft}
            icon={Clock}
            iconBgColor="bg-warm-100"
            iconColor="text-navy-500"
            subtitle="Belum diajukan"
          />
          <StatCard
            title="Diajukan"
            value={stats.diajukan}
            icon={Send}
            iconBgColor="bg-purple-50"
            iconColor="text-purple-600"
            subtitle="Menunggu persetujuan"
          />
          <StatCard
            title="Disetujui / Final"
            value={stats.disetujui}
            icon={CheckCircle2}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-600"
            subtitle="Sudah berjalan"
          />
        </div>

        {/* Search, Filter & Actions */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari RK Ketua..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full sm:w-64 border-warm-200 rounded-lg"
              />
            </div>
            <Select value={filterIkuId} onValueChange={setFilterIkuId}>
              <SelectTrigger className={cn(
                "w-full sm:w-[200px] border-warm-200 rounded-lg transition-colors",
                filterIkuId !== "all" && "border-navy-400 bg-navy-50"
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
            {(filterIkuId !== "all" || filterTimId !== "all") && (
              <button
                onClick={() => { setFilterIkuId("all"); setFilterTimId("all"); }}
                className="inline-flex items-center gap-1 text-xs text-navy-400 hover:text-red-500 transition-colors whitespace-nowrap"
              >
                <X className="h-3 w-3" />
                Reset filter
              </button>
            )}
          </div>
          <Button onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Tambah RK Ketua
          </Button>
        </div>

        {/* Table */}
        <Card className="border-warm-200 overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
              <span className="ml-2 text-sm text-navy-500">Memuat data...</span>
            </div>
          ) : filteredData.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada RK Ketua"
              description={
                searchQuery
                  ? "Tidak ditemukan data yang sesuai dengan pencarian."
                  : "Buat rencana kinerja ketua pertama untuk memulai."
              }
              action={
                !searchQuery ? (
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
                  <TableRow className="bg-warm-50 hover:bg-warm-50">
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-20">
                      Kode
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Nama RK Ketua
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      IKU
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Tim
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28">
                      Status
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-24 text-center">
                      Proyek
                    </TableHead>
                    <TableHead className="px-6 w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((rk) => (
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
                        <div className="max-w-[200px]">
                          <p className="text-sm text-navy-700 truncate">
                            {rk.iku?.name ?? "-"}
                          </p>
                          {rk.iku?.code && (
                            <p className="text-xs text-navy-400">{rk.iku.code}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <p className="text-sm text-navy-700">
                          {rk.tim?.name ?? "-"}
                        </p>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <StatusBadge status={rk.status} />
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center">
                        <Badge
                          variant="outline"
                          className="bg-navy-50 text-navy-600 border-navy-200 rounded-full text-[11px]"
                        >
                          {rk._count?.proyek ?? 0}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <TooltipProvider delayDuration={300}>
                          <div className="flex items-center gap-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50" onClick={() => setEditItem(rk)}>
                                  <Pencil className="h-3.5 w-3.5 text-navy-400" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Edit</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-red-50" onClick={() => setDeleteItem(rk)}>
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
          {filteredData.length > 0 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-warm-100">
              <p className="text-xs text-navy-400">
                Menampilkan {filteredData.length} dari {total} RK Ketua
              </p>
            </div>
          )}
        </Card>

        {/* Dialogs */}
        <CreateRKKetuaDialog open={createOpen} onOpenChange={setCreateOpen} />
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
    </AppShell>
  );
}
