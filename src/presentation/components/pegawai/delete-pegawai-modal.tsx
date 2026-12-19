"use client";


/**
 * Modul: Komponen: delete-pegawai-modal.tsx
 * Tanggung jawab: Konfirmasi hapus pegawai di atas `ConfirmDialog` registry.
 */

import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import { useDeletePegawai, PegawaiData } from "@/presentation/hooks/use-pegawai";

interface DeletePegawaiModalProps {
  isOpen: boolean;
  onClose: () => void;
  pegawai: PegawaiData | null;
}

/** Komponen: DeletePegawaiModal. */
export function DeletePegawaiModal({ isOpen, onClose, pegawai }: DeletePegawaiModalProps) {
  const deleteMutation = useDeletePegawai();

  // Galat mutasi ditampilkan di dialog; `false` menahan dialog tetap terbuka.
  const handleDelete = async () => {
    if (!pegawai) return false;
    try {
      await deleteMutation.mutateAsync(pegawai.id);
    } catch {
      return false;
    }
  };

  return (
    <ConfirmDialog
      open={isOpen}
      onOpenChange={(v) => {
        if (!v) {
          deleteMutation.reset();
          onClose();
        }
      }}
      title="Hapus Pegawai"
      // String agar dirender sebagai DialogDescription (aria-describedby).
      description={`Apakah Anda yakin ingin menghapus data ${pegawai?.namaLengkap ?? ""}? Tindakan ini tidak dapat dibatalkan.`}
      variant="destructive"
      showReason={false}
      confirmLabel="Ya, Hapus"
      busyLabel="Menghapus…"
      busy={deleteMutation.isPending}
      error={deleteMutation.isError ? "Gagal menghapus pegawai. Silakan coba lagi." : undefined}
      onConfirm={handleDelete}
    />
  );
}
