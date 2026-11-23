"use client";

/**
 * Dialog konfirmasi penghapusan pegawai (soft delete / nonaktifkan akun).
 */

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import { Button } from "@/presentation/components/registry-ui/button";
import { Loader2 } from "lucide-react";

interface PegawaiDeleteDialogProps {
  /** Apakah dialog terbuka. */
  open: boolean;
  /** Callback untuk mengubah state open dari parent. */
  onOpenChange: (open: boolean) => void;
  /** Callback saat tombol konfirmasi hapus diklik. */
  onConfirm: () => void;
  /** True saat mutasi delete sedang berjalan. */
  isPending: boolean;
  /** True jika mutasi delete mengalami error. */
  isError: boolean;
  /** Nama pegawai yang ditampilkan pada teks konfirmasi. */
  namaLengkap: string;
}

/**
 * Dialog konfirmasi sebelum menghapus pegawai.
 * Menampilkan pesan peringatan, error jika ada, dan tombol Batal/Hapus.
 */
export function PegawaiDeleteDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending,
  isError,
  namaLengkap,
}: PegawaiDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-red-600">Hapus Pegawai</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus pegawai{" "}
            <strong>{namaLengkap}</strong>? Akun pengguna akan
            dinonaktifkan.
          </DialogDescription>
        </DialogHeader>
        {isError && (
          <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
            Gagal menghapus pegawai. Silakan coba lagi.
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
              "Hapus Pegawai"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
