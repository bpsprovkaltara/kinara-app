"use client";

/**
 * Komponen dialog konfirmasi hapus kegiatan pada halaman detail proyek.
 * Hanya bertanggung jawab atas presentasi — semua state & logika dikelola page.
 */

import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";

interface ProyekKegiatanDeleteDialogProps {
  /** Status buka/tutup dialog */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nama kegiatan yang ditampilkan dalam konfirmasi */
  namaKegiatan?: string;
  /** Handler konfirmasi hapus dari page */
  onConfirm: () => void | Promise<void>;
  /** Status loading dari mutation delete */
  isPending: boolean;
}

/**
 * Dialog konfirmasi hapus kegiatan.
 * Semua state dan handler tetap dikelola oleh page induk.
 */
export function ProyekKegiatanDeleteDialog({
  open,
  onOpenChange,
  namaKegiatan,
  onConfirm,
  isPending,
}: ProyekKegiatanDeleteDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Hapus Kegiatan"
      description={`Hapus "${namaKegiatan ?? ""}"? Semua aktivitas di dalam kegiatan ini akan ikut dihapus.`}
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
