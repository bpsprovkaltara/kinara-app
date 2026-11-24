"use client";

/**
 * Komponen: ProyekDeleteDialog
 * Tanggung jawab: Dialog konfirmasi hapus proyek.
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

interface ProyekDeleteDialogProps {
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
  /** Nama proyek yang akan dihapus (untuk konfirmasi). */
  namaProyek: string | undefined;
}

/** Dialog konfirmasi sebelum menghapus proyek. */
export function ProyekDeleteDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending,
  isError,
  namaProyek,
}: ProyekDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-red-600">Hapus Proyek</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus proyek{" "}
            <strong>{namaProyek}</strong>? Tindakan ini tidak
            dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>
        {isError && (
          <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
            Gagal menghapus proyek. Silakan coba lagi.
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
                <Loader2 className="h-4 w-4 animate-spin" />
                Menghapus...
              </>
            ) : (
              "Hapus Proyek"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
