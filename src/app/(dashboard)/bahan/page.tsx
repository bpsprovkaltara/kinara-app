"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Loader2, Paperclip, Plus, Link2, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "@/presentation/components/shared/page-header";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import {
  useBahanList,
  useCreateBahan,
  useUpdateBahan,
  useDeleteBahan,
  type BahanData,
} from "@/presentation/hooks/use-bahan";

const JENIS_OPTIONS = [
  { value: "LINK", label: "Tautan" },
  { value: "DOKUMEN", label: "Dokumen" },
  { value: "FOTO", label: "Foto" },
  { value: "VIDEO", label: "Video" },
  { value: "LAINNYA", label: "Lainnya" },
];

const emptyForm = {
  jenis: "LINK",
  judul: "",
  deskripsi: "",
  url: "",
};

export default function BahanPage() {
  const { data: session } = useSession();
  const unitKerjaId = session?.user?.pegawai?.unitKerja?.id;
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selected, setSelected] = useState<BahanData | null>(null);
  const [form, setForm] = useState(emptyForm);

  const { data, isLoading } = useBahanList({
    unitKerjaId,
    search: search || undefined,
    limit: 50,
  });
  const createMutation = useCreateBahan();
  const updateMutation = useUpdateBahan();
  const deleteMutation = useDeleteBahan();
  const items = data?.data ?? [];

  function openEdit(b: BahanData) {
    setSelected(b);
    setForm({
      jenis: b.jenis,
      judul: b.judul,
      deskripsi: b.deskripsi ?? "",
      url: b.url ?? "",
    });
    setEditOpen(true);
  }

  function openDelete(b: BahanData) {
    setSelected(b);
    setDeleteOpen(true);
  }

  async function handleCreate() {
    if (!unitKerjaId || !form.judul) return;
    await createMutation.mutateAsync({
      unitKerjaId,
      jenis: form.jenis,
      judul: form.judul,
      deskripsi: form.deskripsi || undefined,
      url: form.url || undefined,
    });
    setCreateOpen(false);
    setForm(emptyForm);
  }

  async function handleUpdate() {
    if (!selected || !form.judul) return;
    await updateMutation.mutateAsync({
      id: selected.id,
      jenis: form.jenis,
      judul: form.judul,
      deskripsi: form.deskripsi || null,
      url: form.url || null,
    });
    setEditOpen(false);
    setSelected(null);
    setForm(emptyForm);
  }

  async function handleDelete() {
    if (!selected) return;
    await deleteMutation.mutateAsync(selected.id);
    setDeleteOpen(false);
    setSelected(null);
  }

  function BahanFormFields() {
    return (
      <div className="space-y-3 py-2">
        <div>
          <Label>Jenis</Label>
          <Select
            value={form.jenis}
            onValueChange={(v) => setForm((f) => ({ ...f, jenis: v }))}
          >
            <SelectTrigger className="rounded-xl border-warm-200 mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {JENIS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Judul *</Label>
          <Input
            className="rounded-xl border-warm-200 mt-1"
            value={form.judul}
            onChange={(e) => setForm((f) => ({ ...f, judul: e.target.value }))}
          />
        </div>
        <div>
          <Label>URL (opsional)</Label>
          <Input
            className="rounded-xl border-warm-200 mt-1"
            value={form.url}
            onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
            placeholder="https://..."
          />
        </div>
        <div>
          <Label>Deskripsi</Label>
          <textarea
            rows={2}
            className="w-full px-4 py-2.5 mt-1 rounded-xl border border-warm-200 text-sm outline-none resize-none"
            value={form.deskripsi}
            onChange={(e) => setForm((f) => ({ ...f, deskripsi: e.target.value }))}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library Bahan"
        description="Materi referensi unit kerja — dapat dilampirkan ke proyek atau kegiatan."
      />

      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <Input
          className="max-w-sm rounded-xl border-warm-200"
          placeholder="Cari judul..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button size="sm" onClick={() => setCreateOpen(true)} disabled={!unitKerjaId}>
          <Plus className="h-4 w-4 mr-2" />
          Tambah Bahan
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-navy-400" />
        </div>
      ) : items.length === 0 ? (
        <Card className="border-warm-200">
          <EmptyState
            icon={Paperclip}
            title="Library kosong"
            description="Tambahkan tautan, dokumen, atau materi untuk dipakai lintas proyek."
            action={
              <Button size="sm" onClick={() => setCreateOpen(true)} disabled={!unitKerjaId}>
                <Plus className="h-4 w-4 mr-2" />
                Tambah Bahan
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="border-warm-200 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-warm-50">
                <TableHead className="px-6">Judul</TableHead>
                <TableHead className="px-6">Jenis</TableHead>
                <TableHead className="px-6">URL</TableHead>
                <TableHead className="px-6 w-[100px] text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="px-6 font-medium">{b.judul}</TableCell>
                  <TableCell className="px-6 text-sm text-navy-600">
                    {JENIS_OPTIONS.find((o) => o.value === b.jenis)?.label || b.jenis}
                  </TableCell>
                  <TableCell className="px-6">
                    {b.url ? (
                      <a
                        href={b.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-amber-700 hover:underline"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Buka
                      </a>
                    ) : (
                      <span className="text-xs text-navy-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="px-6 text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => openEdit(b)}
                        aria-label="Edit bahan"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                        onClick={() => openDelete(b)}
                        aria-label="Hapus bahan"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Tambah Bahan</DialogTitle>
          </DialogHeader>
          <BahanFormFields />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!form.judul || createMutation.isPending}
            >
              {createMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Edit Bahan</DialogTitle>
            <DialogDescription>Ubah detail materi di library unit kerja.</DialogDescription>
          </DialogHeader>
          <BahanFormFields />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleUpdate}
              disabled={!form.judul || updateMutation.isPending}
            >
              {updateMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Hapus Bahan</DialogTitle>
            <DialogDescription>
              Hapus &ldquo;{selected?.judul}&rdquo; dari library? Lampiran di proyek/kegiatan juga akan terlepas.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
