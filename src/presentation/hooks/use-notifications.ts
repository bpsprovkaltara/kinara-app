/**
 * Modul: Hook: use-notifications.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk notifications.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPatch, ApiResponse } from "@/shared/lib/api-client";

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  isRead: boolean;
  link?: string | null;
  createdAt: string;
}

/** Hook React Query: useNotificationsList. */
export function useNotificationsList() {
  return useQuery<ApiResponse<Notification[]>>({
    queryKey: ["notifications"],
    queryFn: () => apiGet<Notification[]>("/notifications"),
    refetchInterval: 15000, 
  });
}

/** Hook React Query: useMarkNotificationRead. */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiPatch<{ success: boolean }>(`/notifications/${id}/read`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

/** Hook React Query: useMarkAllNotificationsRead. */
export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      apiPatch<{ success: boolean }>("/notifications", {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}
