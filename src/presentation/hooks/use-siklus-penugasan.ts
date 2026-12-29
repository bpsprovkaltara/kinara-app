/**
 * Modul: Hook: use-siklus-penugasan.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk siklus penugasan.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiGet, apiPost } from '@/shared/lib/api-client';
import type { QueryClient } from '@tanstack/react-query';

export interface SiklusPenugasanDTO {
  id: string;
  timId: string;
  jenis: string;
  startDate: string;
  endDate: string;
  status: string;
  releaseDeadline?: string | null;
  scheduledReleaseAt?: string | null;
  releasedAt?: string | null;
}

function invalidateSiklusPenugasanForTim(qc: QueryClient, timId?: string | null) {
  if (!timId) {
    qc.invalidateQueries({ queryKey: ['siklus-penugasan'] });
    return;
  }

  qc.invalidateQueries({
    predicate: (query) => {
      const key = query.queryKey;
      if (key[0] !== 'siklus-penugasan') return false;
      if (key[1] === timId) return true;
      return key[1] === 'batch' && Array.isArray(key[2]) && key[2].includes(timId);
    },
  });
}

/** Hook React Query: useSiklusPenugasan. */
export function useSiklusPenugasan(
  timId?: string,
  jenis?: string,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: ['siklus-penugasan', timId, jenis],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (timId) params.set('timId', timId);
      if (jenis) params.set('jenis', jenis);
      const res = await apiGet<SiklusPenugasanDTO[]>(
        `/siklus-penugasan?${params}`,
      );
      return { data: res.data ?? [], total: res.total ?? 0 };
    },
    enabled: !!timId && (options.enabled ?? true),
  });
}

/** Hook React Query: useSiklusPenugasanBatch. */
export function useSiklusPenugasanBatch(
  timIds: string[],
  jenis?: string,
  options: { enabled?: boolean } = {},
) {
  const uniqueTimIds = [...new Set(timIds)].sort();
  return useQuery({
    queryKey: ['siklus-penugasan', 'batch', uniqueTimIds, jenis],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (uniqueTimIds.length > 0) params.set('timIds', uniqueTimIds.join(','));
      if (jenis) params.set('jenis', jenis);
      const res = await apiGet<SiklusPenugasanDTO[]>(
        `/siklus-penugasan?${params}`,
      );
      return { data: res.data ?? [], total: res.total ?? 0 };
    },
    enabled: uniqueTimIds.length > 0 && (options.enabled ?? true),
  });
}

/** Hook React Query: useReleaseSiklus. */
export function useReleaseSiklus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (siklusId: string) =>
      apiPost<SiklusPenugasanDTO>(`/siklus-penugasan/${siklusId}/release`, {}),
    onSuccess: (res) => {
      invalidateSiklusPenugasanForTim(qc, res.data?.timId);
      toast.success('Siklus berhasil dirilis');
    },
    onError: () => toast.error('Gagal merilis siklus'),
  });
}

/** Hook React Query: useCreateSiklus. */
export function useCreateSiklus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      timId: string;
      periodeKinerjaId?: string | null;
      jenis: 'MINGGUAN' | 'BULANAN';
      startDate: string;
      endDate: string;
      releaseDeadline?: string | null;
    }) => apiPost<SiklusPenugasanDTO>('/siklus-penugasan', data),
    onSuccess: (_res, variables) => {
      invalidateSiklusPenugasanForTim(qc, variables.timId);
      toast.success('Siklus berhasil dibuat');
    },
    onError: () => toast.error('Gagal membuat siklus'),
  });
}

/** Hook React Query: useCloseSiklus. */
export function useCloseSiklus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ siklusId, catatanPenutupan }: { siklusId: string; catatanPenutupan?: string }) =>
      apiPost<SiklusPenugasanDTO>(`/siklus-penugasan/${siklusId}/close`, {
        catatanPenutupan,
      }),
    onSuccess: (res) => {
      invalidateSiklusPenugasanForTim(qc, res.data?.timId);
      toast.success('Siklus berhasil ditutup');
    },
    onError: () => toast.error('Gagal menutup siklus'),
  });
}

/** Hook React Query: useScheduleReleaseSiklus. */
export function useScheduleReleaseSiklus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      siklusId,
      scheduledReleaseAt,
    }: {
      siklusId: string;
      /** ISO date-time string jadwal rilis */
      scheduledReleaseAt: string;
    }) =>
      apiPost<SiklusPenugasanDTO>(`/siklus-penugasan/${siklusId}/schedule-release`, {
        scheduledReleaseAt,
      }),
    onSuccess: (res) => {
      invalidateSiklusPenugasanForTim(qc, res.data?.timId);
      toast.success('Jadwal rilis tersimpan');
    },
    onError: () => toast.error('Gagal menjadwalkan rilis'),
  });
}

/**
 * Hook React Query: useEnsureWeeklySiklus.
 * Memastikan siklus mingguan minggu ini/depan ada dan dirilis (dibuat di server
 * bila belum ada), lalu mengembalikan siklusnya. Tanpa toast sukses: dipanggil
 * diam-diam oleh form delegasi sebelum tugas disimpan.
 */
export function useEnsureWeeklySiklus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { timId: string; minggu: 'INI' | 'DEPAN' }) =>
      apiPost<SiklusPenugasanDTO & { created: boolean; closedCount: number }>(
        '/siklus-penugasan/ensure-weekly',
        data,
      ),
    onSuccess: (_res, variables) => {
      invalidateSiklusPenugasanForTim(qc, variables.timId);
    },
  });
}
