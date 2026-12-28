"use client";

/**
 * Komponen dialog edit kegiatan pada halaman detail proyek.
 * Tidak memiliki DialogDescription dan label "Nama Kegiatan" tidak ber-asterisk —
 * berbeda dari create dialog, sehingga dipisah.
 * Menerima state kegiatanForm dan handler dari page — tidak menyimpan state sendiri.
 */

import React from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/presentation/components/registry-ui/dialog";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { DateField } from "@/presentation/components/shared/date-field";
import type { KegiatanFormState } from "./proyek-kegiatan-create-dialog";

interface ProyekKegiatanEditDialogProps {
  /** Status buka/tutup dialog */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** State form yang dikelola page */
  kegiatanForm: KegiatanFormState;
  /** Setter state form dari page — kompatibel dengan React.Dispatch<SetStateAction<KegiatanFormState>> */
  setKegiatanForm: React.Dispatch<React.SetStateAction<KegiatanFormState>>;
  /** Handler submit edit dari page */
  onSubmit: () => void;
  /** Status loading dari mutation update */
  isPending: boolean;
}

/**
 * Dialog form edit kegiatan.
 * Semua state form dan handler tetap dikelola oleh page induk.
 */
export function ProyekKegiatanEditDialog({
  open,
  onOpenChange,
  kegiatanForm,
  setKegiatanForm,
  onSubmit,
  isPending,
}: ProyekKegiatanEditDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit Kegiatan</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div>
            <Label>Nama Kegiatan</Label>
            <Input className="rounded-xl border-border mt-1" value={kegiatanForm.name} onChange={(e) => setKegiatanForm((f) => ({ ...f, name: e.target.value }))} />
          </div>
          <div>
            <Label>Deskripsi</Label>
            <textarea rows={2} className="w-full px-4 py-2.5 mt-1 rounded-xl border border-border text-sm text-foreground placeholder:text-content-tertiary outline-none resize-none focus:border-ring focus:ring-1 focus:ring-ring transition-[color,border-color,box-shadow] duration-fast ease-out" value={kegiatanForm.description} onChange={(e) => setKegiatanForm((f) => ({ ...f, description: e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Lokasi</Label>
              <Input className="rounded-xl border-border mt-1" value={kegiatanForm.lokasi} onChange={(e) => setKegiatanForm((f) => ({ ...f, lokasi: e.target.value }))} />
            </div>
            <div>
              <Label>Output</Label>
              <Input className="rounded-xl border-border mt-1" value={kegiatanForm.output} onChange={(e) => setKegiatanForm((f) => ({ ...f, output: e.target.value }))} />
            </div>
          </div>
          <div>
            <Label>Metode</Label>
            <Input className="rounded-xl border-border mt-1" value={kegiatanForm.metode} onChange={(e) => setKegiatanForm((f) => ({ ...f, metode: e.target.value }))} />
          </div>
          <div>
            <Label>Catatan</Label>
            <textarea rows={2} className="w-full px-4 py-2.5 mt-1 rounded-xl border border-border text-sm outline-none resize-none" value={kegiatanForm.catatan} onChange={(e) => setKegiatanForm((f) => ({ ...f, catatan: e.target.value }))} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DateField
              id="edit-proyek-kegiatan-mulai"
              label="Mulai"
              value={kegiatanForm.startDate}
              onChange={(v) => setKegiatanForm((f) => ({ ...f, startDate: v }))}
              className="space-y-1"
              triggerClassName="rounded-xl"
            />
            <DateField
              id="edit-proyek-kegiatan-selesai"
              label="Selesai"
              value={kegiatanForm.endDate}
              onChange={(v) => setKegiatanForm((f) => ({ ...f, endDate: v }))}
              className="space-y-1"
              triggerClassName="rounded-xl"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button onClick={onSubmit} disabled={!kegiatanForm.name || isPending}>
            {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
