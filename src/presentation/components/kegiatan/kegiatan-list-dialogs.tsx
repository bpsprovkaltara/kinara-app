"use client";

/**
 * Modul: Dialog CRUD /kegiatan
 * Tanggung jawab: Dialog create/edit/delete kegiatan milik halaman /kegiatan
 * (dipisah dari kegiatan-client.tsx agar tiap file ≤ max-lines; state form
 * tetap dikelola induk, migrasi 016 Task 7).
 */

import { Loader2, Paperclip } from "lucide-react";
import { MultiSelectCombobox } from "@/presentation/components/shared/multi-select-combobox";
import { Button } from "@/presentation/components/ui/button";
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
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/presentation/components/ui/tabs";
import { KegiatanBahanPanel } from "@/presentation/components/kegiatan/kegiatan-bahan-panel";
import type { Proyek } from "@/presentation/hooks/use-proyek";

export interface KegiatanFormState {
  proyekId: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
}

const textField =
  "w-full px-4 py-2.5 mt-1 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 outline-none resize-none focus:border-ring focus:ring-1 focus:ring-ring transition-all";

function RKAnggotaSelect({
  rkAnggotaList,
  selectedRKAnggotaIds,
  onChange,
  isLoading,
}: {
  rkAnggotaList: any[];
  selectedRKAnggotaIds: string[];
  onChange: (ids: string[]) => void;
  isLoading?: boolean;
}) {
  if (isLoading) {
    return <div className="text-xs text-navy-400 mt-1">Memuat RK Anggota...</div>;
  }
  return (
    <MultiSelectCombobox
      className="mt-1"
      options={rkAnggotaList.map((r: any) => ({
        value: r.id,
        label: `${r.code} — ${r.name}`,
      }))}
      value={selectedRKAnggotaIds}
      onChange={onChange}
      placeholder="Pilih RK Anggota (opsional)"
      searchPlaceholder="Cari RK Anggota..."
      emptyText="Tidak ada RK Anggota ditemukan"
    />
  );
}

export interface KegiatanCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: KegiatanFormState;
  setForm: React.Dispatch<React.SetStateAction<KegiatanFormState>>;
  proyekList: Proyek[];
  rkAnggotaList: any[];
  selectedRKAnggotaIds: string[];
  onSelectProyek: () => void;
  onSelectedRKAnggotaChange: (ids: string[]) => void;
  onSubmit: () => void;
  isPending: boolean;
}

export function KegiatanCreateDialog({
  open,
  onOpenChange,
  form,
  setForm,
  proyekList,
  rkAnggotaList,
  selectedRKAnggotaIds,
  onSelectProyek,
  onSelectedRKAnggotaChange,
  onSubmit,
  isPending,
}: KegiatanCreateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Tambah Kegiatan</DialogTitle>
          <DialogDescription>Buat kegiatan baru untuk salah satu proyek.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div>
            <Label>Proyek <span className="text-red-500">*</span></Label>
            <Select value={form.proyekId} onValueChange={(v) => {
              setForm((f) => ({ ...f, proyekId: v }));
              onSelectProyek();
            }}>
              <SelectTrigger className="rounded-xl border-warm-200 mt-1">
                <SelectValue placeholder="Pilih proyek" />
              </SelectTrigger>
              <SelectContent>
                {proyekList.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {form.proyekId && (
            <div>
              <Label>RK Anggota</Label>
              <RKAnggotaSelect
                rkAnggotaList={rkAnggotaList}
                selectedRKAnggotaIds={selectedRKAnggotaIds}
                onChange={onSelectedRKAnggotaChange}
              />
            </div>
          )}
          <div>
            <Label>Nama Kegiatan <span className="text-red-500">*</span></Label>
            <Input
              className="rounded-xl border-warm-200 mt-1"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Nama kegiatan"
            />
          </div>
          <div>
            <Label>Deskripsi</Label>
            <textarea
              rows={2}
              className={textField}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Deskripsi singkat"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Mulai</Label>
              <Input
                type="date"
                className="rounded-xl border-warm-200 mt-1"
                value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
              />
            </div>
            <div>
              <Label>Selesai</Label>
              <Input
                type="date"
                className="rounded-xl border-warm-200 mt-1"
                value={form.endDate}
                onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button
            onClick={onSubmit}
            disabled={!form.proyekId || !form.name || isPending}
          >
            {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Tambah
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface KegiatanEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editTab: "data" | "bahan";
  onEditTabChange: (tab: "data" | "bahan") => void;
  selectedId?: string;
  form: KegiatanFormState;
  setForm: React.Dispatch<React.SetStateAction<KegiatanFormState>>;
  rkAnggotaList: any[];
  selectedRKAnggotaIds: string[];
  onSelectedRKAnggotaChange: (ids: string[]) => void;
  isLoadingRKAnggota: boolean;
  onSubmit: () => void;
  isPending: boolean;
}

export function KegiatanEditDialog({
  open,
  onOpenChange,
  editTab,
  onEditTabChange,
  selectedId,
  form,
  setForm,
  rkAnggotaList,
  selectedRKAnggotaIds,
  onSelectedRKAnggotaChange,
  isLoadingRKAnggota,
  onSubmit,
  isPending,
}: KegiatanEditDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit Kegiatan</DialogTitle>
        </DialogHeader>
        <Tabs value={editTab} onValueChange={(v) => onEditTabChange(v as "data" | "bahan")}>
          <TabsList className="mb-3">
            <TabsTrigger value="data">Data</TabsTrigger>
            <TabsTrigger value="bahan">
              <Paperclip className="h-3.5 w-3.5 mr-1" />
              Bahan
            </TabsTrigger>
          </TabsList>
          <TabsContent value="data" className="space-y-3 py-0">
            <div>
              <Label>Nama Kegiatan <span className="text-red-500">*</span></Label>
              <Input
                className="rounded-xl border-warm-200 mt-1"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            {form.proyekId && (
              <div>
                <Label>RK Anggota</Label>
                <RKAnggotaSelect
                  rkAnggotaList={rkAnggotaList}
                  selectedRKAnggotaIds={selectedRKAnggotaIds}
                  onChange={onSelectedRKAnggotaChange}
                  isLoading={isLoadingRKAnggota}
                />
              </div>
            )}
            <div>
              <Label>Deskripsi</Label>
              <textarea
                rows={2}
                className={textField}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Mulai</Label>
                <Input
                  type="date"
                  className="rounded-xl border-warm-200 mt-1"
                  value={form.startDate}
                  onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                />
              </div>
              <div>
                <Label>Selesai</Label>
                <Input
                  type="date"
                  className="rounded-xl border-warm-200 mt-1"
                  value={form.endDate}
                  onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                />
              </div>
            </div>
          </TabsContent>
          <TabsContent value="bahan">
            {selectedId ? <KegiatanBahanPanel kegiatanId={selectedId} /> : null}
          </TabsContent>
        </Tabs>
        {editTab === "data" ? (
          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Batal</Button>
            <Button onClick={onSubmit} disabled={!form.name || isPending}>
              {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        ) : (
          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Tutup</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

export interface KegiatanDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  namaKegiatan?: string;
  onConfirm: () => void;
  isPending: boolean;
}

export function KegiatanDeleteDialog({
  open,
  onOpenChange,
  namaKegiatan,
  onConfirm,
  isPending,
}: KegiatanDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle>Hapus Kegiatan</DialogTitle>
          <DialogDescription>
            Hapus &ldquo;{namaKegiatan}&rdquo;? Semua aktivitas di dalam kegiatan ini akan ikut dihapus.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button variant="destructive" onClick={onConfirm} disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Hapus
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
