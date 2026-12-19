"use client";

/**
 * Komponen dialog konfirmasi hapus proyek pada halaman detail proyek.
 * Hanya bertanggung jawab atas presentasi — semua state & logika dikelola page.
 */

import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";

interface ProyekDetailDeleteDialogProps {
  /** Status buka/tutup dialog */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nama proyek yang ditampilkan dalam konfirmasi */
  namaProyek: string;
  /** Handler konfirmasi hapus dari page */
  onConfirm: () => void | Promise<void>;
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
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Hapus Proyek"
      description={`Apakah Anda yakin ingin menghapus proyek "${namaProyek}"? Semua RK Anggota, IKI Anggota, dan Task Item terkait juga akan terhapus.`}
      confirmLabel="Hapus Proyek"
      busyLabel="Menghapus..."
      variant="destructive"
      showReason={false}
      busy={isPending}
      error={isError ? "Gagal menghapus proyek. Silakan coba lagi." : undefined}
      onConfirm={async () => {
        await onConfirm();
        // Page berpindah ke daftar saat sukses; saat gagal dialog tetap terbuka.
        return false;
      }}
    />
  );
}
