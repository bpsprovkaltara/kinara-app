"use client";

/**
 * Komponen: TaskDeleteDialog
 * Tanggung jawab: Dialog konfirmasi penghapusan aktivitas.
 * Murni presentational — handler dan state tetap di TaskPage.
 */

import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";

export interface TaskDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /** Callback konfirmasi hapus */
  onConfirm: () => void | Promise<void>;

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
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      variant="destructive"
      title="Hapus Aktivitas"
      description={`Apakah Anda yakin ingin menghapus aktivitas "${namaAktivitas ?? ""}"? Tindakan ini tidak dapat dibatalkan.`}
      confirmLabel="Hapus"
      busyLabel="Menghapus…"
      showReason={false}
      busy={isPending}
      onConfirm={async () => {
        await onConfirm();
        // TaskPage menutup dialog sendiri hanya bila hapus berhasil; galat membiarkannya terbuka.
        return false;
      }}
    />
  );
}
