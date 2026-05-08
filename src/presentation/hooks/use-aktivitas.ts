import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

interface Aktivitas {
  id: string;
  kegiatanRKAnggotaId: string;
  code: string;
  name: string;
  description?: string;
  status: string;
  jenisAktivitas?: string | null;
  jumlahTarget?: number | null;
  satuanTarget?: string | null;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

interface AktivitasFilters {
  kegiatanRKAnggotaId?: string;
  rkAnggotaId?: string;
  kegiatanId?: string;
  status?: string;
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

export function useAktivitasList(filters: AktivitasFilters = {}) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () =>
      apiGet<Aktivitas[]>("/aktivitas", filters as Record<string, any>),
  });
}

export function useAktivitas(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiGet<Aktivitas>(`/aktivitas/${id}`),
    enabled: !!id,
  });
}

export function useCreateAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Aktivitas>) =>
      apiPost<Aktivitas>("/aktivitas", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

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

export function useDeleteAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/aktivitas/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}
