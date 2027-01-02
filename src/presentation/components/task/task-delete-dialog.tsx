"use client";

/**
 * Komponen: TaskDeleteDialog
 * Tanggung jawab: Konfirmasi dan penghapusan satu aktivitas, dipakai di Aktivitas Saya dan halaman Proyek.
 * Untuk aktivitas yang pernah dikirim, pegawai memilih apakah Pelaksanaannya di KIPAPP ikut dihapus.
 * Dipasang hanya selama terbuka, supaya ekstensi KIPAPP tidak diperiksa bila tidak perlu.
 */

import { useMutation } from "@tanstack/react-query";
import type { KipappDeliverySummary } from "@/core/services/kipapp-kirim";
import { Button } from "@/presentation/components/registry-ui/button";
import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/registry-ui/dialog";
import { useDeleteAktivitas } from "@/presentation/hooks/use-aktivitas";
import { useKipappIdentityGuard } from "@/presentation/hooks/use-kipapp-identity-guard";
import { useKipappKirim } from "@/presentation/hooks/use-kipapp-kirim";

export interface TaskDeleteDialogProps {
  aktivitas: { id: string; name: string; kipappDelivery?: KipappDeliverySummary | null };
  /** Dipanggil saat dibatalkan dan sesudah terhapus. */
  onClose: () => void;
}

/** Dialog hapus aktivitas. Tetap terbuka dan menampilkan pesannya bila gagal. */
export function TaskDeleteDialog(props: TaskDeleteDialogProps) {
  const status = props.aktivitas.kipappDelivery?.status;
  return status && status !== "belum_dikirim" ? <HapusTerkirimDialog {...props} /> : <HapusBiasaDialog {...props} />;
}

function HapusBiasaDialog({ aktivitas, onClose }: TaskDeleteDialogProps) {
  const hapus = useDeleteAktivitas();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      variant="destructive"
      title="Hapus Aktivitas"
      description={`Apakah Anda yakin ingin menghapus aktivitas "${aktivitas.name}"? Tindakan ini tidak dapat dibatalkan.`}
      confirmLabel="Hapus"
      busyLabel="Menghapus…"
      showReason={false}
      error={hapus.error?.message}
      onConfirm={() => hapus.mutateAsync(aktivitas.id).then(() => true, () => false)}
    />
  );
}

function HapusTerkirimDialog({ aktivitas, onClose }: TaskDeleteDialogProps) {
  const guard = useKipappIdentityGuard();
  const { hapusPelaksanaan } = useKipappKirim(guard);
  const hapusAktivitas = useDeleteAktivitas();
  const hapus = useMutation({
    mutationFn: async (diKipapp: boolean) => {
      // KIPAPP dulu: bila gagal, aktivitas tetap ada supaya resinya masih menunjuk Pelaksanaan itu.
      if (diKipapp) await hapusPelaksanaan(aktivitas.id);
      await hapusAktivitas.mutateAsync(aktivitas.id);
    },
    onSuccess: () => onClose(),
  });

  let alasan: string | null = null;
  if (aktivitas.kipappDelivery?.status === "perlu_dicek") {
    alasan = "Kiriman terakhir belum pasti tersimpan. Tekan Periksa di Aktivitas Saya dulu, baru hapus di KIPAPP.";
  } else if (guard.connection.status === "checking" || guard.status === "checking") {
    alasan = "Memeriksa ekstensi KIPAPP…";
  } else if (!guard.canProceed || !guard.connection.canKirim) {
    alasan = "Untuk menghapus di KIPAPP, hubungkan ekstensi KIPAPP dengan akun Anda di Aktivitas Saya dulu.";
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !hapus.isPending && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md" showCloseButton={!hapus.isPending}>
        <DialogHeader>
          <DialogTitle>Hapus Aktivitas</DialogTitle>
          <DialogDescription>
            &ldquo;{aktivitas.name}&rdquo; pernah dikirim ke KIPAPP. Hapus juga Pelaksanaannya di sana? Tindakan ini tidak
            dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>
        {alasan && <p className="text-sm text-content-secondary">{alasan}</p>}
        {hapus.error && (
          <p role="alert" className="text-sm text-feedback-danger">
            {hapus.error.message} Aktivitas di Kinara belum dihapus.
          </p>
        )}
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            type="button"
            variant="destructive"
            disabled={hapus.isPending || alasan !== null}
            onClick={() => hapus.mutate(true)}
          >
            {hapus.isPending ? "Menghapus…" : "Hapus di Kinara dan KIPAPP"}
          </Button>
          <Button type="button" variant="outline" disabled={hapus.isPending} onClick={() => hapus.mutate(false)}>
            Hapus di Kinara saja
          </Button>
          <Button type="button" variant="ghost" disabled={hapus.isPending} onClick={onClose}>
            Batal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
