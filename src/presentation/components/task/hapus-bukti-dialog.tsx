"use client";

/**
 * Modul: Komponen: hapus-bukti-dialog.tsx
 * Tanggung jawab: Konfirmasi hapus satu bukti dukung, dipakai drawer web dan panel `/m`.
 * Dipasang sekali di luar daftar bukti, supaya alasan penolakan server tetap terbaca
 * walau daftarnya dimuat ulang. Siapa yang boleh menghapus ditentukan server (`canDelete`).
 */

import { toast } from "sonner";
import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import { useDeleteAktivitasLampiran, type AktivitasLampiran } from "@/presentation/hooks/use-aktivitas";

export function HapusBuktiDialog({
  aktivitasId,
  target,
  onClose,
}: {
  aktivitasId: string;
  /** Bukti yang akan dihapus; `null` menutup dialog. */
  target: AktivitasLampiran | null;
  onClose: () => void;
}) {
  const deleteLampiran = useDeleteAktivitasLampiran(aktivitasId);

  async function hapus(lampiran: AktivitasLampiran): Promise<boolean> {
    let fileLeftBehind: boolean;
    try {
      fileLeftBehind = !!(await deleteLampiran.mutateAsync(lampiran.id)).data?.fileLeftBehind;
    } catch {
      return false; // Dialog tetap terbuka dan menampilkan deleteLampiran.error.
    }
    if (!fileLeftBehind) {
      toast.success("Bukti dukung dihapus.");
    } else if (lampiran.storage === "GDRIVE") {
      toast.warning("Bukti dihapus dari Kinara, tetapi berkasnya gagal dihapus dari Google Drive. Hapus langsung di Google Drive pengunggah.");
    } else {
      toast.warning("Bukti dihapus, tetapi berkasnya masih ada di server. Hubungi pengelola Kinara.");
    }
    return true;
  }

  return (
    <ConfirmDialog
      open={!!target}
      onOpenChange={(next) => {
        if (next) return;
        deleteLampiran.reset();
        onClose();
      }}
      title="Hapus bukti dukung?"
      description={
        target &&
        (target.storage === "LINK"
          ? `"${target.judul}" dihapus dari aktivitas ini. Berkas di tautannya tidak ikut terhapus.`
          : `"${target.judul}" dan berkasnya dihapus permanen, tidak bisa dikembalikan.`)
      }
      confirmLabel="Hapus"
      busyLabel="Menghapus…"
      variant="destructive"
      showReason={false}
      error={deleteLampiran.error?.message}
      onConfirm={() => (target ? hapus(target) : undefined)}
    />
  );
}
