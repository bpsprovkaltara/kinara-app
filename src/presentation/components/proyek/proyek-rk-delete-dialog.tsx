"use client";

/**
 * Komponen dialog konfirmasi hapus RK Anggota pada halaman detail proyek.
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

interface ProyekRkDeleteDialogProps {
  /** Status buka/tutup dialog */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nama RK Anggota yang ditampilkan dalam konfirmasi */
  namaRK?: string;
  /** Handler konfirmasi hapus dari page */
  onConfirm: () => void;
  /** Status loading dari mutation delete */
  isPending: boolean;
}

/**
 * Dialog konfirmasi hapus RK Anggota.
 * Semua state dan handler tetap dikelola oleh page induk.
 */
export function ProyekRkDeleteDialog({
  open,
  onOpenChange,
  namaRK,
  onConfirm,
  isPending,
}: ProyekRkDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-red-600">
            Hapus RK Anggota
          </DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus RK Anggota{" "}
            <strong>{namaRK}</strong>? Semua IKI Anggota dan Task
            Item terkait juga akan terhapus.
          </DialogDescription>
        </DialogHeader>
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
              "Hapus"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
