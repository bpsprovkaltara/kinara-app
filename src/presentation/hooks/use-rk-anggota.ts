import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

interface AnggotaSummary {
  id: string;
  pegawaiId: string;
  pegawai?: { id: string; namaLengkap: string; nip?: string };
}

interface RKAnggota {
  id: string;
  code: string;
  name: string;
  description?: string;
  status: string;
  proyekId: string;
  anggota?: AnggotaSummary[];
  createdAt: string;
  updatedAt: string;
}

interface RKAnggotaFilters {
  proyekId?: string;
  /** Filter RKA yang anggotanya mengandung pegawai ini */
  pegawaiId?: string;
}

const keys = {
  all: ["rk-anggota"] as const,
  lists: () => [...keys.all, "list"] as const,
  list: (filters: RKAnggotaFilters) => [...keys.lists(), filters] as const,
  details: () => [...keys.all, "detail"] as const,
  detail: (id: string) => [...keys.details(), id] as const,
  anggota: (id: string) => [...keys.all, "anggota", id] as const,
};

export function useRKAnggotaList(filters: RKAnggotaFilters = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () => apiGet<RKAnggota[]>("/rk-anggota", filters as Record<string, string>),
    enabled: options.enabled,
  });
}

export function useRKAnggota(id: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiGet<RKAnggota>(`/rk-anggota/${id}`),
    enabled: !!id && (options.enabled ?? true),
  });
}

interface CreateRKAnggotaInput {
  proyekId: string;
  pegawaiIds: string[];
  code?: string;
  name: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export function useCreateRKAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateRKAnggotaInput) => apiPost<RKAnggota>("/rk-anggota", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

export function useUpdateRKAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<RKAnggota> & { id: string }) =>
      apiPatch<RKAnggota>(`/rk-anggota/${id}`, data),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.detail(v.id) });
    },
  });
}

export function useDeleteRKAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/rk-anggota/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

// --- Anggota M2M ---

export function useAnggotaRKAnggotaList(rkAnggotaId: string) {
  return useQuery({
    queryKey: keys.anggota(rkAnggotaId),
    queryFn: () => apiGet<AnggotaSummary[]>(`/rk-anggota/${rkAnggotaId}/anggota`),
    enabled: !!rkAnggotaId,
  });
}

export function useAddAnggotaRKAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      rkAnggotaId,
      pegawaiIds,
    }: {
      rkAnggotaId: string;
      pegawaiIds: string[];
    }) =>
      apiPost<AnggotaSummary[]>(`/rk-anggota/${rkAnggotaId}/anggota`, { pegawaiIds }),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.anggota(v.rkAnggotaId) });
      queryClient.invalidateQueries({ queryKey: keys.detail(v.rkAnggotaId) });
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

export function useRemoveAnggotaRKAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      rkAnggotaId,
      pegawaiId,
    }: {
      rkAnggotaId: string;
      pegawaiId: string;
    }) => apiDelete(`/rk-anggota/${rkAnggotaId}/anggota/${pegawaiId}`),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.anggota(v.rkAnggotaId) });
      queryClient.invalidateQueries({ queryKey: keys.detail(v.rkAnggotaId) });
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}
