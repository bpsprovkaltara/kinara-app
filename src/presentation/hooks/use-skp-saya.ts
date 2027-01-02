'use client';

/**
 * Modul: Hook SKP (spec #223).
 * Tanggung jawab: Membaca SKP dari Kinara (milik sendiri, atau milik pegawai lain untuk Kepala
 * dan Bagian Umum), menjalankan Sinkron SKP (Identity Guard, ambil lewat ekstensi, simpan ke
 * Kinara), membuat RK Tambahan dan IKI di KIPAPP, serta menyimpan pasangan RK tim.
 */

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { SkpSayaDto } from '@/application/services/kipapp/sinkron-skp-service';
import { useKipappBridgeContext } from '@/presentation/providers/kipapp-bridge-provider';
import type { KipappIdentityGuardState } from '@/presentation/hooks/use-kipapp-identity-guard';
import { usePeriodeList } from '@/presentation/hooks/use-periode';
import type { KipappBridge } from '@/shared/kipapp-bridge/bridge';
import { ApiError, apiGet, apiPatch, apiPost } from '@/shared/lib/api-client';

const ENDPOINT = '/integrations/kipapp/skp';
const skpSayaKey = (tahun: number) => ['skp-saya', tahun] as const;

/** 403 berarti Sinkron SKP belum dibuka untuk pemilik SKP itu; mengulang tidak menolong. */
export function isSkpBelumDibuka(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 403;
}

const retrySkp = (count: number, error: Error) => !isSkpBelumDibuka(error) && count < 2;

export function useSkpSaya(tahun: number, enabled = true) {
  return useQuery({
    enabled,
    queryKey: skpSayaKey(tahun),
    queryFn: () => bacaSkpSaya(tahun),
    retry: retrySkp,
  });
}

async function bacaSkpSaya(tahun: number) {
  const res = await apiGet<SkpSayaDto[]>(ENDPOINT, { tahun: String(tahun) });
  return { skp: res.data ?? [], kirimDibuka: res.kirimDibuka === true };
}

/** SKP satu pegawai untuk Kepala dan Bagian Umum; server menolak role lain. */
export function useSkpPegawai(pegawaiId: string, tahun: number) {
  return useQuery({
    queryKey: ['skp-pegawai', pegawaiId, tahun],
    queryFn: async () =>
      (await apiGet<SkpSayaDto[]>(`/pegawai/${pegawaiId}/skp`, { tahun: String(tahun) })).data ?? [],
    retry: retrySkp,
  });
}

/** Tahun SKP yang ditampilkan: pilihan pengguna, atau periode aktif bila belum memilih. */
export function useTahunSkp() {
  const { data: periode } = usePeriodeList();
  const [selected, setTahun] = useState<number | null>(null);

  // Tahun lalu selalu tersedia: di awal tahun, SKP triwulan IV masih dikerjakan dan
  // KIPAPP belum tentu sudah membuka tahun baru.
  const tahunIni = new Date().getFullYear();
  const daftarTahun = [tahunIni, tahunIni - 1];
  const tahunAktif = periode?.data?.find((item) => item.isActive)?.year;
  const tahun = selected ?? daftarTahun.find((item) => item === tahunAktif) ?? tahunIni;
  return { tahun, daftarTahun, setTahun };
}

type SkpSayaData = Awaited<ReturnType<typeof bacaSkpSaya>>;

async function ambilDanSimpan(bridge: KipappBridge, tahun: number): Promise<SkpSayaDto[]> {
  const fetched = await bridge.fetchOwnSkp({ tahun });
  if (!fetched.ok) throw new Error(fetched.error.message);
  return (await apiPost<SkpSayaDto[]>(ENDPOINT, fetched.data)).data ?? [];
}

const gantiSkp = (skp: SkpSayaDto[]) => (current?: SkpSayaData) => ({
  skp,
  kirimDibuka: current?.kirimDibuka ?? false,
});

export function useSinkronSkp(guard: KipappIdentityGuardState) {
  const { bridge } = useKipappBridgeContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (tahun: number) => {
      const check = await guard.assertCanProceed();
      if (!check.ok) throw new Error(check.message);
      return ambilDanSimpan(bridge, tahun);
    },
    onSuccess: (skp, tahun) => {
      queryClient.setQueryData(skpSayaKey(tahun), gantiSkp(skp));
      void queryClient.invalidateQueries({ queryKey: ['aktivitas'] });
      toast.success(
        skp.length > 0
          ? `SKP ${tahun} tersinkron: ${skp.length} SKP, ${skp.reduce((total, item) => total + item.rk.length, 0)} RK.`
          : `Belum ada SKP triwulan ${tahun} di KIPAPP.`,
      );
    },
  });
}

export type BuatDiSkp =
  | { jenis: 'rk'; tahun: number; skpId: string; teks: string }
  | { jenis: 'iki'; tahun: number; skpId: string; rkId: string; teks: string };

const HASIL_BELUM_PASTI = new Set(['UNKNOWN_OUTCOME', 'TIMEOUT', 'EXTENSION_UNAVAILABLE']);

/** Buat RK Tambahan atau IKI di KIPAPP, lalu sinkronkan SKP supaya keduanya sama. */
export function useBuatDiSkp(guard: KipappIdentityGuardState) {
  const { bridge } = useKipappBridgeContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: BuatDiSkp): Promise<{ skp: SkpSayaDto[] | null }> => {
      // Saklar dibaca ulang dari server: halaman bisa terbuka sejak sebelum fitur ditutup.
      if (!(await bacaSkpSaya(input.tahun)).kirimDibuka) {
        throw new Error('Menulis ke KIPAPP belum dibuka untuk akun ini.');
      }
      const check = await guard.assertCanProceed();
      if (!check.ok) throw new Error(check.message);

      const ref = { tahun: input.tahun, skpId: input.skpId };
      const created =
        input.jenis === 'rk'
          ? await bridge.createRkTambahan({ ...ref, nama: input.teks })
          : await bridge.createIki({ ...ref, rkId: input.rkId, teks: input.teks });
      if (!created.ok) {
        throw new Error(
          HASIL_BELUM_PASTI.has(created.error.code)
            ? 'Belum pasti tersimpan di KIPAPP. Tekan Sinkron SKP dan periksa dulu sebelum mencoba lagi.'
            : created.error.message,
        );
      }
      // Data sudah ada di KIPAPP; sinkron yang gagal tidak boleh terbaca sebagai gagal membuat.
      return { skp: await ambilDanSimpan(bridge, input.tahun).catch(() => null) };
    },
    onSuccess: ({ skp }, { jenis, tahun }) => {
      const label = jenis === 'rk' ? 'RK Tambahan' : 'IKI';
      if (!skp) {
        toast.warning(`${label} tersimpan di KIPAPP, tetapi SKP gagal disinkronkan. Tekan Sinkron SKP.`);
        return;
      }
      queryClient.setQueryData(skpSayaKey(tahun), gantiSkp(skp));
      toast.success(`${label} tersimpan di KIPAPP.`);
    },
  });
}

/** Konfirmasi pasangan RK Utama dengan RK tim. */
export function useSetPasanganRk() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { rkSkpId: string; rkAnggotaId: string | null }) => apiPatch(`${ENDPOINT}/pasangan`, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['skp-saya'] });
      void queryClient.invalidateQueries({ queryKey: ['aktivitas'] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Gagal menyimpan pasangan RK'),
  });
}
