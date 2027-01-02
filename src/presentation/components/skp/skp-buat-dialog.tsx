'use client';

/**
 * Modul: Form RK Tambahan dan IKI (spec #223).
 * Tanggung jawab: Satu kolom teks yang langsung disimpan ke KIPAPP lewat ekstensi.
 */

import { useState } from 'react';
import { Button } from '@/presentation/components/registry-ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/presentation/components/registry-ui/dialog';
import { Label } from '@/presentation/components/registry-ui/label';
import { Textarea } from '@/presentation/components/registry-ui/textarea';
import type { BuatDiSkp, useBuatDiSkp } from '@/presentation/hooks/use-skp-saya';

/** Yang akan dibuat; teksnya diisi di form. */
export type TargetBuat =
  | Omit<Extract<BuatDiSkp, { jenis: 'rk' }>, 'teks'>
  | (Omit<Extract<BuatDiSkp, { jenis: 'iki' }>, 'teks'> & { namaRk: string });

export function SkpBuatDialog({
  target,
  buat,
  onClose,
}: {
  target: TargetBuat;
  buat: ReturnType<typeof useBuatDiSkp>;
  onClose: () => void;
}) {
  const [teks, setTeks] = useState('');
  const isIki = target.jenis === 'iki';
  const isi = teks.trim();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    buat.mutate({ ...target, teks: isi }, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !buat.isPending && onClose()}>
      <DialogContent
        className="max-h-[85vh] overflow-y-auto sm:max-w-md"
        showCloseButton={!buat.isPending}
        // Klik di luar tidak boleh membuang teks yang sudah diketik.
        onPointerDownOutside={(event) => isi && event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{isIki ? 'Tambah IKI' : 'Tambah RK Tambahan'}</DialogTitle>
          <DialogDescription>
            {isIki ? `Untuk RK: ${target.namaRk}.` : 'RK yang Anda tulis sendiri, tanpa tim dan tanpa proyek.'} Langsung
            tersimpan di KIPAPP. Mengubah atau menghapusnya dilakukan di KIPAPP.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-1.5">
            <Label htmlFor="skp-buat-teks">{isIki ? 'Indikator dan targetnya' : 'Rencana kinerja'}</Label>
            <Textarea
              id="skp-buat-teks"
              rows={4}
              maxLength={isIki ? 2000 : 1000}
              required
              value={teks}
              disabled={buat.isPending}
              onChange={(event) => setTeks(event.target.value)}
            />
          </div>
          {isIki && (
            <div className="space-y-1 text-xs text-content-secondary">
              <p>Tulis ukuran yang bisa dihitung, lengkap dengan targetnya. Contoh:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Kuantitas: Jumlah laporan evaluasi yang selesai, target 1 dokumen.</li>
                <li>Kualitas: Persentase laporan yang diterima tanpa perbaikan, target 100 persen.</li>
              </ul>
            </div>
          )}
          {buat.error && (
            <p role="alert" className="text-sm text-feedback-danger">
              {buat.error.message}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={buat.isPending}>
              Batal
            </Button>
            <Button type="submit" disabled={!isi || buat.isPending}>
              {buat.isPending ? 'Menyimpan ke KIPAPP…' : 'Simpan ke KIPAPP'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
