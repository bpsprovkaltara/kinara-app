"use client";

/**
 * Komponen: TaskDeleteDialog
 * Tanggung jawab: Dialog konfirmasi penghapusan aktivitas.
 * Murni presentational — handler dan state tetap di TaskPage.
 */

import { Loader2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";

export interface TaskDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /** Callback konfirmasi hapus */
  onConfirm: () => void;

  /** Apakah mutation sedang berjalan */
  isPending: boolean;

  /** Nama aktivitas yang akan dihapus (untuk konfirmasi teks) */
  namaAktivitas?: string;
}

/**
 * Dialog konfirmasi penghapusan aktivitas.
 * Memanggil `onConfirm` saat pengguna menekan tombol Hapus.
 */
export function TaskDeleteDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending,
  namaAktivitas,
}: TaskDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Hapus Aktivitas</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus aktivitas &quot;
            {namaAktivitas}&quot;? Tindakan ini tidak dapat
            dibatalkan.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending && (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            )}
            Hapus
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
