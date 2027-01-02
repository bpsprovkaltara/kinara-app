/**
 * Modul: Daftar kelengkapan SKP (spec #223).
 * Tanggung jawab: Menunjukkan RK tanpa IKI, capaian, atau bukti dukung menurut sinkron terakhir.
 * Hanya informasi: tombolnya membuka KIPAPP dan tidak mengirim SKP.
 */

import { ExternalLink } from 'lucide-react';
import type { SkpSayaDto } from '@/application/services/kipapp/sinkron-skp-service';
import { Button } from '@/presentation/components/registry-ui/button';

/** Yang kurang per RK. Jumlah `null` berarti tidak diketahui, jadi tidak dianggap kurang. */
export function kekuranganSkp(skp: SkpSayaDto): Array<{ id: string; nama: string; kurang: string[] }> {
  return skp.rk.flatMap((rk) => {
    const kurang = [
      ...(rk.iki.length === 0 ? ['IKI'] : []),
      ...(rk.jumlahCapaian === 0 ? ['capaian'] : []),
      ...(rk.jumlahBuktiDukung === 0 ? ['bukti dukung'] : []),
    ];
    return kurang.length > 0 ? [{ id: rk.id, nama: rk.nama, kurang }] : [];
  });
}

export function SkpKelengkapan({ skp, kipappUrl }: { skp: SkpSayaDto; kipappUrl: string }) {
  const daftar = kekuranganSkp(skp);
  return (
    <section
      aria-label="Kelengkapan SKP"
      className="space-y-3 rounded-lg border border-border-default bg-muted/40 p-4 text-sm"
    >
      <h3 className="font-semibold text-content-primary">
        {skp.rk.length === 0
          ? 'SKP ini belum punya RK'
          : daftar.length === 0
            ? 'Semua RK sudah punya IKI, capaian, dan bukti dukung'
            : `${daftar.length} dari ${skp.rk.length} RK belum lengkap`}
      </h3>
      {daftar.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-content-secondary">
          {daftar.map((rk) => (
            <li key={rk.id}>
              {rk.nama}: belum ada {rk.kurang.join(', ')}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-content-secondary">
        Menurut sinkron{' '}
        {new Date(skp.syncedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}. Kirim untuk dinilai
        tetap dilakukan di KIPAPP.
      </p>
      <Button asChild size="sm" variant="outline">
        <a href={kipappUrl} target="_blank" rel="noopener noreferrer">
          Buka KIPAPP
          <ExternalLink aria-hidden />
        </a>
      </Button>
    </section>
  );
}
