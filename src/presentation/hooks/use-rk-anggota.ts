import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

interface RKAnggota {
  id: string;
  code: string;
  name: string;
  description?: string;
  status: string;
  proyekId: string;
  pegawaiId: string;
  pegawai?: {
    id: string;
    namaLengkap: string;
    nip?: string;
    jabatan?: string;
  };
  createdAt: string;
  updatedAt: string;
}

interface RKAnggotaFilters {
  proyekId?: string;
  pegawaiId?: string;
}

const keys = {
  all: ["rk-anggota"] as const,
  lists: () => [...keys.all, "list"] as const,
  list: (filters: RKAnggotaFilters) => [...keys.lists(), filters] as const,
  details: () => [...keys.all, "detail"] as const,
  detail: (id: string) => [...keys.details(), id] as const,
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

export function useCreateRKAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<RKAnggota>) => apiPost<RKAnggota>("/rk-anggota", data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: keys.lists() }); },
  });
}

export function useUpdateRKAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<RKAnggota> & { id: string }) => apiPatch<RKAnggota>(`/rk-anggota/${id}`, data),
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
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: keys.lists() }); },
  });
}
