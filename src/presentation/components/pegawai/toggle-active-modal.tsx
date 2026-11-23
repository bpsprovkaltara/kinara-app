"use client";


/**
 * Modul: Komponen: toggle-active-modal.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { Loader2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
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

  const handleToggle = () => {
    if (!pegawai) return;
    toggleActiveMutation.mutate(
      { id: pegawai.id, isActive: !isActive },
      {
        onSuccess: () => {
          onClose();
        },
      },
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>{isActive ? "Nonaktifkan" : "Aktifkan"} Pegawai</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin {isActive ? "menonaktifkan" : "mengaktifkan"} akun <strong>{pegawai?.namaLengkap}</strong>? 
            {isActive ? " Pegawai tidak akan bisa login ke sistem." : " Pegawai akan bisa kembali login ke sistem."}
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
            variant={isActive ? "destructive" : "default"}
            onClick={handleToggle}
            disabled={toggleActiveMutation.isPending}
            className="rounded-xl"
          >
            {toggleActiveMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : null}
            Ya, {isActive ? "Nonaktifkan" : "Aktifkan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
