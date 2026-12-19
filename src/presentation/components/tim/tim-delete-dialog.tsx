"use client";

/**
 * Komponen: TimDeleteDialog
 * Tanggung jawab: Dialog konfirmasi hapus tim.
 * Handler dan state tetap di page; komponen ini hanya presentasi.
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

interface TimDeleteDialogProps {
  /** Apakah dialog terbuka. */
  open: boolean;
  /** Callback buka/tutup dialog. */
  onOpenChange: (open: boolean) => void;
  /** Callback saat tombol hapus dikonfirmasi. */
  onConfirm: () => void;
  /** True saat mutasi delete sedang berjalan. */
  isPending: boolean;
  /** True jika mutasi delete gagal (tampil pesan error). */
  isError: boolean;
  /** Nama tim yang akan dihapus (untuk konfirmasi). */
  namaTim: string | undefined;
}

/** Dialog konfirmasi sebelum menghapus tim. */
export function TimDeleteDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending,
  isError,
  namaTim,
}: TimDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-destructive">Hapus Tim</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus tim{" "}
            <strong>{namaTim}</strong>? Semua anggota akan dikeluarkan dari tim
            ini.
          </DialogDescription>
        </DialogHeader>
        {isError && (
          <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
            Gagal menghapus tim. Silakan coba lagi.
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Menghapus...
              </>
            ) : (
              "Hapus Tim"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
