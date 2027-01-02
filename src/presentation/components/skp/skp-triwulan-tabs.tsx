'use client';

/**
 * Modul: Tampilan SKP per triwulan (spec #223).
 * Tanggung jawab: Pilihan tahun serta daftar RK Utama, RK Tambahan, dan IKI. Dipakai halaman
 * SKP Saya dan tab SKP pada detail pegawai.
 */

import type { ReactNode } from 'react';
import type { SkpSayaDto } from '@/application/services/kipapp/sinkron-skp-service';
import { SectionCard } from '@/presentation/components/patterns/section-card';
import { Badge } from '@/presentation/components/registry-ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/presentation/components/registry-ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/presentation/components/registry-ui/tabs';

const TRIWULAN = [
  [1, 'I'],
  [2, 'II'],
  [3, 'III'],
  [4, 'IV'],
] as const;

const JENIS_RK = [
  ['UTAMA', 'RK Utama'],
  ['TAMBAHAN', 'RK Tambahan'],
] as const;

export function TahunSkpSelect({
  tahun,
  daftarTahun,
  onChange,
  disabled,
}: {
  tahun: number;
  daftarTahun: number[];
  onChange: (tahun: number) => void;
  disabled?: boolean;
}) {
  return (
    <Select value={String(tahun)} onValueChange={(value) => onChange(Number(value))} disabled={disabled}>
      <SelectTrigger className="w-32" aria-label="Tahun SKP">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {daftarTahun.map((item) => (
          <SelectItem key={item} value={String(item)}>
            {item}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function TerakhirSinkron({ skp }: { skp: SkpSayaDto[] }) {
  const syncedAt = skp.map((item) => item.syncedAt).sort().at(-1);
  if (!syncedAt) return null;
  return (
    <p className="text-sm text-content-secondary">
      Terakhir disinkronkan{' '}
      {new Date(syncedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
    </p>
  );
}

type Rk = SkpSayaDto['rk'][number];

function RkList({ title, rk, renderAksiRk }: { title: string; rk: Rk[]; renderAksiRk?: (rk: Rk) => ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-content-primary">
        {title} ({rk.length})
      </h3>
      {rk.length === 0 ? (
        <p className="text-sm text-content-secondary">Tidak ada.</p>
      ) : (
        <ul className="divide-y divide-border-subtle pl-0">
          {rk.map((item) => (
            <li key={item.id} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
              <p className="text-sm font-medium text-content-primary">{item.nama}</p>
              {item.namaTim && <p className="text-xs text-content-secondary">Tim: {item.namaTim}</p>}
              {item.rkAtasan && <p className="text-xs text-content-secondary">RK atasan: {item.rkAtasan}</p>}
              {item.jumlahCapaian !== null && (
                <p className="text-xs text-content-secondary">Capaian di KIPAPP: {item.jumlahCapaian}</p>
              )}
              {item.jumlahBuktiDukung !== null && (
                <p className="text-xs text-content-secondary">
                  Pelaksanaan dengan bukti dukung: {item.jumlahBuktiDukung}
                </p>
              )}
              {item.iki.length > 0 ? (
                <div className="text-sm text-content-secondary">
                  <p className="font-medium">IKI</p>
                  <ul className="list-disc space-y-1 pl-5">
                    {item.iki.map((iki) => (
                      <li key={iki.id} className="whitespace-pre-line">
                        {iki.teks}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-content-secondary">Belum ada IKI.</p>
              )}
              {renderAksiRk?.(item)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SkpTriwulanTabs({
  tahun,
  skp,
  renderKosong,
  renderAksiSkp,
  renderAksiRk,
}: {
  tahun: number;
  skp: SkpSayaDto[];
  /** Isi tab untuk triwulan yang belum punya SKP; menerima judul seperti "SKP triwulan II 2026". */
  renderKosong: (judul: string) => ReactNode;
  /** Kelengkapan dan tombol milik pemilik SKP; kosong pada tampilan baca saja. */
  renderAksiSkp?: (skp: SkpSayaDto) => ReactNode;
  renderAksiRk?: (rk: Rk, skp: SkpSayaDto) => ReactNode;
}) {
  const now = new Date();
  const triwulanAwal = tahun === now.getFullYear() ? Math.floor(now.getMonth() / 3) + 1 : 4;

  return (
    <Tabs key={tahun} defaultValue={String(triwulanAwal)}>
      <TabsList className="text-content-secondary">
        {TRIWULAN.map(([nomor, romawi]) => (
          <TabsTrigger key={nomor} value={String(nomor)}>
            TW {romawi}
          </TabsTrigger>
        ))}
      </TabsList>
      {TRIWULAN.map(([nomor, romawi]) => {
        const judul = `SKP triwulan ${romawi} ${tahun}`;
        const items = skp.filter((item) => item.triwulan === nomor);
        return (
          <TabsContent key={nomor} value={String(nomor)} className="space-y-4">
            {items.length === 0 && renderKosong(judul)}
            {items.map((item) => (
              <SectionCard
                key={item.id}
                title={judul}
                action={<Badge variant="outline">{item.status}</Badge>}
                contentClassName="space-y-6"
              >
                {renderAksiSkp?.(item)}
                {JENIS_RK.map(([jenis, label]) => (
                  <RkList
                    key={jenis}
                    title={label}
                    rk={item.rk.filter((rk) => rk.jenis === jenis)}
                    renderAksiRk={renderAksiRk && ((rk) => renderAksiRk(rk, item))}
                  />
                ))}
              </SectionCard>
            ))}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
