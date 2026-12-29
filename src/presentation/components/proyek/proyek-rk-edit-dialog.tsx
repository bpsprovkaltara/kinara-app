"use client";

/**
 * Komponen dialog edit RK Anggota pada halaman detail proyek.
 * Tidak memiliki field Pegawai (berbeda dari dialog create) — komponen dipisah.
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
import type { RKFormState } from "./proyek-rk-create-dialog";

interface ProyekRkEditDialogProps {
  /** Status buka/tutup dialog */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Kode RK Anggota yang sedang diedit, untuk ditampilkan di deskripsi */
  selectedRKCode?: string;
  /** State form yang dikelola page */
  rkForm: RKFormState;
  /** Setter state form dari page */
  setRKForm: (form: RKFormState) => void;
  /** Handler submit edit dari page */
  onSubmit: () => void;
  /** Status loading dari mutation update */
  isPending: boolean;
}

/**
 * Dialog form edit RK Anggota.
 * Tidak memiliki field Pegawai (tersedia di create dialog) — komponen ini dipisah dari create.
 */
export function ProyekRkEditDialog({
  open,
  onOpenChange,
  selectedRKCode,
  rkForm,
  setRKForm,
  onSubmit,
  isPending,
}: ProyekRkEditDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit RK Anggota</DialogTitle>
          <DialogDescription>
            Ubah informasi RK Anggota {selectedRKCode}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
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
              "Simpan Perubahan"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
