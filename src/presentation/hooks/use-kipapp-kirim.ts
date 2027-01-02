'use client';

/**
 * Modul: Hook Kirim Pelaksanaan ke KIPAPP dari `/task` (spec #223).
 * Tanggung jawab: Menjalankan `kipapp-kirim-flow` bersama Identity Guard, menyimpan tahap dialog,
 * serta mutasi isian kirim dan pilihan RK SKP.
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type {
  KipappRencanaKirim,
  PilihanRkSkp,
} from '@/application/services/kipapp/kipapp-kirim-service';
import type { KipappDeliverySummary } from '@/core/services/kipapp-kirim';
import type { KipappIdentityGuardState } from '@/presentation/hooks/use-kipapp-identity-guard';
import { useKipappBridgeContext } from '@/presentation/providers/kipapp-bridge-provider';
import {
  hapusPelaksanaanAktivitas,
  jalankanKirim,
  periksaKirim,
  perluDitinjau,
  pilihanAwal,
  type KirimApi,
  type PilihanKirim,
  type ProgresKirim,
  type TinjauanKirim,
} from '@/presentation/hooks/kipapp-kirim-flow';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/shared/lib/api-client';
import type { IsianKirimInput } from '@/shared/validations/kipapp-kirim.validation';

const kirimApi: KirimApi = {
  async prepare(aktivitasIds) {
    const res = await apiPost<KipappRencanaKirim>('/integrations/kipapp/kirim/prepare', { aktivitasIds });
    if (!res.data) throw new Error('Rencana kirim dari Kinara kosong.');
    return res.data;
  },
  recordReceipt: (body) => apiPost('/integrations/kipapp/kirim/receipt', body),
  closeReceipt: (id) => apiDelete(`/integrations/kipapp/kirim/receipt/${id}`),
};

export type TahapKirim =
  | { nama: 'tutup' }
  | { nama: 'memeriksa' }
  | { nama: 'gagal'; pesan: string; guardBlocked: false }
  | { nama: 'gagal'; guardBlocked: true; aktivitasIds: string[]; tandai?: () => Promise<boolean> }
  | { nama: 'tinjau'; tinjauan: TinjauanKirim; pilihan: PilihanKirim }
  | { nama: 'berjalan'; progres: ProgresKirim }
  | ({ nama: 'selesai' } & Awaited<ReturnType<typeof jalankanKirim>>);

export function useKipappKirim(guard: KipappIdentityGuardState) {
  const { bridge } = useKipappBridgeContext();
  const queryClient = useQueryClient();
  const [tahap, setTahap] = useState<TahapKirim>({ nama: 'tutup' });
  const [membatalkan, setMembatalkan] = useState(false);
  const batalRef = useRef(false);
  const sibukRef = useRef(false);
  const deps = useMemo(() => ({ bridge, api: kirimApi }), [bridge]);

  const jalankan = useCallback(
    async (tinjauan: TinjauanKirim, pilihan: PilihanKirim) => {
      sibukRef.current = true;
      batalRef.current = false;
      setMembatalkan(false);
      try {
        const hasil = await jalankanKirim(
          {
            ...deps,
            shouldCancel: () => batalRef.current,
            onProgress: (progres) => setTahap({ nama: 'berjalan', progres }),
          },
          tinjauan,
          pilihan,
        );
        setTahap({ nama: 'selesai', ...hasil });
      } finally {
        sibukRef.current = false;
        await queryClient.invalidateQueries({ queryKey: ['aktivitas'] });
      }
    },
    [deps, queryClient],
  );

  const mulai = useCallback(
    async (aktivitasIds: string[], tandai?: () => Promise<boolean>) => {
      if (sibukRef.current || aktivitasIds.length === 0) return;
      sibukRef.current = true;
      setTahap({ nama: 'memeriksa' });
      try {
        const check = await guard.assertCanProceed();
        if (!check.ok) {
          setTahap({ nama: 'gagal', guardBlocked: true, aktivitasIds, tandai });
          return;
        }
        if (tandai && !(await tandai())) {
          setTahap({ nama: 'tutup' });
          return;
        }
        const tinjauan = await periksaKirim(deps, aktivitasIds);
        const pilihan = pilihanAwal(tinjauan);
        if (perluDitinjau(tinjauan)) setTahap({ nama: 'tinjau', tinjauan, pilihan });
        else await jalankan(tinjauan, pilihan);
      } catch (error) {
        setTahap({
          nama: 'gagal',
          pesan: error instanceof Error ? error.message : 'Gagal menyiapkan kiriman.',
          guardBlocked: false,
        });
      } finally {
        sibukRef.current = false;
      }
    },
    [deps, guard, jalankan],
  );

  const hapusPelaksanaan = useCallback(
    async (aktivitasId: string) => {
      try {
        await hapusPelaksanaanAktivitas({ ...deps, assertCanProceed: guard.assertCanProceed }, aktivitasId);
      } finally {
        await queryClient.invalidateQueries({ queryKey: ['aktivitas'] });
      }
    },
    [deps, guard.assertCanProceed, queryClient],
  );

  return {
    tahap,
    guard,
    isBusy: tahap.nama === 'memeriksa' || tahap.nama === 'berjalan',
    membatalkan,
    guardBlocked: tahap.nama === 'gagal' && tahap.guardBlocked,
    mulai,
    hapusPelaksanaan,
    ubahPilihan: (key: string, nilai: boolean | string) =>
      setTahap((current) =>
        current.nama === 'tinjau' ? { ...current, pilihan: { ...current.pilihan, [key]: nilai } } : current,
      ),
    kirimPilihan: () => (tahap.nama === 'tinjau' ? jalankan(tahap.tinjauan, tahap.pilihan) : undefined),
    batalkan: () => {
      batalRef.current = true;
      setMembatalkan(true);
    },
    tutup: () => {
      if (!sibukRef.current) setTahap({ nama: 'tutup' });
    },
  };
}

export type KipappKirimState = ReturnType<typeof useKipappKirim>;

/** Pilihan RK di SKP sendiri untuk tiap triwulan aktivitas. */
export function usePilihanRkSkp(aktivitasId: string | null) {
  return useQuery({
    queryKey: ['aktivitas', 'rk-skp', aktivitasId],
    queryFn: async () => (await apiGet<PilihanRkSkp>(`/aktivitas/${aktivitasId}/rk-skp`)).data ?? null,
    enabled: Boolean(aktivitasId),
    retry: false,
  });
}

export interface SimpanIsianKirim {
  aktivitasId: string;
  isian: IsianKirimInput;
  rk?: Array<{ tahun: number; triwulan: number; rkSkpId: string | null }>;
}

/** Simpan tanda siap kirim dan isian kirim, beserta RK SKP yang berubah. */
export function useSimpanIsianKirim() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ aktivitasId, isian, rk = [] }: SimpanIsianKirim) => {
      for (const pilihan of rk) await apiPatch(`/aktivitas/${aktivitasId}/rk-skp`, pilihan);
      return (await apiPatch<KipappDeliverySummary>(`/aktivitas/${aktivitasId}/isian-kirim`, isian)).data;
    },
    // Juga saat gagal: sebagian RK bisa sudah tersimpan.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['aktivitas'] }),
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Gagal menyimpan'),
  });
}
