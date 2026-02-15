import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

interface IKIAnggota {
  id: string;
  code: string;
  name: string;
  bobot: number;
  rkAnggotaId: string;
  createdAt: string;
  updatedAt: string;
}

interface IKIAnggotaFilters {
  rkAnggotaId?: string;
}

const keys = {
  all: ["iki-anggota"] as const,
  lists: () => [...keys.all, "list"] as const,
  list: (filters: IKIAnggotaFilters) => [...keys.lists(), filters] as const,
  details: () => [...keys.all, "detail"] as const,
  detail: (id: string) => [...keys.details(), id] as const,
};

export function useIKIAnggotaList(filters: IKIAnggotaFilters = {}) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () => apiGet<IKIAnggota[]>("/iki-anggota", filters as Record<string, string>),
  });
}

export function useIKIAnggota(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiGet<IKIAnggota>(`/iki-anggota/${id}`),
    enabled: !!id,
  });
}

export function useCreateIKIAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<IKIAnggota>) => apiPost<IKIAnggota>("/iki-anggota", data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: keys.lists() }); },
  });
}

export function useUpdateIKIAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<IKIAnggota> & { id: string }) => apiPatch<IKIAnggota>(`/iki-anggota/${id}`, data),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.detail(v.id) });
    },
  });
}

export function useDeleteIKIAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/iki-anggota/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: keys.lists() }); },
  });
}
