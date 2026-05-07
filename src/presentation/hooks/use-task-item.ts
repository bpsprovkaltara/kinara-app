import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

interface TaskItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  status: string;
  rkAnggotaId: string;
  jenisTask?: string;
  jumlahTarget?: number;
  satuanTarget?: string;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: string;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
}

interface TaskItemFilters {
  rkAnggotaId?: string;
  status?: string;
}

const keys = {
  all: ["task-item"] as const,
  lists: () => [...keys.all, "list"] as const,
  list: (filters: TaskItemFilters) => [...keys.lists(), filters] as const,
  details: () => [...keys.all, "detail"] as const,
  detail: (id: string) => [...keys.details(), id] as const,
};

export function useTaskItemList(filters: TaskItemFilters = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () =>
      apiGet<TaskItem[]>("/task-item", filters as Record<string, string>),
    enabled: options.enabled,
  });
}

export function useTaskItem(id: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiGet<TaskItem>(`/task-item/${id}`),
    enabled: !!id && (options.enabled ?? true),
  });
}

export function useCreateTaskItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<TaskItem>) =>
      apiPost<TaskItem>("/task-item", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

export function useUpdateTaskItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<TaskItem> & { id: string }) =>
      apiPatch<TaskItem>(`/task-item/${id}`, data),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: keys.lists() });
      const previousQueries = queryClient.getQueriesData<{ data: TaskItem[] }>({ queryKey: keys.lists() });
      queryClient.setQueriesData<{ data: TaskItem[]; total?: number }>({ queryKey: keys.lists() }, (old) => {
        if (!old) return old;
        return {
          ...old,
          data: old.data?.map((t) => t.id === variables.id ? { ...t, ...variables } : t),
        };
      });
      return { previousQueries };
    },
    onError: (_err, _vars, context) => {
      context?.previousQueries.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
    onSettled: (_, __, v) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.detail(v.id) });
    },
  });
}

export function useBulkCreateTaskItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { tasks: Array<Partial<TaskItem> & { rkAnggotaId: string; name: string }> }) =>
      apiPost<TaskItem[]>("/task-item/bulk", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

export function useBulkUpdateTaskItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { ids: string[]; status?: string; action: "UPDATE_STATUS" | "DELETE" }) =>
      apiPost<{ success: boolean; message: string }>("/task-item/bulk-update", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

export function useDeleteTaskItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/task-item/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}
