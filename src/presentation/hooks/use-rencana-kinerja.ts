/**
 * React Query Hook: Rencana Kinerja Hierarchy
 *
 * Fetches the full hierarchy: IKU → Tim → RK Ketua → Proyek → RK Anggota
 */

import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/shared/lib/api-client";

// --- Types ---

export interface RKPegawai {
  id: string;
  namaLengkap: string;
  jabatan: string;
}

export interface RKAnggotaNode {
  id: string;
  code: string;
  name: string;
  status: string;
  description?: string | null;
  anggota: { pegawai: RKPegawai }[];
  _count: {
    aktivitas: number;
  };
}

export interface RKProyekNode {
  id: string;
  code: string;
  name: string;
  status: string;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  pic: RKPegawai;
  rkAnggota: RKAnggotaNode[];
  _count: {
    rkAnggota: number;
  };
}

export interface RKTimAnggota {
  id: string;
  isKetua: boolean;
  pegawai: RKPegawai;
}

export interface RKTimNode {
  id: string;
  name: string;
  anggota: RKTimAnggota[];
}

export interface RKKetuaNode {
  id: string;
  code: string;
  name: string;
  status: string;
  description?: string | null;
  tim: RKTimNode;
  proyek: RKProyekNode[];
  _count: {
    proyek: number;
  };
}

export interface RKIKUNode {
  id: string;
  code: string;
  name: string;
  target: number;
  description?: string | null;
  tim?: { id: string; name: string } | null;
  rkKetua: RKKetuaNode[];
  _count: {
    rkKetua: number;
  };
}

export interface RKHierarchyFilters {
  periodeId: string;
}

// --- Query Keys ---

const keys = {
  all: ["rencana-kinerja"] as const,
  lists: () => [...keys.all, "list"] as const,
  list: (filters: RKHierarchyFilters) => [...keys.lists(), filters] as const,
};

// --- Query Hook ---

/** Hook React Query: useRencanaKinerjaHierarchy. */
export function useRencanaKinerjaHierarchy(filters: RKHierarchyFilters) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () =>
      apiGet<RKIKUNode[]>("/rencana-kinerja", {
        periodeId: filters.periodeId,
      }),
    enabled: !!filters.periodeId,
  });
}
