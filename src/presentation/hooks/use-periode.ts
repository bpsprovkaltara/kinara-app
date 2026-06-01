/**
 * React Query Hooks: PeriodeKinerja
 *
 * Custom hooks for PeriodeKinerja data fetching.
 */

import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/shared/lib/api-client";

// Types
export interface PeriodeKinerjaData {
  id: string;
  name: string;
  year: number;
  jenis: "TAHUNAN" | "BULANAN";
  status: "DRAFT" | "AKTIF" | "PENILAIAN" | "SELESAI" | "LOCKED";
  isActive: boolean;
  startDate: string;
  endDate: string;
  createdAt: string;
  updatedAt: string;
}

export type PeriodeKinerja = PeriodeKinerjaData;

export interface PeriodeFilters {
  isActive?: boolean;
}

export interface PeriodeListResponse {
  data: PeriodeKinerjaData[];
  total: number;
}

// Query Keys
const periodeKeys = {
  all: ["periode"] as const,
  lists: () => [...periodeKeys.all, "list"] as const,
  list: (filters: PeriodeFilters) => [...periodeKeys.lists(), filters] as const,
  details: () => [...periodeKeys.all, "detail"] as const,
  detail: (id: string) => [...periodeKeys.details(), id] as const,
};

// Query Hooks
/** Hook React Query: usePeriodeList. */
export function usePeriodeList(filters: PeriodeFilters = {}) {
  return useQuery({
    queryKey: periodeKeys.list(filters),
    queryFn: () => {
      const params: Record<string, string> = {};
      if (filters.isActive !== undefined)
        params.isActive = String(filters.isActive);
      return apiGet<PeriodeKinerjaData[]>("/periode", params);
    },
  });
}

/** Hook React Query: usePeriode. */
export function usePeriode(id: string) {
  return useQuery({
    queryKey: periodeKeys.detail(id),
    queryFn: () => apiGet<PeriodeKinerjaData>(`/periode/${id}`),
    enabled: !!id,
  });
}

// Helper hook to get active period
/** Hook React Query: useActivePeriode. */
export function useActivePeriode() {
  return usePeriodeList({
    isActive: true,
  });
}
