"use client";

/**
 * Komponen: ProyekDeleteDialog
 * Tanggung jawab: Dialog konfirmasi hapus proyek.
 * Handler dan state tetap di page; komponen ini hanya presentasi.
 */

import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";

interface ProyekDeleteDialogProps {
  /** Apakah dialog terbuka. */
  open: boolean;
  /** Callback buka/tutup dialog. */
  onOpenChange: (open: boolean) => void;
  /** Callback saat tombol hapus dikonfirmasi. */
  onConfirm: () => void | Promise<void>;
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
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Hapus Proyek"
      description={`Apakah Anda yakin ingin menghapus proyek "${namaProyek ?? ""}"? Tindakan ini tidak dapat dibatalkan.`}
      confirmLabel="Hapus Proyek"
      busyLabel="Menghapus..."
      variant="destructive"
      showReason={false}
      busy={isPending}
      error={isError ? "Gagal menghapus proyek. Silakan coba lagi." : undefined}
      onConfirm={async () => {
        await onConfirm();
        // Page menutup dialog sendiri saat sukses; saat gagal dialog tetap terbuka.
        return false;
      }}
    />
  );
}
