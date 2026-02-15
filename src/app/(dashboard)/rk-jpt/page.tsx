"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  FileText,
  Loader2,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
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
  useRKJPTList,
  useCreateRKJPT,
  useUpdateRKJPT,
  useDeleteRKJPT,
  type RKJPT,
} from "@/presentation/hooks/use-rk-jpt";
import { usePegawaiList } from "@/presentation/hooks/use-pegawai";
import { useUnitKerjaList } from "@/presentation/hooks/use-unit-kerja";

// --- Create Dialog ---
function CreateRKJPTDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: session } = useSession();
  const orgId = session?.user?.organizations?.[0]?.id;

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [pegawaiId, setPegawaiId] = useState("");
  const [unitKerjaId, setUnitKerjaId] = useState("");
  const [sortOrder, setSortOrder] = useState("0");

  const { data: pegawaiRes } = usePegawaiList(
    orgId ? { organizationId: orgId } : {}
  );
  const { data: unitKerjaRes } = useUnitKerjaList(orgId);
  const createMutation = useCreateRKJPT();

  const pegawaiList = pegawaiRes?.data ?? [];
  const unitKerjaList = unitKerjaRes?.data ?? [];

  const resetForm = () => {
    setCode("");
    setName("");
    setDescription("");
    setPegawaiId("");
    setUnitKerjaId("");
    setSortOrder("0");
  };

  const handleSubmit = () => {
    if (!code.trim() || !name.trim() || !pegawaiId || !orgId) return;
    createMutation.mutate(
      {
        code,
        name,
        description: description || undefined,
        pegawaiId,
        organizationId: orgId,
        unitKerjaId: unitKerjaId || undefined,
        sortOrder: parseInt(sortOrder, 10) || 0,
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
          <DialogTitle>Tambah RK JPT Baru</DialogTitle>
          <DialogDescription>
            Buat rencana kinerja JPT baru untuk pegawai yang dipilih.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="text-navy-700 mb-1.5">Pegawai</Label>
            <Select value={pegawaiId} onValueChange={setPegawaiId}>
              <SelectTrigger className="rounded-xl border-warm-200">
                <SelectValue placeholder="Pilih pegawai..." />
              </SelectTrigger>
              <SelectContent>
                {pegawaiList.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nip} - {p.namaLengkap}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Unit Kerja</Label>
            <Select value={unitKerjaId} onValueChange={setUnitKerjaId}>
              <SelectTrigger className="rounded-xl border-warm-200">
                <SelectValue placeholder="Pilih unit kerja..." />
              </SelectTrigger>
              <SelectContent>
                {unitKerjaList.map((uk) => (
                  <SelectItem key={uk.id} value={uk.id}>
                    {uk.code} - {uk.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Kode</Label>
            <Input
              placeholder="Contoh: RK-JPT-01"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="rounded-xl border-warm-200"
            />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Nama</Label>
            <Input
              placeholder="Nama rencana kinerja JPT"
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
            <Label className="text-navy-700 mb-1.5">Urutan</Label>
            <Input
              type="number"
              placeholder="0"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="rounded-xl border-warm-200"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              !code.trim() ||
              !name.trim() ||
              !pegawaiId ||
              createMutation.isPending
            }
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
function EditRKJPTDialog({
  item,
  open,
  onOpenChange,
}: {
  item: RKJPT | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState("0");

  const updateMutation = useUpdateRKJPT();

  // Sync form when item changes
  useEffect(() => {
    if (item && open) {
      setName(item.name);
      setDescription(item.description ?? "");
      setSortOrder(String(item.sortOrder ?? 0));
    }
  }, [item, open]);

  const handleOpenChange = (v: boolean) => {
    onOpenChange(v);
  };

  const handleSubmit = () => {
    if (!item || !name.trim()) return;
    updateMutation.mutate(
      {
        id: item.id,
        name,
        description: description || undefined,
        sortOrder: parseInt(sortOrder, 10) || 0,
      },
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
          <DialogTitle>Edit RK JPT</DialogTitle>
          <DialogDescription>
            Perbarui data rencana kinerja JPT.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {item && (
            <div className="rounded-lg bg-warm-50 px-4 py-3 text-sm text-navy-600 space-y-1">
              <p>
                <span className="font-medium">Kode:</span> {item.code}
              </p>
              <p>
                <span className="font-medium">Pegawai ID:</span>{" "}
                {item.pegawaiId}
              </p>
              <p>
                <span className="font-medium">Unit Kerja ID:</span>{" "}
                {item.unitKerjaId}
              </p>
            </div>
          )}
          <div>
            <Label className="text-navy-700 mb-1.5">Nama</Label>
            <Input
              placeholder="Nama rencana kinerja JPT"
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
            <Label className="text-navy-700 mb-1.5">Urutan</Label>
            <Input
              type="number"
              placeholder="0"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="rounded-xl border-warm-200"
            />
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
function DeleteRKJPTDialog({
  item,
  open,
  onOpenChange,
}: {
  item: RKJPT | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const deleteMutation = useDeleteRKJPT();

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
          <DialogTitle>Hapus RK JPT</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus rencana kinerja JPT ini? Tindakan
            ini dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>
        {item && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 space-y-1">
            <p className="font-medium">
              {item.code} - {item.name}
            </p>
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
export default function RKJPTPage() {
  const { data: session } = useSession();
  const orgId = session?.user?.organizations?.[0]?.id;

  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<RKJPT | null>(null);
  const [deleteItem, setDeleteItem] = useState<RKJPT | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterPegawaiId, setFilterPegawaiId] = useState<string>("all");
  const [filterUnitKerjaId, setFilterUnitKerjaId] = useState<string>("all");

  // Build API filters from selected dropdowns
  const apiFilters = useMemo(() => {
    const filters: Record<string, string | undefined> = {};
    if (orgId) filters.organizationId = orgId;
    if (filterPegawaiId !== "all") filters.pegawaiId = filterPegawaiId;
    if (filterUnitKerjaId !== "all") filters.unitKerjaId = filterUnitKerjaId;
    return filters;
  }, [orgId, filterPegawaiId, filterUnitKerjaId]);

  const { data: rkRes, isLoading } = useRKJPTList(apiFilters);
  const { data: pegawaiRes } = usePegawaiList(
    orgId ? { organizationId: orgId } : {}
  );
  const { data: unitKerjaRes } = useUnitKerjaList(orgId);

  const rkJptList = rkRes?.data ?? [];
  const pegawaiList = pegawaiRes?.data ?? [];
  const unitKerjaList = unitKerjaRes?.data ?? [];
  const total = rkRes?.total ?? 0;

  // Client-side search filter
  const filteredData = useMemo(() => {
    if (!searchQuery.trim()) return rkJptList;
    const q = searchQuery.toLowerCase();
    return rkJptList.filter(
      (rk) =>
        rk.name.toLowerCase().includes(q) ||
        rk.code.toLowerCase().includes(q)
    );
  }, [rkJptList, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    return {
      total: rkJptList.length,
    };
  }, [rkJptList]);

  return (
    <AppShell title="RK JPT" description="Rencana Kinerja JPT">
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total RK JPT"
            value={stats.total}
            icon={FileText}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle="Periode aktif"
          />
        </div>

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari RK JPT..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-64 border-warm-200 rounded-lg"
              />
            </div>
            <Select value={filterPegawaiId} onValueChange={setFilterPegawaiId}>
              <SelectTrigger className="w-[220px] border-warm-200 rounded-lg">
                <SelectValue placeholder="Semua Pegawai" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Pegawai</SelectItem>
                {pegawaiList.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nip} - {p.namaLengkap}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={filterUnitKerjaId}
              onValueChange={setFilterUnitKerjaId}
            >
              <SelectTrigger className="w-[200px] border-warm-200 rounded-lg">
                <SelectValue placeholder="Semua Unit Kerja" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Unit Kerja</SelectItem>
                {unitKerjaList.map((uk) => (
                  <SelectItem key={uk.id} value={uk.id}>
                    {uk.code} - {uk.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Tambah RK JPT
          </Button>
        </div>

        {/* Table */}
        <Card className="border-warm-200 overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
              <span className="ml-2 text-sm text-navy-500">
                Memuat data...
              </span>
            </div>
          ) : filteredData.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada RK JPT"
              description={
                searchQuery
                  ? "Tidak ditemukan data yang sesuai dengan pencarian."
                  : "Buat rencana kinerja JPT pertama untuk memulai."
              }
              action={
                !searchQuery ? (
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Tambah RK JPT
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
                      Nama RK JPT
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Pegawai
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                      Unit Kerja
                    </TableHead>
                    <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-20 text-center">
                      Urutan
                    </TableHead>
                    <TableHead className="px-6 w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((rk) => {
                    const pegawai = pegawaiList.find(
                      (p) => p.id === rk.pegawaiId
                    );
                    const unitKerja = unitKerjaList.find(
                      (uk) => uk.id === rk.unitKerjaId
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
                            <p className="font-medium text-navy-900">
                              {rk.name}
                            </p>
                            {rk.description && (
                              <p className="text-xs text-navy-400 mt-0.5 line-clamp-1">
                                {rk.description}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <p className="text-sm text-navy-700">
                            {pegawai ? pegawai.namaLengkap : rk.pegawaiId}
                          </p>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <p className="text-sm text-navy-700">
                            {unitKerja
                              ? `${unitKerja.code} - ${unitKerja.name}`
                              : rk.unitKerjaId}
                          </p>
                        </TableCell>
                        <TableCell className="px-6 py-4 text-center">
                          <span className="text-sm text-navy-600">
                            {rk.sortOrder}
                          </span>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <TooltipProvider delayDuration={300}>
                            <div className="flex items-center gap-1">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => setEditItem(rk)}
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
                                    onClick={() => setDeleteItem(rk)}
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
          {filteredData.length > 0 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-warm-100">
              <p className="text-xs text-navy-400">
                Menampilkan {filteredData.length} dari {total} RK JPT
              </p>
            </div>
          )}
        </Card>

        {/* Dialogs */}
        <CreateRKJPTDialog open={createOpen} onOpenChange={setCreateOpen} />
        <EditRKJPTDialog
          item={editItem}
          open={!!editItem}
          onOpenChange={(v) => {
            if (!v) setEditItem(null);
          }}
        />
        <DeleteRKJPTDialog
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
