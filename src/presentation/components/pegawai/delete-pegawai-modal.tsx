"use client";


/**
 * Modul: Komponen: delete-pegawai-modal.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import { useDeletePegawai, PegawaiData } from "@/presentation/hooks/use-pegawai";

interface DeletePegawaiModalProps {
  isOpen: boolean;
  onClose: () => void;
  pegawai: PegawaiData | null;
}

/** Komponen: DeletePegawaiModal. */
export function DeletePegawaiModal({ isOpen, onClose, pegawai }: DeletePegawaiModalProps) {
  const deleteMutation = useDeletePegawai();

  const handleDelete = () => {
    if (!pegawai) return;
    deleteMutation.mutate(pegawai.id, {
      onSuccess: () => {
        onClose();
      },
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Hapus Pegawai</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus data <strong>{pegawai?.namaLengkap}</strong>? 
            Tindakan ini tidak dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="ghost"
            onClick={onClose}
            className="rounded-xl"
          >
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            className="rounded-xl"
          >
            {deleteMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Trash2 className="h-4 w-4 mr-2" />
            )}
            Ya, Hapus
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
