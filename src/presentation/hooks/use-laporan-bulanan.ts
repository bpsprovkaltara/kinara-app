/**
 * Modul: Hook: use-laporan-bulanan.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk laporan bulanan.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiGet, apiPost, apiDelete } from '@/shared/lib/api-client';

/** DTO laporan bulanan untuk list/detail. */
export interface LaporanBulananDTO {
  id: string;
  scope: 'TIM' | 'PEGAWAI';
  timId?: string | null;
  pegawaiId?: string | null;
  tahun: number;
  bulan: number;
  judul: string;
  status: 'DRAFT' | 'FINAL';
  totalAktivitas: number;
  aktivitasSelesai: number;
  persenPenyelesaian: number;
  totalProyek: number;
  snapshot: Record<string, unknown>;
  generatedAt: string;
  createdAt: string;
  updatedAt: string;
  tim?: { id: string; name: string } | null;
  pegawai?: { id: string; namaLengkap: string; nip: string } | null;
  periode?: { id: string; name: string; year: number } | null;
}

export interface LaporanBulananListFilters {
  scope?: 'TIM' | 'PEGAWAI';
  timId?: string;
  pegawaiId?: string;
  tahun?: number;
  bulan?: number;
  periodeKinerjaId?: string;
  page?: number;
  limit?: number;
}

export interface GenerateLaporanBulananPayload {
  scope: 'TIM' | 'PEGAWAI';
  timId?: string | null;
  pegawaiId?: string | null;
  tahun: number;
  bulan: number;
  periodeKinerjaId?: string | null;
  siklusPenugasanId?: string | null;
}

// Query keys
const laporanKeys = {
  all: ['laporan-bulanan'] as const,
  lists: () => [...laporanKeys.all, 'list'] as const,
  list: (filters: LaporanBulananListFilters) => [...laporanKeys.lists(), filters] as const,
  details: () => [...laporanKeys.all, 'detail'] as const,
  detail: (id: string) => [...laporanKeys.details(), id] as const,
};

/** Hook React Query: useLaporanBulananList. */
export function useLaporanBulananList(filters: LaporanBulananListFilters = {}) {
  return useQuery({
    queryKey: laporanKeys.list(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.scope) params.set('scope', filters.scope);
      if (filters.timId) params.set('timId', filters.timId);
      if (filters.pegawaiId) params.set('pegawaiId', filters.pegawaiId);
      if (filters.tahun) params.set('tahun', String(filters.tahun));
      if (filters.bulan) params.set('bulan', String(filters.bulan));
      if (filters.periodeKinerjaId) params.set('periodeKinerjaId', filters.periodeKinerjaId);
      if (filters.page) params.set('page', String(filters.page));
      if (filters.limit) params.set('limit', String(filters.limit));
      const res = await apiGet<LaporanBulananDTO[]>(`/laporan-bulanan?${params}`);
      return { data: res.data ?? [], total: res.total ?? 0 };
    },
  });
}

/** Hook React Query: useLaporanBulanan (detail). */
export function useLaporanBulanan(id: string | null | undefined) {
  return useQuery({
    queryKey: laporanKeys.detail(id ?? ''),
    queryFn: async () => {
      const res = await apiGet<LaporanBulananDTO>(`/laporan-bulanan/${id}`);
      return res.data ?? null;
    },
    enabled: !!id,
  });
}

/** Hook React Query: useGenerateLaporanBulanan. */
export function useGenerateLaporanBulanan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: GenerateLaporanBulananPayload) =>
      apiPost<LaporanBulananDTO>('/laporan-bulanan', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: laporanKeys.lists() });
      toast.success('Laporan berhasil di-generate');
    },
    onError: () => toast.error('Gagal generate laporan'),
  });
}

/** Hook React Query: useDeleteLaporanBulanan. */
export function useDeleteLaporanBulanan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/laporan-bulanan/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: laporanKeys.lists() });
      toast.success('Laporan berhasil dihapus');
    },
    onError: () => toast.error('Gagal menghapus laporan'),
  });
}
