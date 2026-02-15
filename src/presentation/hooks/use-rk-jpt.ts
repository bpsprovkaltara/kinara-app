import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

export interface RKJPT {
  id: string;
  pegawaiId: string;
  organizationId: string;
  periodeId: string;
  unitKerjaId: string;
  code: string;
  name: string;
  description?: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface RKJPTFilters {
  pegawaiId?: string;
  organizationId?: string;
  periodeId?: string;
  unitKerjaId?: string;
}

const rkjptKeys = {
  all: ["rk-jpt"] as const,
  lists: () => [...rkjptKeys.all, "list"] as const,
  list: (filters: RKJPTFilters) => [...rkjptKeys.lists(), filters] as const,
  details: () => [...rkjptKeys.all, "detail"] as const,
  detail: (id: string) => [...rkjptKeys.details(), id] as const,
};

export function useRKJPTList(filters: RKJPTFilters = {}) {
  return useQuery({
    queryKey: rkjptKeys.list(filters),
    queryFn: () => apiGet<RKJPT[]>("/rk-jpt", filters as Record<string, string>),
  });
}

export function useRKJPT(id: string) {
  return useQuery({
    queryKey: rkjptKeys.detail(id),
    queryFn: () => apiGet<RKJPT>(`/rk-jpt/${id}`),
    enabled: !!id,
  });
}

export function useCreateRKJPT() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<RKJPT>) => apiPost<RKJPT>("/rk-jpt", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rkjptKeys.lists() });
    },
  });
}

export function useUpdateRKJPT() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<RKJPT> & { id: string }) =>
      apiPatch<RKJPT>(`/rk-jpt/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: rkjptKeys.lists() });
      queryClient.invalidateQueries({ queryKey: rkjptKeys.detail(variables.id) });
    },
  });
}

export function useDeleteRKJPT() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/rk-jpt/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rkjptKeys.lists() });
    },
  });
}
