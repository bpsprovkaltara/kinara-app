"use client";

/**
 * Komponen: TaskStatsCards
 * Tanggung jawab: Menampilkan 4 kartu ringkasan statistik aktivitas
 * (To Do, In Progress, Selesai, Blocked). Murni presentational — semua nilai
 * diterima via props dari TaskPage.
 */

import { Activity, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";

export interface TaskStats {
  todo: number;
  inProgress: number;
  done: number;
  blocked: number;
}

export interface TaskStatsCardsProps {
  stats: TaskStats;
}

/**
 * Menampilkan grid 4 kartu statistik aktivitas berdasarkan status.
 */
export function TaskStatsCards({ stats }: TaskStatsCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        title="To Do"
        value={stats.todo}
        icon={Clock}
        iconColor="text-muted-foreground"
        iconBgColor="bg-muted/50"
      />
      <StatCard
        title="In Progress"
        value={stats.inProgress}
        icon={Activity}
        iconColor="text-info"
        iconBgColor="bg-info-bg"
      />
      <StatCard
        title="Selesai"
        value={stats.done}
        icon={CheckCircle2}
        iconColor="text-success"
        iconBgColor="bg-success-bg"
      />
      <StatCard
        title="Blocked"
        value={stats.blocked}
        icon={AlertCircle}
        iconColor="text-destructive"
        iconBgColor="bg-destructive/10"
      />
    </div>
  );
}
