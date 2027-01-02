'use client';

/**
 * Modul: Pilihan RK di SKP saat mencatat aktivitas, dipakai form ponsel dan web (spec #223).
 * Tanggung jawab: Menampilkan RK milik sendiri untuk triwulan tanggal aktivitas. Tersembunyi bila
 * Kirim belum dibuka, SKP belum disinkronkan, atau tanggalnya melintasi triwulan.
 */

import { useState } from 'react';
import { triwulanCatatan } from '@/core/services/kipapp-kirim';
import { Label } from '@/presentation/components/registry-ui/label';
import { useSkpSaya } from '@/presentation/hooks/use-skp-saya';

export function useRkCatatan(open: boolean, dueDate?: string, startDate?: string) {
  const periode = open ? triwulanCatatan(dueDate, startDate) : null;
  const { data, isSuccess } = useSkpSaya(periode?.tahun ?? 0, !!periode);
  const [id, setId] = useState('');
  const pilihan = periode && isSuccess && data.kirimDibuka
    ? data.skp.filter((item) => item.triwulan === periode.triwulan).flatMap((item) => item.rk)
    : [];
  const valid = pilihan.some((rk) => rk.id === id);
  if (id && !valid) setId('');

  const field = pilihan.length > 0 && (
    <div className="space-y-1.5">
      <Label htmlFor="catat-rk-skp">RK di SKP (opsional)</Label>
      <select
        id="catat-rk-skp"
        className="h-9 w-full rounded-md border border-border bg-card px-2 text-ellipsis text-sm text-content-primary"
        value={id}
        onChange={(event) => setId(event.target.value)}
      >
        <option value="">Belum dipilih</option>
        {pilihan.map((rk) => (
          <option key={rk.id} value={rk.id}>
            {rk.jenis === 'TAMBAHAN' ? 'Tambahan: ' : ''}{rk.nama}
          </option>
        ))}
      </select>
      <p className="text-xs text-content-secondary">Catatan yang tertaut ke RK di SKP tidak terlihat oleh ketua tim.</p>
    </div>
  );
  return { field, rkSkp: periode && valid ? { ...periode, rkSkpId: id } : undefined };
}
