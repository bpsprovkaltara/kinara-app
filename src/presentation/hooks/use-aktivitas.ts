/**
 * Modul: Hook: use-aktivitas.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk aktivitas.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";
import type { StatusTautan } from "@/core/services/aktivitas-status-tautan";
import type { KipappDeliverySummary, KipappTriwulan } from "@/core/services/kipapp-kirim";

export interface Aktivitas {
  id: string;
  rkAnggotaId: string | null;
  pegawaiId?: string | null;
  statusTautan?: StatusTautan;
  code: string;
  name: string;
  description?: string;
  status: string;
  origin?: string;
  approvalStatus?: string | null;
  siklusId?: string | null;
  kategoriPekerjaanId?: string | null;
  tipePeriode?: string;
  output?: string | null;
  jumlahTarget?: number | null;
  satuanTarget?: string | null;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  rentangNilai?: string | null;
  dinilaiById?: string | null;
  dinilaiAt?: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  kipappDelivery?: KipappDeliverySummary | null;
}

export type LampiranStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface AktivitasLampiran {
  id: string;
  aktivitasId: string;
  jenis: string;
  judul: string;
  url?: string | null;
  filePath?: string | null;
  originalFileName?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  storage?: "LOCAL" | "LINK" | "GDRIVE";
  status: LampiranStatus;
  /** Dihitung server untuk pengguna saat ini; hanya ada pada daftar bukti. */
  canDelete?: boolean;
  catatanRevisi?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAktivitasLampiranInput {
  jenis: string;
  judul: string;
  url?: string;
  filePath?: string;
  originalFileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  /** GDRIVE memindah berkas ke Google Drive pegawai; tanpa nilai disimpan di Kinara. */
  storage?: "LOCAL" | "GDRIVE";
}

interface AktivitasFilters {
  rkAnggotaId?: string;
  kegiatanId?: string;
  pegawaiId?: string;
  /** Keadaan tautan (dipisah koma); kosong = default server (tanpa BELUM_TERTAUT). */
  statusTautan?: string;
  timId?: string;
  siklusId?: string;
  status?: string;
  search?: string;
  /** Minta jumlah per status di seluruh hasil filter (`statusCounts`). */
  includeStatusCounts?: boolean;
  page?: number;
  limit?: number;
}

const keys = {
  all: ["aktivitas"] as const,
  lists: () => [...keys.all, "list"] as const,
  list: (filters: AktivitasFilters) => [...keys.lists(), filters] as const,
  details: () => [...keys.all, "detail"] as const,
  detail: (id: string) => [...keys.details(), id] as const,
};

/** Hook React Query: useAktivitasList. */
export function useAktivitasList(
  filters: AktivitasFilters = {},
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () =>
      apiGet<Aktivitas[]>("/aktivitas", filters as Record<string, any>),
    enabled: options.enabled,
  });
}

/** Hook React Query: useAktivitas. */
export function useAktivitas(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiGet<Aktivitas>(`/aktivitas/${id}`),
    enabled: !!id,
  });
}

/** Hook React Query: useCreateAktivitas. */
export function useCreateAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    // RK/pemilik boleh kosong: aktivitas belum tertaut (M2).
    mutationFn: async (
      { rkSkp, ...data }: Partial<Omit<Aktivitas, "rkAnggotaId">> & {
        rkAnggotaId?: string | null;
        kegiatanId?: string | null;
        pegawaiId?: string | null;
        rkSkp?: KipappTriwulan & { rkSkpId: string };
      },
    ) => {
      const result = await apiPost<Aktivitas>("/aktivitas", data);
      if (rkSkp && result.data) {
        try {
          await apiPatch(`/aktivitas/${result.data.id}/rk-skp`, rkSkp);
          return { ...result, data: { ...result.data, statusTautan: "TERTAUT_RK_SKP" as const } };
        } catch {
          // POST sudah berhasil. Mengulangnya akan menggandakan aktivitas.
          toast.warning("Aktivitas tersimpan, tetapi RK belum tertaut. Pilih RK di Isian kirim.");
        }
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

/** Hook React Query: useUpdateAktivitas. */
export function useUpdateAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<Aktivitas> & { id: string }) =>
      apiPatch<Aktivitas>(`/aktivitas/${id}`, data),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.detail(v.id) });
    },
  });
}

/** Hook React Query: useDeleteAktivitas. */
export function useDeleteAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/aktivitas/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

/** Hook React Query: useProposeAktivitas. */
export function useProposeAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiPost<Aktivitas>('/aktivitas/propose', data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: pemilik menempelkan catatan belum tertaut ke RK-nya. */
export function useTautkanAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, rkAnggotaId }: { id: string; rkAnggotaId: string }) =>
      apiPost<Aktivitas>(`/aktivitas/${id}/tautkan`, { rkAnggotaId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Gagal menempelkan catatan');
    },
  });
}

/** Hook React Query: useSubmitAktivitasReview. */
export function useSubmitAktivitasReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiPost(`/aktivitas/${id}/submit-review`, {}),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.detail(id) });
    },
  });
}

/** Hook React Query: useAktivitasLampiran. */
export function useAktivitasLampiran(aktivitasId: string) {
  return useQuery({
    queryKey: ["aktivitas-lampiran", aktivitasId],
    queryFn: () =>
      apiGet<AktivitasLampiran[]>(`/aktivitas/${aktivitasId}/lampiran`),
    enabled: !!aktivitasId,
  });
}

/** Hook React Query: useApproveAktivitasProposal. */
export function useApproveAktivitasProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, siklusId }: { id: string; siklusId?: string }) =>
      apiPost<Aktivitas>(`/aktivitas/${id}/approve-proposal`, { siklusId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: useRejectAktivitasProposal. */
export function useRejectAktivitasProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, rejectionReason }: { id: string; rejectionReason: string }) =>
      apiPost(`/aktivitas/${id}/reject-proposal`, { rejectionReason }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: useVerifyAktivitas. */
export function useVerifyAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      rentangNilai,
    }: {
      id: string;
      rentangNilai?: string;
    }) => apiPost<Aktivitas>(`/aktivitas/${id}/verify`, { rentangNilai }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: ["aktivitas-lampiran", id] });
      queryClient.invalidateQueries({ queryKey: keys.detail(id) });
    },
  });
}

function invalidateLampiranQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  aktivitasId: string,
) {
  queryClient.invalidateQueries({ queryKey: ["aktivitas-lampiran", aktivitasId] });
  queryClient.invalidateQueries({ queryKey: keys.lists() });
  queryClient.invalidateQueries({ queryKey: keys.detail(aktivitasId) });
}

/** Hook React Query: useCreateAktivitasLampiran. */
export function useCreateAktivitasLampiran(aktivitasId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateAktivitasLampiranInput) =>
      apiPost<AktivitasLampiran>(`/aktivitas/${aktivitasId}/lampiran`, data),
    onSuccess: () => invalidateLampiranQueries(queryClient, aktivitasId),
  });
}

/** Hook React Query: useApproveAktivitasLampiran. */
export function useApproveAktivitasLampiran(aktivitasId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (lampiranId: string) =>
      apiPost<AktivitasLampiran>(
        `/aktivitas/${aktivitasId}/lampiran/${lampiranId}/approve`,
        {},
      ),
    onSuccess: () => invalidateLampiranQueries(queryClient, aktivitasId),
  });
}

/** Hook React Query: useDeleteAktivitasLampiran. */
export function useDeleteAktivitasLampiran(aktivitasId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (lampiranId: string) =>
      apiDelete<{ fileLeftBehind: boolean }>(`/aktivitas/${aktivitasId}/lampiran/${lampiranId}`),
    // Juga saat ditolak: status bukti di layar bisa sudah usang.
    onSettled: () => invalidateLampiranQueries(queryClient, aktivitasId),
  });
}

/** Tipe payload per-tugas untuk bulk delegasi. */
export interface BulkDelegasiTask {
  rkAnggotaId?: string;
  pegawaiId?: string;
  kegiatanId?: string | null;
  siklusId?: string | null;
  kategoriPekerjaanId?: string | null;
  name: string;
  description?: string;
  status?: string;
  output?: string;
  jumlahTarget?: number;
  satuanTarget?: string;
  startDate?: string;
  dueDate?: string;
  sortOrder?: number;
}

/**
 * Hook React Query: useBulkCreateAktivitas.
 * Mutasi POST /aktivitas/bulk — delegasi banyak tugas sekaligus dari ketua ke anggota.
 * Invalidasi daftar aktivitas setelah berhasil.
 */
export function useBulkCreateAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tasks: BulkDelegasiTask[]) =>
      apiPost<Aktivitas[]>('/aktivitas/bulk', { tasks }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      toast.success('Tugas berhasil didelegasikan');
    },
    onError: () => toast.error('Gagal mendelegasikan tugas'),
  });
}

/** Hook React Query: useRejectAktivitasLampiran. */
export function useRejectAktivitasLampiran(aktivitasId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      lampiranId,
      catatanRevisi,
    }: {
      lampiranId: string;
      catatanRevisi: string;
    }) =>
      apiPost<AktivitasLampiran>(
        `/aktivitas/${aktivitasId}/lampiran/${lampiranId}/reject`,
        { catatanRevisi },
      ),
    onSuccess: () => invalidateLampiranQueries(queryClient, aktivitasId),
  });
}
