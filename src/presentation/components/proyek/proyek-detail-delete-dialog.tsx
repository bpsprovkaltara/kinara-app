"use client";

/**
 * Komponen dialog konfirmasi hapus proyek pada halaman detail proyek.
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

interface ProyekDetailDeleteDialogProps {
  /** Status buka/tutup dialog */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nama proyek yang ditampilkan dalam konfirmasi */
  namaProyek: string;
  /** Handler konfirmasi hapus dari page */
  onConfirm: () => void;
  /** Status loading dari mutation delete */
  isPending: boolean;
  /** Status error dari mutation delete */
  isError: boolean;
}

/**
 * Dialog konfirmasi hapus proyek pada halaman detail.
 * Semua state dan handler tetap dikelola oleh page induk.
 */
export function ProyekDetailDeleteDialog({
  open,
  onOpenChange,
  namaProyek,
  onConfirm,
  isPending,
  isError,
}: ProyekDetailDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-red-600">Hapus Proyek</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus proyek{" "}
            <strong>{namaProyek}</strong>? Semua RK Anggota, IKI Anggota,
            dan Task Item terkait juga akan terhapus.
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
