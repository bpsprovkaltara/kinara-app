"use client";


/**
 * Modul: Komponen: dashboard-sections.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState, useMemo } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { Card, CardContent } from "@/presentation/components/registry-ui/card";
import { ProgressBar } from "@/presentation/components/shared/progress-bar";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Button } from "@/presentation/components/registry-ui/button";
import { useDashboardMetrics } from "@/presentation/hooks/use-dashboard";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import { getHeatColor, taskStatusStyles } from "./dashboard-data";

const EMPTY_LIST: [] = [];

// ── Circular Progress ──────────────────────────────────────────────────────────

/** Komponen: CircularProgress. */
export function CircularProgress({
  value,
  label,
  color,
}: {
  value: number;
  label: string;
  color: string;
}) {
  const circumference = 2 * Math.PI * 38;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-20 h-20">
        <svg className="w-20 h-20 -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="38" fill="none" strokeWidth="7" className="stroke-warm-200" />
          <circle
            cx="50"
            cy="50"
            r="38"
            fill="none"
            strokeWidth="7"
            strokeLinecap="round"
            className={color}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-lg font-bold text-navy-900">
          {value}%
        </span>
      </div>
      <p className="text-xs font-medium text-navy-500 text-center">{label}</p>
    </div>
  );
}

// ── Ringkasan Capaian (circular progress cards) ────────────────────────────────

/** Komponen: RingkasanCapaianSection. */
export function RingkasanCapaianSection() {
  const { data, isLoading } = useDashboardMetrics();

  if (isLoading) {
    return (
      <Card className="border-warm-200 p-8 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
      </Card>
    );
  }

  const scores = data?.data?.overviewScores || [];

  return (
    <Card className="border-warm-200">
      <CardContent className="p-6">
        <h3 className="text-base font-semibold text-navy-900 mb-6 text-center">
          Ringkasan Capaian
        </h3>
        <div className="flex items-center justify-center gap-8 sm:gap-12 flex-wrap">
          {scores.map((s) => (
            <CircularProgress key={s.label} value={s.value} label={s.label} color={s.color} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Capaian IKI JPT (progress list) ───────────────────────────────────────────

/** Komponen: IkiJptProgressSection. */
export function IkiJptProgressSection() {
  const { data, isLoading } = useDashboardMetrics();
  const { data: session } = useSession();

  const role = session?.user?.pegawai?.role;
  const canSeeAll = role === "PPK" || role === "ADMIN_HR";

  if (isLoading) {
    return (
      <Card className="border-warm-200 p-8 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
      </Card>
    );
  }

  const ikiProgress = data?.data?.ikiJptProgress || [];

  return (
    <Card className="border-warm-200">
      <div className="flex items-center justify-between px-6 py-4 border-b border-warm-100">
        <div>
          <h2 className="text-base font-semibold text-navy-900">Capaian IKI JPT</h2>
          <p className="text-sm text-navy-500 mt-0.5">Progress per indikator kinerja individu JPT</p>
        </div>
        {canSeeAll && (
          <Link
            href="/iku"
            className="text-sm text-navy-600 hover:text-navy-800 font-medium transition-colors"
          >
            Lihat semua
          </Link>
        )}
      </div>
      <div className="divide-y divide-warm-100">
        {ikiProgress.map((iku) => (
          <div key={iku.id || iku.code} className="px-6 py-4 hover:bg-warm-50/50 transition-colors">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3 min-w-0">
                <span className="shrink-0 h-8 px-3 rounded-lg bg-navy-800 text-white text-xs font-bold flex items-center justify-center whitespace-nowrap">
                  {iku.code}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-navy-900 truncate" title={iku.name}>{iku.name}</p>
                  <p className="text-xs text-navy-400 mt-0.5">
                    {iku.rkKetua} RK Ketua &middot; Target {iku.target}%
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 text-sm font-semibold ml-4 ${
                  iku.progress >= 80
                    ? "text-emerald-600"
                    : iku.progress >= 50
                    ? "text-amber-600"
                    : "text-red-600"
                }`}
              >
                {iku.progress}%
              </span>
            </div>
            <ProgressBar value={iku.progress} showLabel={false} size="sm" />
          </div>
        ))}
      </div>
    </Card>
  );
}

// ── Tim Saya ──────────────────────────────────────────────────────────────────

/** Komponen: TimSayaSection. */
export function TimSayaSection({ count }: { count?: number }) {
  const { data, isLoading } = useDashboardMetrics();

  if (isLoading) {
    return (
      <Card className="border-warm-200 p-8 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
      </Card>
    );
  }

  const teams = data?.data?.teams || [];
  const displayCount = count !== undefined ? count : teams.length;

  return (
    <Card className="border-warm-200">
      <div className="flex items-center justify-between px-5 py-4 border-b border-warm-100">
        <h2 className="text-base font-semibold text-navy-900">Tim Saya</h2>
        <span className="text-xs text-navy-400 font-medium">{displayCount} tim</span>
      </div>
      <div className="divide-y divide-warm-100">
        {teams.map((team) => (
          <div key={team.id || team.name} className="px-5 py-3.5 hover:bg-warm-50/50 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`w-8 h-8 rounded-lg ${team.bgColor} flex items-center justify-center text-xs font-bold text-white`}
                >
                  {team.initials}
                </div>
                <div>
                  <p className="text-sm font-medium text-navy-900">{team.name}</p>
                  <p className="text-xs text-navy-400">
                    {team.members} anggota &middot; {team.role}
                  </p>
                </div>
              </div>
              <div className="flex -space-x-1.5">
                {team.avatars.map((name) => (
                  <div key={`${team.id || team.name}-${name}`} className="ring-2 ring-white rounded-full">
                    <AvatarInitials name={name} size="sm" />
                  </div>
                ))}
                {team.extra > 0 && (
                  <div className="w-7 h-7 rounded-full bg-navy-100 ring-2 ring-white text-[10px] font-medium text-navy-600 flex items-center justify-center">
                    +{team.extra}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

// ── Task Terbaru ──────────────────────────────────────────────────────────────

/** Komponen: TaskTerbaruSection. */
export function TaskTerbaruSection() {
  const { data, isLoading } = useDashboardMetrics();

  if (isLoading) {
    return (
      <Card className="border-warm-200 p-8 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
      </Card>
    );
  }

  const recentTasks = data?.data?.recentTasks || [];

  return (
    <Card className="border-warm-200">
      <div className="flex items-center justify-between px-5 py-4 border-b border-warm-100">
        <h2 className="text-base font-semibold text-navy-900">Task Terbaru</h2>
        <Link
          href="/task"
          className="text-sm text-navy-600 hover:text-navy-800 font-medium transition-colors"
        >
          Semua
        </Link>
      </div>
      <div className="divide-y divide-warm-100">
        {recentTasks.map((task) => {
          // Status di luar peta (mis. enum baru) jatuh ke gaya TODO, bukan crash.
          const style = taskStatusStyles[task.status] ?? taskStatusStyles.TODO;
          return (
            <div key={task.id || task.name} className="px-5 py-3.5 hover:bg-warm-50/50 transition-colors">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 w-5 h-5 rounded border-2 ${style.border} flex items-center justify-center shrink-0`}
                >
                  {style.done && (
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path
                        d="M2 5l2 2 4-4"
                        stroke="white"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        />
                    </svg>
                  )}
                  {style.dot && <div className="w-2 h-2 rounded-full bg-red-500" />}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm text-navy-900 ${
                      style.done ? "line-through decoration-navy-300" : ""
                    }`}
                  >
                    {task.name}
                  </p>
                  <p className="text-xs text-navy-400 mt-0.5">
                    {task.info}
                    {task.status === "IN_PROGRESS" && (
                      <span className="text-amber-600 font-medium"> &middot; In Progress</span>
                    )}
                    {task.status === "TODO" && (
                      <span className="text-navy-500"> &middot; Todo</span>
                    )}
                    {task.status === "BLOCKED" && (
                      <span className="text-red-500 font-medium"> &middot; Blocked</span>
                    )}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// ── Capaian per IKI JPT (bar chart) ──────────────────────────────────────────

/** Komponen: CapaianIkiBarSection. */
export function CapaianIkiBarSection() {
  const { data, isLoading } = useDashboardMetrics();

  if (isLoading) {
    return (
      <Card className="border-warm-200 p-8 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
      </Card>
    );
  }

  const achievements = data?.data?.ikuAchievements || [];

  return (
    <Card className="border-warm-200">
      <CardContent className="p-6">
        <h3 className="text-base font-semibold text-navy-900 mb-4">Capaian per IKI JPT</h3>
        <div className="space-y-3">
          {achievements.map((iku) => (
            <div key={iku.code}>
              <div className="flex items-center justify-between mb-1">
                <span
                  className="text-xs font-medium text-navy-700 truncate max-w-[450px]"
                  title={iku.code ? `${iku.code} - ${iku.name}` : iku.name}
                >
                  {iku.code ? `${iku.code} - ` : ""}{iku.name}
                </span>
                <span
                  className={cn(
                    "text-xs font-semibold",
                    iku.percentage >= 80
                      ? "text-emerald-600"
                      : iku.percentage >= 50
                      ? "text-amber-600"
                      : "text-red-600"
                  )}
                >
                  {iku.percentage}%
                </span>
              </div>
              <div className="h-6 rounded-md bg-warm-100 overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-md transition-all duration-700",
                    iku.percentage >= 80
                      ? "bg-emerald-500"
                      : iku.percentage >= 50
                      ? "bg-amber-500"
                      : "bg-red-400"
                  )}
                  style={{ width: `${iku.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Target Aspek Heatmap ──────────────────────────────────────────────────────

/** Komponen: TargetAspekHeatmapSection. */
export function TargetAspekHeatmapSection() {
  const { data, isLoading } = useDashboardMetrics();

  if (isLoading) {
    return (
      <Card className="border-warm-200 p-8 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
      </Card>
    );
  }

  const heatmap = data?.data?.heatmapData || [];

  return (
    <Card className="border-warm-200">
      <CardContent className="p-6">
        <h3 className="text-base font-semibold text-navy-900 mb-4">Target Aspek per IKI JPT</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="text-left text-xs font-medium text-navy-500 pb-2 pr-3">IKI JPT</th>
                <th className="text-center text-xs font-medium text-navy-500 pb-2 px-1">Kuantitas</th>
                <th className="text-center text-xs font-medium text-navy-500 pb-2 px-1">Kualitas</th>
                <th className="text-center text-xs font-medium text-navy-500 pb-2 px-1">Waktu</th>
                <th className="text-center text-xs font-medium text-navy-500 pb-2 px-1">Biaya</th>
              </tr>
            </thead>
            <tbody>
              {heatmap.map((row) => (
                <tr key={row.iku}>
                  <td className="text-xs font-medium text-navy-700 py-1 pr-3">{row.iku}</td>
                  {[row.kuantitas, row.kualitas, row.waktu, row.biaya].map((val, i) => (
                    <td key={i} className="py-1 px-1">
                      <div
                        className={cn(
                          "rounded-md text-center py-2 text-xs font-semibold",
                          getHeatColor(val)
                        )}
                      >
                        {val}%
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-center gap-4 mt-4">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded bg-red-400" />
            <span className="text-[10px] text-navy-500">&lt;40%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded bg-orange-400" />
            <span className="text-[10px] text-navy-500">40-59%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded bg-amber-400" />
            <span className="text-[10px] text-navy-500">60-79%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded bg-emerald-500" />
            <span className="text-[10px] text-navy-500">&ge;80%</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Leaderboard ───────────────────────────────────────────────────────────────

/** Komponen: LeaderboardSection. */
export function LeaderboardSection() {
  const { data, isLoading } = useDashboardMetrics();
  const [sortBy, setSortBy] = useState("achievement");

  const leaderboardList = useMemo(
    () => data?.data?.leaderboard ?? EMPTY_LIST,
    [data?.data?.leaderboard],
  );

  const sortedLeaderboard = useMemo(() => {
    const list = [...leaderboardList];
    if (sortBy === "achievement") {
      return list.sort((a, b) => b.achievement - a.achievement);
    } else if (sortBy === "task") {
      const getTasks = (str: string) => parseInt(str.split("/")[0]) || 0;
      return list.sort((a, b) => getTasks(b.taskCompletion) - getTasks(a.taskCompletion));
    }
    return list;
  }, [leaderboardList, sortBy]);

  if (isLoading) {
    return (
      <Card className="border-warm-200 p-8 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
      </Card>
    );
  }

  return (
    <Card className="border-warm-200">
      <div className="px-6 py-4 border-b border-warm-100 flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-navy-900">Peringkat Pegawai</h3>
          <p className="text-sm text-navy-500 mt-0.5">Berdasarkan capaian kinerja individu</p>
        </div>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-[180px] border-warm-200">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="achievement">Capaian Tertinggi</SelectItem>
            <SelectItem value="task">Task Terbanyak</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Table>
        <TableHeader>
          <TableRow className="bg-warm-50 hover:bg-warm-50">
            <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-16">
              Rank
            </TableHead>
            <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
              Pegawai
            </TableHead>
            <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
              Tim
            </TableHead>
            <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 text-center">
              RK
            </TableHead>
            <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 text-center">
              Task
            </TableHead>
            <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
              Capaian IKI
            </TableHead>
            <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
              Status
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedLeaderboard.map((person) => (
            <TableRow key={person.rank} className="hover:bg-warm-50/50">
              <TableCell className="px-6 py-3.5">
                <span
                  className={cn(
                    "inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold",
                    person.rank === 1
                      ? "bg-amber-100 text-amber-700"
                      : person.rank === 2
                      ? "bg-navy-100 text-navy-700"
                      : person.rank === 3
                      ? "bg-orange-100 text-orange-700"
                      : "bg-warm-100 text-navy-500"
                  )}
                >
                  {person.rank}
                </span>
              </TableCell>
              <TableCell className="px-6 py-3.5">
                <div className="flex items-center gap-3">
                  <AvatarInitials name={person.name} size="md" />
                  <span className="font-medium text-navy-900">{person.name}</span>
                </div>
              </TableCell>
              <TableCell className="px-6 py-3.5 text-navy-500">{person.team}</TableCell>
              <TableCell className="px-6 py-3.5 text-center text-navy-700">{person.rkCount}</TableCell>
              <TableCell className="px-6 py-3.5 text-center text-navy-700">
                {person.taskCompletion}
              </TableCell>
              <TableCell className="px-6 py-3.5">
                <ProgressBar value={person.achievement} size="sm" className="w-24" />
              </TableCell>
              <TableCell className="px-6 py-3.5">
                <StatusBadge status={person.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

// ── Proyek Aktif ──────────────────────────────────────────────────────────────

/** Komponen: ProyekAktifSection. */
export function ProyekAktifSection({ showAddButton = false }: { showAddButton?: boolean }) {
  const { data, isLoading } = useDashboardMetrics();

  if (isLoading) {
    return (
      <Card className="border-warm-200 p-8 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
      </Card>
    );
  }

  const activeProjects = data?.data?.projects || [];

  return (
    <Card className="border-warm-200">
      <div className="flex items-center justify-between px-6 py-4 border-b border-warm-100">
        <div>
          <h2 className="text-base font-semibold text-navy-900">Proyek Aktif</h2>
          <p className="text-sm text-navy-500 mt-0.5">Proyek yang sedang berjalan di periode ini</p>
        </div>
        {showAddButton && (
          <div className="flex items-center gap-2">
            <Link href="/proyek">
              <Button variant="outline" size="sm" className="border-warm-200">
                Filter
              </Button>
            </Link>
            <Link href="/proyek">
              <Button size="sm">Tambah Proyek</Button>
            </Link>
          </div>
        )}
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-warm-50 hover:bg-warm-50">
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Proyek
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                PIC
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Status
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Progress
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Deadline
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {activeProjects.map((project) => (
              <TableRow key={project.id || project.code} className="hover:bg-warm-50/50">
                <TableCell className="px-6 py-3.5">
                  <div>
                    <p className="font-medium text-navy-900">{project.name}</p>
                    <p className="text-xs text-navy-400 mt-0.5">
                      {project.code} &middot; {project.team}
                    </p>
                  </div>
                </TableCell>
                <TableCell className="px-6 py-3.5">
                  <div className="flex items-center gap-2">
                    <AvatarInitials name={project.pic ?? "Tanpa PIC"} size="sm" />
                    <span className="text-navy-700">{project.pic ?? "Tanpa PIC"}</span>
                  </div>
                </TableCell>
                <TableCell className="px-6 py-3.5">
                  <StatusBadge status={project.status} />
                </TableCell>
                <TableCell className="px-6 py-3.5">
                  <ProgressBar value={project.progress} showLabel={true} size="sm" className="w-24" />
                </TableCell>
                <TableCell className="px-6 py-3.5 text-navy-500">{project.deadline}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
