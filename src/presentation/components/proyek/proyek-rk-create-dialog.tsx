"use client";

/**
 * Komponen dialog tambah RK Anggota pada halaman detail proyek.
 * Menerima state rkForm dan handler dari page — tidak menyimpan state sendiri.
 */

import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";

/** Nilai state rkForm yang dipegang page */
export interface RKFormState {
  pegawaiId: string;
  code: string;
  name: string;
  description: string;
  status: "DRAFT" | "DIAJUKAN" | "DISETUJUI" | "REVISI" | "FINAL";
}

interface ProyekRkCreateDialogProps {
  /** Status buka/tutup dialog */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** State form yang dikelola page */
  rkForm: RKFormState;
  /** Setter state form dari page */
  setRKForm: (form: RKFormState) => void;
  /** Daftar pegawai tim untuk pilihan pegawai */
  teamPegawaiList: Array<{ id: string; namaLengkap: string; jabatan: string }>;
  /** Handler submit create dari page */
  onSubmit: () => void;
  /** Status loading dari mutation create */
  isPending: boolean;
}

/**
 * Dialog form tambah RK Anggota baru.
 * Memiliki field Pegawai (tidak ada di dialog edit) — komponen ini dipisah dari edit.
 */
export function ProyekRkCreateDialog({
  open,
  onOpenChange,
  rkForm,
  setRKForm,
  teamPegawaiList,
  onSubmit,
  isPending,
}: ProyekRkCreateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Tambah RK Anggota</DialogTitle>
          <DialogDescription>
            Buat Rencana Kinerja Anggota baru untuk proyek ini.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="text-foreground mb-1.5">Pegawai</Label>
            <Select
              value={rkForm.pegawaiId}
              onValueChange={(v) => setRKForm({ ...rkForm, pegawaiId: v })}
            >
              <SelectTrigger className="rounded-xl border-border">
                <SelectValue placeholder="Pilih Pegawai" />
              </SelectTrigger>
              <SelectContent>
                {teamPegawaiList.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.namaLengkap} - {p.jabatan}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-foreground mb-1.5">Kode</Label>
            <Input
              placeholder="RKA-001"
              className="rounded-xl border-border"
              value={rkForm.code}
              onChange={(e) =>
                setRKForm({ ...rkForm, code: e.target.value })
              }
            />
          </div>
          <div>
            <Label className="text-foreground mb-1.5">Nama</Label>
            <Input
              placeholder="Nama RK Anggota"
              className="rounded-xl border-border"
              value={rkForm.name}
              onChange={(e) =>
                setRKForm({ ...rkForm, name: e.target.value })
              }
            />
          </div>
          <div>
            <Label className="text-foreground mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi (opsional)"
              className="w-full px-4 py-2.5 rounded-xl border border-border text-sm text-foreground placeholder:text-content-tertiary hover:border-border-strong focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-[color,border-color,box-shadow] duration-fast ease-out resize-none"
              value={rkForm.description}
              onChange={(e) =>
                setRKForm({ ...rkForm, description: e.target.value })
              }
            />
          </div>
          <div>
            <Label className="text-foreground mb-1.5">Status</Label>
            <Select
              value={rkForm.status}
              onValueChange={(v: any) =>
                setRKForm({ ...rkForm, status: v })
              }
            >
              <SelectTrigger className="rounded-xl border-border">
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
            onClick={onSubmit}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan...
              </>
            ) : (
              "Simpan"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
