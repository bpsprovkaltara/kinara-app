/**
 * Modul: Hook: use-dashboard.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk dashboard.
 */

import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/shared/lib/api-client";

export interface DashboardMetrics {
  stats: {
    teamCount: number;
    ikuWithData: number;
    hasKetuaTasks: boolean;
    hasUnitTasks: boolean;
    totalIku: number;
    avgIkuProgress: string;
    totalProyek: number;
    proyekBerjalan: string;
    totalTask: string;
    taskPercentage: string;
    personalRkCount: number;
    personalTaskCount: number;
    personalTaskTotal: number;
    personalTaskPercentage: string;
    totalPegawai: number;
    activePegawai: number;
    activePegawaiPercentage: string;
    totalTim: number;
    involvedPegawai: number;
    unitPegawai: number;
    unitProyek: number;
    unitProyekBerjalan: string;
    unitTask: string;
    unitTaskPercentage: string;
    ketuaAnggota: number;
    ketuaRkAnggota: number;
    ketuaProyek: number;
    ketuaProyekBerjalan: string;
    ketuaTask: string;
    ketuaTaskPercentage: string;
  };
  overviewScores: Array<{ label: string; value: number; hasData: boolean; color: string }>;
  ikiJptProgress: Array<{
    id?: string;
    code: string;
    name: string;
    rkKetua: number;
    target: number;
    hasData: boolean;
    progress: number;
  }>;
  teams: Array<{
    id?: string;
    initials: string;
    name: string;
    members: number;
    role: string;
    avatars: string[];
    extra: number;
    bgColor: string;
  }>;
  recentTasks: Array<{
    id?: string;
    name: string;
    status: string;
    info: string;
  }>;
  projects: Array<{
    id: string;
    name: string;
    code: string;
    team: string;
    pic: string;
    status: string;
    progress: number;
    activitiesCount: number;
    deadline: string;
  }>;
  ikuAchievements: Array<{
    code: string;
    name: string;
    percentage: number;
    hasData: boolean;
  }>;
  heatmapData: Array<{
    iku: string;
    kuantitas: number;
    kualitas: number;
    waktu: number;
    biaya: number;
  }>;
  leaderboard: Array<{
    rank: number;
    name: string;
    team: string;
    rkCount: number;
    taskCompletion: string;
    achievement: number;
    status: string;
  }>;
}

/** Hook React Query: useDashboardMetrics. */
export function useDashboardMetrics() {
  return useQuery({
    queryKey: ["dashboard", "metrics"],
    queryFn: () => apiGet<DashboardMetrics>("/dashboard/metrics"),
  });
}
