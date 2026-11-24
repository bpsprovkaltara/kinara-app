"use client";

/**
 * Komponen dialog konfirmasi hapus kegiatan pada halaman detail proyek.
 * Hanya bertanggung jawab atas presentasi — semua state & logika dikelola page.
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

interface ProyekKegiatanDeleteDialogProps {
  /** Status buka/tutup dialog */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nama kegiatan yang ditampilkan dalam konfirmasi */
  namaKegiatan?: string;
  /** Handler konfirmasi hapus dari page */
  onConfirm: () => void;
  /** Status loading dari mutation delete */
  isPending: boolean;
}

/**
 * Dialog konfirmasi hapus kegiatan.
 * Semua state dan handler tetap dikelola oleh page induk.
 */
export function ProyekKegiatanDeleteDialog({
  open,
  onOpenChange,
  namaKegiatan,
  onConfirm,
  isPending,
}: ProyekKegiatanDeleteDialogProps) {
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
