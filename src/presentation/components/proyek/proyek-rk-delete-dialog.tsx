"use client";

/**
 * Komponen dialog konfirmasi hapus RK Anggota pada halaman detail proyek.
 * Hanya bertanggung jawab atas presentasi — semua state & logika dikelola page.
 */

import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";

interface ProyekRkDeleteDialogProps {
  /** Status buka/tutup dialog */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nama RK Anggota yang ditampilkan dalam konfirmasi */
  namaRK?: string;
  /** Handler konfirmasi hapus dari page */
  onConfirm: () => void | Promise<void>;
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
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Hapus RK Anggota"
      description={`Apakah Anda yakin ingin menghapus RK Anggota "${namaRK ?? ""}"? Semua IKI Anggota dan Task Item terkait juga akan terhapus.`}
      confirmLabel="Hapus"
      busyLabel="Menghapus..."
      variant="destructive"
      showReason={false}
      busy={isPending}
      onConfirm={async () => {
        await onConfirm();
        // Page menutup dialog sendiri saat sukses; saat gagal dialog tetap terbuka.
        return false;
      }}
    />
  );
}
