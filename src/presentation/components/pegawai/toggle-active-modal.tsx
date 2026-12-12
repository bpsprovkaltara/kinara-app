"use client";


/**
 * Modul: Komponen: toggle-active-modal.tsx
 * Tanggung jawab: Konfirmasi aktif/nonaktif akun pegawai di atas `ConfirmDialog` registry.
 */

import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import { useTogglePegawaiActive, PegawaiData } from "@/presentation/hooks/use-pegawai";

interface ToggleActiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  pegawai: PegawaiData | null;
}

/** Komponen: ToggleActiveModal. */
export function ToggleActiveModal({ isOpen, onClose, pegawai }: ToggleActiveModalProps) {
  const toggleActiveMutation = useTogglePegawaiActive();
  const isActive = pegawai?.user?.isActive !== false;

  // `false` menahan dialog tetap terbuka saat mutasi gagal.
  const handleToggle = async () => {
    if (!pegawai) return false;
    try {
      await toggleActiveMutation.mutateAsync({ id: pegawai.id, isActive: !isActive });
    } catch {
      return false;
    }
  };

  return (
    <ConfirmDialog
      open={isOpen}
      onOpenChange={(v) => {
        if (!v) {
          toggleActiveMutation.reset();
          onClose();
        }
      }}
      title={`${isActive ? "Nonaktifkan" : "Aktifkan"} Pegawai`}
      // String agar dirender sebagai DialogDescription (aria-describedby).
      description={`Apakah Anda yakin ingin ${isActive ? "menonaktifkan" : "mengaktifkan"} akun ${pegawai?.namaLengkap ?? ""}? ${
        isActive ? "Pegawai tidak akan bisa login ke sistem." : "Pegawai akan bisa kembali login ke sistem."
      }`}
      variant={isActive ? "destructive" : "default"}
      showReason={false}
      confirmLabel={`Ya, ${isActive ? "Nonaktifkan" : "Aktifkan"}`}
      busy={toggleActiveMutation.isPending}
      error={
        toggleActiveMutation.isError
          ? `Gagal ${isActive ? "menonaktifkan" : "mengaktifkan"} pegawai. Silakan coba lagi.`
          : undefined
      }
      onConfirm={handleToggle}
    />
  );
}
