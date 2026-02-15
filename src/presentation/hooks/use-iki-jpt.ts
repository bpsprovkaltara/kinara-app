import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

export interface IKIJPT {
  id: string;
  rkJptId: string;
  timId?: string;
  organizationId: string;
  periodeId: string;
  code: string;
  name: string;
  description?: string;
  target: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

interface IKIJPTFilters {
  rkJptId?: string;
  organizationId?: string;
  periodeId?: string;
}

const ikiJptKeys = {
  all: ["iki-jpt"] as const,
  lists: () => [...ikiJptKeys.all, "list"] as const,
  list: (filters: IKIJPTFilters) => [...ikiJptKeys.lists(), filters] as const,
  details: () => [...ikiJptKeys.all, "detail"] as const,
  detail: (id: string) => [...ikiJptKeys.details(), id] as const,
};

export function useIKIJPTList(filters: IKIJPTFilters = {}) {
  return useQuery({
    queryKey: ikiJptKeys.list(filters),
    queryFn: () => apiGet<IKIJPT[]>("/iki-jpt", filters as Record<string, string>),
  });
}

export function useIKIJPT(id: string) {
  return useQuery({
    queryKey: ikiJptKeys.detail(id),
    queryFn: () => apiGet<IKIJPT>(`/iki-jpt/${id}`),
    enabled: !!id,
  });
}

export function useCreateIKIJPT() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<IKIJPT>) => apiPost<IKIJPT>("/iki-jpt", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ikiJptKeys.lists() });
    },
  });
}

export function useUpdateIKIJPT() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<IKIJPT> & { id: string }) =>
      apiPatch<IKIJPT>(`/iki-jpt/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ikiJptKeys.lists() });
      queryClient.invalidateQueries({ queryKey: ikiJptKeys.detail(variables.id) });
    },
  });
}

export function useDeleteIKIJPT() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/iki-jpt/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ikiJptKeys.lists() });
    },
  });
}
