import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

interface TaskItem {
  id: string;
  code: string;
  name: string;
  status: string;
  rkAnggotaId: string;
  bobot?: number;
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

export function useTaskItemList(filters: TaskItemFilters = {}) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () =>
      apiGet<TaskItem[]>("/task-item", filters as Record<string, string>),
  });
}

export function useTaskItem(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiGet<TaskItem>(`/task-item/${id}`),
    enabled: !!id,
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
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.detail(v.id) });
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
