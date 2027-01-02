"use client";

/**
 * Komponen: TaskDeleteDialog
 * Tanggung jawab: Dialog konfirmasi penghapusan aktivitas. Untuk aktivitas yang pernah dikirim,
 * pegawai memilih apakah Pelaksanaannya di KIPAPP ikut dihapus.
 * Murni presentational — handler dan state tetap di TaskPage.
 */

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

export interface TaskDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /** Callback konfirmasi hapus; `hapusDiKipapp` hanya benar bila pegawai memilihnya. */
  onConfirm: (hapusDiKipapp: boolean) => void | Promise<void>;

  /** Apakah mutation sedang berjalan */
  isPending: boolean;

  /** Nama aktivitas yang akan dihapus (untuk konfirmasi teks) */
  namaAktivitas?: string;

  /** Aktivitas ini punya Pelaksanaan di KIPAPP yang dikirim dari Kinara. */
  adaDiKipapp?: boolean;
  /** Kenapa belum bisa dihapus di KIPAPP dari sini; `null` bila bisa. */
  alasanTidakBisaHapusDiKipapp?: string | null;
  error?: string | null;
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
  adaDiKipapp = false,
  alasanTidakBisaHapusDiKipapp = null,
  error,
}: TaskDeleteDialogProps) {
  if (!adaDiKipapp) {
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
          await onConfirm(false);
          // TaskPage menutup dialog sendiri hanya bila hapus berhasil; galat membiarkannya terbuka.
          return false;
        }}
      />
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md" showCloseButton={!isPending}>
        <DialogHeader>
          <DialogTitle>Hapus Aktivitas</DialogTitle>
          <DialogDescription>
            &ldquo;{namaAktivitas}&rdquo; pernah dikirim ke KIPAPP. Hapus juga Pelaksanaannya di sana? Tindakan ini tidak
            dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>
        {alasanTidakBisaHapusDiKipapp && (
          <p className="text-sm text-content-secondary">{alasanTidakBisaHapusDiKipapp}</p>
        )}
        {error && (
          <p role="alert" className="text-sm text-feedback-danger">
            {error} Aktivitas di Kinara belum dihapus.
          </p>
        )}
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            type="button"
            variant="destructive"
            disabled={isPending || Boolean(alasanTidakBisaHapusDiKipapp)}
            onClick={() => void onConfirm(true)}
          >
            {isPending ? "Menghapus…" : "Hapus di Kinara dan KIPAPP"}
          </Button>
          <Button type="button" variant="outline" disabled={isPending} onClick={() => void onConfirm(false)}>
            Hapus di Kinara saja
          </Button>
          <Button type="button" variant="ghost" disabled={isPending} onClick={() => onOpenChange(false)}>
            Batal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
