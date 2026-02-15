"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  FileText,
  Target,
  Clock,
  Loader2,
} from "lucide-react";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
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
  useIKIJPTList,
  useCreateIKIJPT,
  useUpdateIKIJPT,
  useDeleteIKIJPT,
  type IKIJPT,
} from "@/presentation/hooks/use-iki-jpt";
import { useRKJPTList } from "@/presentation/hooks/use-rk-jpt";
import { useTimList } from "@/presentation/hooks/use-tim";

// --- Create Dialog ---
function CreateIKIJPTDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [target, setTarget] = useState("");
  const [rkJptId, setRkJptId] = useState("");
  const [timId, setTimId] = useState("");

  const { data: rkJptRes } = useRKJPTList();
  const { data: timRes } = useTimList();
  const createMutation = useCreateIKIJPT();

  const rkJptList = rkJptRes?.data ?? [];
  const timList = timRes?.data ?? [];

  const resetForm = () => {
    setCode("");
    setName("");
    setDescription("");
    setTarget("");
    setRkJptId("");
    setTimId("");
  };

  const handleSubmit = () => {
    if (!code.trim() || !name.trim() || !rkJptId || !target) return;
    createMutation.mutate(
      {
        code,
        name,
        description: description || undefined,
        target: parseFloat(target),
        rkJptId,
        timId: timId || undefined,
      },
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
          <DialogTitle>Tambah IKI JPT Baru</DialogTitle>
          <DialogDescription>
            Buat indikator kinerja individu JPT baru untuk RK JPT yang dipilih.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="text-navy-700 mb-1.5">RK JPT</Label>
            <Select value={rkJptId} onValueChange={setRkJptId}>
              <SelectTrigger className="rounded-xl border-warm-200">
                <SelectValue placeholder="Pilih RK JPT..." />
              </SelectTrigger>
              <SelectContent>
                {rkJptList.map((rkJpt) => (
                  <SelectItem key={rkJpt.id} value={rkJpt.id}>
                    {rkJpt.code} - {rkJpt.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Tim (Opsional)</Label>
            <Select value={timId} onValueChange={setTimId}>
              <SelectTrigger className="rounded-xl border-warm-200">
                <SelectValue placeholder="Pilih tim..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Tidak ada</SelectItem>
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
              placeholder="Contoh: IKI-JPT-01"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="rounded-xl border-warm-200"
            />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Nama</Label>
            <Input
              placeholder="Nama indikator kinerja individu JPT"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border-warm-200"
            />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Target</Label>
            <Input
              type="number"
              placeholder="Contoh: 100"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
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
            disabled={!code.trim() || !name.trim() || !rkJptId || !target || createMutation.isPending}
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
function EditIKIJPTDialog({
  item,
  open,
  onOpenChange,
}: {
  item: IKIJPT | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [target, setTarget] = useState("");

  const updateMutation = useUpdateIKIJPT();

  // Sync form when item changes
  useEffect(() => {
    if (item && open) {
      setName(item.name);
      setDescription(item.description ?? "");
      setTarget(String(item.target));
    }
  }, [item, open]);

  const handleOpenChange = (v: boolean) => {
    onOpenChange(v);
  };

  const handleSubmit = () => {
    if (!item || !name.trim() || !target) return;
    updateMutation.mutate(
      { id: item.id, name, description: description || undefined, target: parseFloat(target) },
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
          <DialogTitle>Edit IKI JPT</DialogTitle>
          <DialogDescription>
            Perbarui data indikator kinerja individu JPT.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {item && (
            <div className="rounded-lg bg-warm-50 px-4 py-3 text-sm text-navy-600 space-y-1">
              <p>
                <span className="font-medium">Kode:</span> {item.code}
              </p>
              <p>
                <span className="font-medium">RK JPT:</span> {item.rkJptId}
              </p>
              {item.timId && (
                <p>
                  <span className="font-medium">Tim:</span> {item.timId}
                </p>
              )}
            </div>
          )}
          <div>
            <Label className="text-navy-700 mb-1.5">Nama</Label>
            <Input
              placeholder="Nama indikator kinerja individu JPT"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border-warm-200"
            />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Target</Label>
            <Input
              type="number"
              placeholder="Contoh: 100"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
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
            disabled={!name.trim() || !target || updateMutation.isPending}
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
function DeleteIKIJPTDialog({
  item,
  open,
  onOpenChange,
}: {
  item: IKIJPT | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const deleteMutation = useDeleteIKIJPT();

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
          <DialogTitle>Hapus IKI JPT</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus indikator kinerja individu JPT ini? Tindakan ini dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>
        {item && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 space-y-1">
            <p className="font-medium">{item.code} - {item.name}</p>
            <p className="text-red-600">Target: {item.target}</p>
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
export default function IKIJPTPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<IKIJPT | null>(null);
  const [deleteItem, setDeleteItem] = useState<IKIJPT | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRkJptId, setFilterRkJptId] = useState<string>("all");

  // Build API filters from selected dropdowns
  const apiFilters = useMemo(() => {
    const filters: Record<string, string | undefined> = {};
    if (filterRkJptId !== "all") filters.rkJptId = filterRkJptId;
    return filters;
  }, [filterRkJptId]);

  const { data: ikiJptRes, isLoading } = useIKIJPTList(apiFilters);
  const { data: rkJptRes } = useRKJPTList();

  const ikiJptList = ikiJptRes?.data ?? [];
  const rkJptList = rkJptRes?.data ?? [];
  const total = ikiJptRes?.total ?? 0;

  // Client-side search filter
  const filteredData = useMemo(() => {
    if (!searchQuery.trim()) return ikiJptList;
    const q = searchQuery.toLowerCase();
    return ikiJptList.filter(
      (iki) =>
        iki.name.toLowerCase().includes(q) ||
        iki.code.toLowerCase().includes(q)
    );
  }, [ikiJptList, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const all = ikiJptList;
    const totalTarget = all.reduce((sum, iki) => sum + Number(iki.target), 0);
    const avgTarget = all.length > 0 ? totalTarget / all.length : 0;
    return {
      total: all.length,
      totalTarget: totalTarget.toFixed(1),
      avgTarget: avgTarget.toFixed(1),
    };
  }, [ikiJptList]);

  return (
    <AppShell title="IKI JPT" description="Indikator Kinerja Individu JPT">
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard
            title="Total IKI JPT"
            value={stats.total}
            icon={FileText}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle="Periode aktif"
          />
          <StatCard
            title="Total Target"
            value={stats.totalTarget}
            icon={Target}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-600"
            subtitle="Akumulasi target"
          />
          <StatCard
            title="Rata-rata Target"
            value={stats.avgTarget}
            icon={Clock}
            iconBgColor="bg-warm-100"
            iconColor="text-navy-500"
            subtitle="Per indikator"
          />
        </div>

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari IKI JPT..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-64 border-warm-200 rounded-lg"
              />
            </div>
            <Select value={filterRkJptId} onValueChange={setFilterRkJptId}>
              <SelectTrigger className="w-[200px] border-warm-200 rounded-lg">
                <SelectValue placeholder="Semua RK JPT" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua RK JPT</SelectItem>
                {rkJptList.map((rkJpt) => (
                  <SelectItem key={rkJpt.id} value={rkJpt.id}>
                    {rkJpt.code} - {rkJpt.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Tambah IKI JPT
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
              title="Belum ada IKI JPT"
              description={
                searchQuery
                  ? "Tidak ditemukan data yang sesuai dengan pencarian."
                  : "Buat indikator kinerja individu JPT pertama untuk memulai."
              }
              action={
                !searchQuery ? (
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Tambah IKI JPT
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
                      Nama IKI JPT
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      RK JPT
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28">
                      Target
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-24 text-center">
                      Urutan
                    </TableHead>
                    <TableHead className="px-6 w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((iki) => (
                    <TableRow key={iki.id} className="hover:bg-warm-50/50">
                      <TableCell className="px-6 py-4">
                        <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-md bg-navy-800 text-white text-xs font-bold whitespace-nowrap">
                          {iki.code}
                        </span>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <div>
                          <p className="font-medium text-navy-900">{iki.name}</p>
                          {iki.description && (
                            <p className="text-xs text-navy-400 mt-0.5 line-clamp-1">
                              {iki.description}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <p className="text-sm text-navy-700">
                          {iki.rkJptId}
                        </p>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <Badge
                          variant="outline"
                          className="bg-emerald-50 text-emerald-700 border-emerald-200 rounded-full text-[11px]"
                        >
                          {iki.target}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center">
                        <span className="text-sm text-navy-500">{iki.sortOrder}</span>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <TooltipProvider delayDuration={300}>
                          <div className="flex items-center gap-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditItem(iki)}>
                                  <Pencil className="h-3.5 w-3.5 text-navy-400" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Edit</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setDeleteItem(iki)}>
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
                Menampilkan {filteredData.length} dari {total} IKI JPT
              </p>
            </div>
          )}
        </Card>

        {/* Dialogs */}
        <CreateIKIJPTDialog open={createOpen} onOpenChange={setCreateOpen} />
        <EditIKIJPTDialog
          item={editItem}
          open={!!editItem}
          onOpenChange={(v) => {
            if (!v) setEditItem(null);
          }}
        />
        <DeleteIKIJPTDialog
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
