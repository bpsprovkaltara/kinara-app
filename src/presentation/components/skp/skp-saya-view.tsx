'use client';

/**
 * Modul: Tampilan SKP Saya (spec #223).
 * Tanggung jawab: Sinkron SKP milik sendiri, menampilkan RK dan IKI per triwulan beserta
 * kelengkapannya, membuat RK Tambahan dan IKI, serta memasangkan RK Utama dengan RK tim.
 */

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { ExternalLink, FileQuestion, Loader2, LockKeyhole, Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/presentation/components/registry-ui/button';
import { Skeleton } from '@/presentation/components/registry-ui/skeleton';
import { KipappConnectionDetail } from '@/presentation/components/kipapp/kipapp-connection-card';
import { KipappIdentityGuardGate } from '@/presentation/components/kipapp/kipapp-identity-guard-gate';
import { EmptyState } from '@/presentation/components/shared/empty-state';
import { SkpBuatDialog, type TargetBuat } from '@/presentation/components/skp/skp-buat-dialog';
import { SkpKelengkapan } from '@/presentation/components/skp/skp-kelengkapan';
import {
  SkpTriwulanTabs,
  TahunSkpSelect,
  TerakhirSinkron,
} from '@/presentation/components/skp/skp-triwulan-tabs';
import {
  useKipappIdentityGuard,
  type KipappIdentityGuardState,
} from '@/presentation/hooks/use-kipapp-identity-guard';
import { useRKAnggotaList } from '@/presentation/hooks/use-rk-anggota';
import type { SkpSayaDto } from '@/application/services/kipapp/sinkron-skp-service';
import { isSkpTerbuka, normalizeNama } from '@/shared/kipapp-bridge/protocol';
import {
  isSkpBelumDibuka,
  useBuatDiSkp,
  useSetPasanganRk,
  useSinkronSkp,
  useSkpSaya,
  useTahunSkp,
} from '@/presentation/hooks/use-skp-saya';

function KipappStatus({ guard, canSync }: { guard: KipappIdentityGuardState; canSync: boolean }) {
  const { connection } = guard;
  if (connection.status !== 'connected') return <KipappConnectionDetail connection={connection} />;
  if (!canSync) {
    return (
      <div className="space-y-3 rounded-lg border border-border-default bg-muted/40 p-4 text-sm">
        <div className="space-y-1">
          <p className="font-medium text-foreground">Ekstensi Anda belum bisa membaca SKP.</p>
          <p className="text-content-secondary">
            Versi yang terpasang v{connection.version}. Perbarui ekstensi, lalu kembali ke halaman ini.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <a href={connection.installUrl} target="_blank" rel="noopener noreferrer">
            Perbarui ekstensi
            <ExternalLink aria-hidden />
          </a>
        </Button>
      </div>
    );
  }
  return guard.status === 'verified' ? null : <KipappIdentityGuardGate guard={guard} />;
}

type RkSkp = SkpSayaDto['rk'][number];

/** Pasangan RK Utama dengan RK tim di Kinara, dipakai untuk aktivitas pada RK tim itu. */
function PasanganRkTim({ rk, rkTim }: { rk: RkSkp; rkTim: Array<{ id: string; name: string }> }) {
  const pasangan = useSetPasanganRk();
  const pilihan = rk.rkTim && !rkTim.some((item) => item.id === rk.rkTim?.id) ? [rk.rkTim, ...rkTim] : rkTim;
  if (pilihan.length === 0) return null;
  return (
    <label className="block max-w-md space-y-1 text-xs text-content-secondary">
      <span>RK tim di Kinara</span>
      <select
        className="h-9 w-full rounded-md border border-border bg-card px-2 text-sm text-content-primary"
        aria-label={`RK tim untuk ${rk.nama}`}
        value={rk.rkTim?.id ?? ''}
        disabled={pasangan.isPending}
        onChange={(event) => pasangan.mutate({ rkSkpId: rk.id, rkAnggotaId: event.target.value || null })}
      >
        <option value="">Belum dipasangkan</option>
        {pilihan.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
            {normalizeNama(item.name) === normalizeNama(rk.nama) ? ' (nama sama)' : ''}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SkpSayaView() {
  const guard = useKipappIdentityGuard();
  const { tahun, daftarTahun, setTahun } = useTahunSkp();
  const skpQuery = useSkpSaya(tahun);
  const sinkron = useSinkronSkp(guard);
  const buat = useBuatDiSkp(guard);
  const [targetBuat, setTargetBuat] = useState<TargetBuat | null>(null);
  const pegawaiId = useSession().data?.user?.pegawai?.id;
  const canSync = guard.connection.capabilities.includes('FETCH_OWN_SKP');
  const kirimDibuka = skpQuery.data?.kirimDibuka ?? false;
  const rkTimQuery = useRKAnggotaList({ pegawaiId, limit: '100' }, { enabled: kirimDibuka && Boolean(pegawaiId) });

  if (isSkpBelumDibuka(skpQuery.error)) {
    return (
      <EmptyState icon={LockKeyhole} title="SKP Saya belum dibuka" description={skpQuery.error.message} />
    );
  }

  const skp = skpQuery.data?.skp ?? [];
  const bisaMenulis =
    kirimDibuka && guard.canProceed && guard.connection.capabilities.includes('CREATE_IKI') && !sinkron.isPending;
  const bukaForm = (target: TargetBuat) => {
    buat.reset();
    setTargetBuat(target);
  };
  const sudahSinkron = skp.length > 0 || (sinkron.isSuccess && sinkron.variables === tahun);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <TahunSkpSelect
          tahun={tahun}
          daftarTahun={daftarTahun}
          onChange={(value) => {
            setTahun(value);
            sinkron.reset();
          }}
          disabled={sinkron.isPending}
        />
        <Button
          type="button"
          onClick={() => sinkron.mutate(tahun)}
          disabled={!guard.canProceed || !canSync || sinkron.isPending}
        >
          {sinkron.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
          {sinkron.isPending ? 'Mengambil dari KIPAPP…' : 'Sinkron SKP'}
        </Button>
        <TerakhirSinkron skp={skp} />
      </div>

      {sinkron.error && (
        <p role="alert" className="text-sm text-crimson-700">
          {sinkron.error.message}
        </p>
      )}

      <KipappStatus guard={guard} canSync={canSync} />

      {skpQuery.isLoading ? (
        <Skeleton className="h-64 w-full" aria-label="Memuat SKP" />
      ) : skpQuery.isError ? (
        <EmptyState
          icon={FileQuestion}
          title="SKP gagal dimuat"
          description={skpQuery.error.message}
          action={
            <Button type="button" variant="outline" onClick={() => void skpQuery.refetch()}>
              Coba lagi
            </Button>
          }
        />
      ) : !sudahSinkron ? (
        <EmptyState
          icon={FileQuestion}
          title={`Belum ada SKP ${tahun} di Kinara`}
          description="Tekan Sinkron SKP untuk mengambil SKP, RK, dan IKI Anda dari KIPAPP."
        />
      ) : (
        <SkpTriwulanTabs
          tahun={tahun}
          skp={skp}
          renderAksiSkp={(item) =>
            isSkpTerbuka(item.status) && (
              <div className="space-y-4">
                <SkpKelengkapan skp={item} kipappUrl={guard.kipappUrl} />
                {kirimDibuka && (
                  <div className="space-y-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!bisaMenulis}
                      onClick={() => bukaForm({ jenis: 'rk', tahun, skpId: item.kipappSkpId })}
                    >
                      <Plus aria-hidden />
                      Tambah RK Tambahan
                    </Button>
                    <p className="text-xs text-content-secondary">
                      RK Utama ditambahkan di KIPAPP: buka SKP triwulan ini, tekan &ldquo;Copy Rencana Kinerja&rdquo;, lalu
                      sinkronkan lagi di sini.
                    </p>
                  </div>
                )}
              </div>
            )
          }
          renderAksiRk={(rk, item) =>
            kirimDibuka && (
              <div className="space-y-2 pt-1">
                {rk.jenis === 'UTAMA' && <PasanganRkTim rk={rk} rkTim={rkTimQuery.data?.data ?? []} />}
                {isSkpTerbuka(item.status) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!bisaMenulis}
                    aria-label={`Tambah IKI untuk ${rk.nama}`}
                    onClick={() =>
                      bukaForm({
                        jenis: 'iki', tahun, skpId: item.kipappSkpId, rkId: rk.kipappRkId, namaRk: rk.nama,
                      })
                    }
                  >
                    <Plus aria-hidden />
                    Tambah IKI
                  </Button>
                )}
              </div>
            )
          }
          renderKosong={(judul) => (
            <EmptyState
              icon={FileQuestion}
              title={`${judul} belum ada di KIPAPP`}
              description="Buat SKP itu di KIPAPP, lalu sinkronkan lagi. Aktivitas tetap bisa dicatat di Kinara."
              action={
                <Button asChild variant="outline">
                  <a href={guard.kipappUrl} target="_blank" rel="noopener noreferrer">
                    Buka KIPAPP
                    <ExternalLink aria-hidden />
                  </a>
                </Button>
              }
            />
          )}
        />
      )}
      {targetBuat && <SkpBuatDialog target={targetBuat} buat={buat} onClose={() => setTargetBuat(null)} />}
    </div>
  );
}
