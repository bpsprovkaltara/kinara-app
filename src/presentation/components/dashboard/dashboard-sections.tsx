"use client";


/**
 * Modul: Komponen: dashboard-sections.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState, useMemo, type ReactNode } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FADE_IN } from "@/presentation/components/shared/motion";
import { Card, CardContent } from "@/presentation/components/registry-ui/card";
import { ClampedText } from "@/presentation/components/shared/clamped-text";
import { ListTable } from "@/presentation/components/shared/list-table";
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
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import { getScoreCaptions, getScoreStroke, getTeamColor, taskStatusStyles } from "./dashboard-data";
import { isAdminRole } from "@/shared/constants/role.constants";

const EMPTY_LIST: [] = [];

/**
 * Wilayah gulir tabel yang bisa dijangkau keyboard (axe scrollable-region-focusable).
 * Kontainer bawaan Table registry dibuat tidak menggulir agar hanya ada satu wilayah gulir.
 */
function TableScrollRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="overflow-x-auto rounded-b-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&_[data-slot=table-container]]:overflow-visible"
    >
      {children}
    </div>
  );
}

/** Penanda memuat untuk tiap kartu dasbor. */
function SectionLoading() {
  return (
    <Card variant="surface" className="p-8 flex items-center justify-center" role="status">
      <Loader2 className="h-6 w-6 animate-spin text-content-secondary" aria-hidden="true" />
      <span className="sr-only">Memuat data…</span>
    </Card>
  );
}

// ── Ringkasan Capaian ──────────────────────────────────────────────────────────

/** Cincin persentase kecil di samping label dan jumlahnya. */
function ScoreRing({ value, color }: { value: number; color: string }) {
  const circumference = 2 * Math.PI * 42;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="relative h-14 w-14 shrink-0">
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="42" fill="none" strokeWidth="8" className="stroke-border-subtle" />
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          className={cn(color, "transition-[stroke-dashoffset] duration-slower ease-out")}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold tabular-nums text-content-primary">
        {value}%
      </span>
    </div>
  );
}

/**
 * Komponen: RingkasanCapaianSection.
 */
export function RingkasanCapaianSection({ action }: { action?: ReactNode }) {
  const { data, isLoading } = useDashboardMetrics();

  if (isLoading) {
    return (
      <SectionLoading />
    );
  }

  const scores = data?.data?.overviewScores || [];
  const captions = getScoreCaptions(data?.data?.stats);

  return (
    <Card variant="surface" className={FADE_IN}>
      <CardContent className="px-5 py-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-content-primary">Ringkasan Capaian</h3>
          {action && <div className="flex items-center gap-2">{action}</div>}
        </div>
        <ul className="m-0 grid list-none grid-cols-1 gap-x-4 gap-y-3 p-0 sm:grid-cols-3">
          {scores.map((s) => (
            <li key={s.label} className="flex items-center gap-3">
              {s.hasData && <ScoreRing value={s.value} color={getScoreStroke(s.label)} />}
              <div className="min-w-0">
                <p className="text-sm font-medium text-content-primary">{s.label === "Task" ? "Tugas" : s.label}</p>
                {!s.hasData ? <p className="text-sm text-content-secondary">Belum ada data</p> : captions[s.label] && (
                  <p className="text-xs text-content-secondary">{captions[s.label]}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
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
  const canSeeAll = isAdminRole(role);

  if (isLoading) {
    return (
      <SectionLoading />
    );
  }

  const ikiProgress = data?.data?.ikiJptProgress || [];

  return (
    <Card variant="surface" className={FADE_IN}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
        <div>
          <h2 className="text-base font-semibold text-content-primary">Capaian IKI JPT</h2>
          <p className="text-sm text-content-secondary mt-0.5">Rata-rata progres proyek yang memiliki aktivitas</p>
        </div>
        {canSeeAll && (
          <Link
            href="/iku"
            className="text-sm text-content-secondary hover:text-content-primary font-medium transition-colors"
          >
            Lihat semua
          </Link>
        )}
      </div>
      <div className="divide-y divide-border-subtle">
        {ikiProgress.length === 0 && <p className="px-6 py-4 text-sm text-content-secondary">Belum ada data</p>}
        {ikiProgress.map((iku) => (
          <div key={iku.id || iku.code} className="px-6 py-4 hover:bg-surface-canvas/50 transition-colors">
            <div className="flex items-center justify-between mb-2">
              <div className="min-w-0">
                <div>
                  <ClampedText lines={2} textClassName="text-sm font-medium text-content-primary">{iku.name}</ClampedText>
                  <p className="text-xs text-content-secondary mt-0.5">
                    {iku.code} &middot; {iku.rkKetua} RK Ketua &middot; Target {iku.target}%
                  </p>
                </div>
              </div>
              {!iku.hasData ? <span className="text-sm text-content-secondary">Belum ada data</span> : <span
                className={`shrink-0 text-sm font-semibold ml-4 ${
                  iku.progress >= 80
                    ? "text-content-primary"
                    : iku.progress >= 50
                    ? "text-content-accent"
                    : // feedback-danger (crimson-600) hanya 4.24:1 di atas bg-card warm-100.
                      "text-crimson-700"
                }`}
              >
                {iku.progress}%
              </span>}
            </div>
            {iku.hasData && <ProgressBar value={iku.progress} showLabel={false} size="sm" />}
          </div>
        ))}
      </div>
    </Card>
  );
}

// ── Tim Saya ──────────────────────────────────────────────────────────────────

/** Komponen: TimSayaSection. */
export function TimSayaSection({ title = "Tim Saya" }: { title?: string }) {
  const { data, isLoading } = useDashboardMetrics();

  if (isLoading) {
    return (
      <SectionLoading />
    );
  }

  const teams = data?.data?.teams || [];
  const displayCount = data?.data?.stats?.teamCount;

  return (
    <Card variant="surface" className={FADE_IN}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
        <h2 className="text-base font-semibold text-content-primary">{title}</h2>
        {displayCount != null && <span className="text-xs text-content-secondary font-medium">{displayCount} tim</span>}
      </div>
      <div className="divide-y divide-border-subtle">
        {teams.length === 0 && <p className="px-5 py-3.5 text-sm text-content-secondary">Belum ada tim.</p>}
        {teams.map((team) => (
          <div key={team.id || team.name} className="px-5 py-3.5 hover:bg-surface-canvas/50 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={cn("w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold", getTeamColor(team.bgColor))}
                >
                  {team.initials}
                </div>
                <div>
                  <p className="text-sm font-medium text-content-primary">{team.name}</p>
                  <p className="text-xs text-content-secondary">
                    {team.members} anggota{team.role && ` · ${team.role}`}
                  </p>
                </div>
              </div>
              <div className="flex -space-x-1.5">
                {team.avatars.map((name) => (
                  <div key={`${team.id || team.name}-${name}`} className="ring-2 ring-card rounded-full">
                    <AvatarInitials name={name} size="sm" />
                  </div>
                ))}
                {team.extra > 0 && (
                  <div className="w-7 h-7 rounded-full bg-muted ring-2 ring-card text-[10px] font-medium text-content-secondary flex items-center justify-center">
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
      <SectionLoading />
    );
  }

  const recentTasks = data?.data?.recentTasks || [];

  return (
    <Card variant="surface" className={FADE_IN}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
        <h2 className="text-base font-semibold text-content-primary">Task Terbaru</h2>
        <Link
          href="/task"
          className="text-sm text-content-secondary hover:text-content-primary font-medium transition-colors"
        >
          Semua
        </Link>
      </div>
      <div className="divide-y divide-border-subtle">
        {recentTasks.length === 0 && <p className="px-5 py-3.5 text-sm text-content-secondary">Belum ada tugas.</p>}
        {recentTasks.map((task) => {
          // Status baru memakai gaya netral tanpa mengubah labelnya.
          const style = taskStatusStyles[task.status] ?? taskStatusStyles.TODO;
          return (
            <div key={task.id || task.name} className="px-5 py-3.5 hover:bg-surface-canvas/50 transition-colors">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 w-5 h-5 rounded border-2 ${style.border} flex items-center justify-center shrink-0`}
                  aria-hidden="true"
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
                  {style.dot && <div className="w-2 h-2 rounded-full bg-feedback-danger" />}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm text-content-primary ${
                      style.done ? "line-through decoration-content-tertiary" : ""
                    }`}
                  >
                    {task.name}
                  </p>
                  <p className="text-xs text-content-secondary mt-0.5">
                    {task.info}
                    {/* Label teks untuk semua status: status tidak boleh hanya dibedakan warna kotak. */}
                    <span
                      className={cn(
                        task.status === "IN_PROGRESS" && "text-content-accent font-medium",
                        task.status === "BLOCKED" && "text-crimson-700 dark:text-feedback-danger font-medium",
                      )}
                    >
                      {" "}&middot; {taskStatusStyles[task.status]?.label ?? task.status}
                    </span>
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
      <SectionLoading />
    );
  }

  const achievements = data?.data?.ikuAchievements || [];

  return (
    <Card variant="surface" className={FADE_IN}>
      <CardContent className="p-6">
        <h3 className="text-base font-semibold text-content-primary mb-4">Capaian per IKI JPT</h3>
        <div className="space-y-3">
          {achievements.length === 0 && <p className="text-sm text-content-secondary">Belum ada data</p>}
          {achievements.map((iku) => (
            <div key={iku.code}>
              <div className="flex items-center justify-between mb-1">
                <ClampedText lines={2} className="mr-3" textClassName="text-xs font-medium text-content-primary">
                  {iku.code ? `${iku.code} - ` : ""}{iku.name}
                </ClampedText>
                {!iku.hasData ? <span className="text-sm text-content-secondary">Belum ada data</span> : <span
                  className={cn(
                    "text-xs font-semibold",
                    iku.percentage >= 80
                      ? "text-content-primary"
                      : iku.percentage >= 50
                      ? "text-content-accent"
                      : "text-crimson-700 dark:text-feedback-danger"
                  )}
                >
                  {iku.percentage}%
                </span>}
              </div>
              {iku.hasData && <div className="h-6 rounded-md bg-surface-sunken overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-md transition-[width] duration-slow ease-out",
                    iku.percentage >= 80
                      ? "bg-feedback-success"
                      : iku.percentage >= 50
                      ? "bg-feedback-warning"
                      : "bg-feedback-danger"
                  )}
                  style={{ width: `${iku.percentage}%` }}
                />
              </div>}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Leaderboard ───────────────────────────────────────────────────────────────

/** Komponen: LeaderboardSection. */
export function LeaderboardSection() {
  const { data, isLoading, isError } = useDashboardMetrics();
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
      <SectionLoading />
    );
  }

  return (
    <Card variant="surface" className={FADE_IN}>
      <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-content-primary">Peringkat Pegawai</h3>
          <p className="text-sm text-content-secondary mt-0.5">Peringkat ini menghitung aktivitas yang tercatat di Kinara pada RK anggota, bukan nilai kinerja.</p>
        </div>
        {sortedLeaderboard.length > 0 && <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-[180px] border-border-subtle" aria-label="Urutkan peringkat pegawai">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="achievement">Persentase tertinggi</SelectItem>
            <SelectItem value="task">Jumlah selesai</SelectItem>
          </SelectContent>
        </Select>}
      </div>
      {sortedLeaderboard.length === 0 ? (
        <p className="px-6 py-4 text-content-secondary">
          {isError ? "Peringkat gagal dimuat." : "Belum ada aktivitas yang tercatat di Kinara."}
        </p>
      ) : (
      <TableScrollRegion label="Tabel peringkat pegawai">
      <ListTable>
        <TableHeader>
          <TableRow className="bg-surface-canvas hover:bg-surface-canvas">
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3 w-16">
              Peringkat
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
              Pegawai
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
              Tim
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3 text-center">
              RK
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3 text-center">
              Aktivitas selesai / total
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
              Persentase selesai
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
              Status
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedLeaderboard.map((person) => (
            <TableRow key={person.rank} data-stack="lead" className="hover:bg-surface-canvas/50">
              <TableCell className="px-3 py-3.5">
                <span
                  className={cn(
                    "inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold",
                    person.rank === 1
                      ? "bg-feedback-warning-bg text-content-accent"
                      : person.rank === 2
                      ? "bg-muted text-content-primary"
                      : person.rank === 3
                      ? "bg-feedback-warning/30 text-content-primary"
                      : "bg-surface-sunken text-content-secondary"
                  )}
                >
                  {person.rank}
                </span>
              </TableCell>
              <TableCell className="px-3 py-3.5">
                <div className="flex min-w-44 items-center gap-3">
                  <AvatarInitials name={person.name} size="md" />
                  <span className="font-medium text-content-primary">{person.name}</span>
                </div>
              </TableCell>
              <TableCell data-label="Tim" className="px-3 py-3.5 text-content-secondary">
                <div className="min-w-24">{person.team}</div>
              </TableCell>
              <TableCell data-label="RK" className="px-3 py-3.5 text-center text-content-primary">{person.rkCount}</TableCell>
              <TableCell data-label="Aktivitas selesai / total" className="px-3 py-3.5 text-center text-content-primary">
                {person.taskCompletion}
              </TableCell>
              <TableCell data-label="Persentase selesai" className="px-3 py-3.5">
                <ProgressBar value={person.achievement} size="sm" className="w-24" />
              </TableCell>
              <TableCell data-label="Status" className="px-3 py-3.5">
                <StatusBadge status={person.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </ListTable>
      </TableScrollRegion>
      )}
    </Card>
  );
}

// ── Proyek Aktif ──────────────────────────────────────────────────────────────

/** Komponen: ProyekAktifSection. */
export function ProyekAktifSection({ showAddButton = false }: { showAddButton?: boolean }) {
  const { data, isLoading } = useDashboardMetrics();

  if (isLoading) {
    return (
      <SectionLoading />
    );
  }

  const activeProjects = data?.data?.projects || [];

  return (
    <Card variant="surface" className={FADE_IN}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
        <div>
          <h2 className="text-base font-semibold text-content-primary">Proyek Aktif</h2>
          <p className="text-sm text-content-secondary mt-0.5">Progres berdasarkan aktivitas yang tercatat di Kinara</p>
        </div>
        {showAddButton && (
          <div className="flex items-center gap-2">
            <Link href="/proyek">
              <Button variant="outline" size="sm" className="border-border-subtle">
                Filter
              </Button>
            </Link>
            <Link href="/proyek">
              <Button size="sm">Tambah Proyek</Button>
            </Link>
          </div>
        )}
      </div>
      <TableScrollRegion label="Tabel proyek aktif">
        <ListTable>
          <TableHeader>
            <TableRow className="bg-surface-canvas hover:bg-surface-canvas">
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
                Proyek
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
                PIC
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
                Status
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
                Progress
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-3">
                Deadline
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {activeProjects.map((project) => (
              <TableRow key={project.id || project.code} className="hover:bg-surface-canvas/50">
                <TableCell className="px-3 py-3.5">
                  <div className="min-w-48">
                    <ClampedText textClassName="font-medium text-content-primary">{project.name}</ClampedText>
                    <p className="text-xs text-content-secondary mt-0.5">
                      {project.code} &middot; {project.team}
                    </p>
                  </div>
                </TableCell>
                <TableCell data-label="PIC" className="px-3 py-3.5">
                  <div className="flex min-w-32 items-center gap-2">
                    <AvatarInitials name={project.pic ?? "Tanpa PIC"} size="sm" />
                    <span className="text-content-primary">{project.pic ?? "Tanpa PIC"}</span>
                  </div>
                </TableCell>
                <TableCell data-label="Status" className="px-3 py-3.5">
                  <StatusBadge status={project.status} />
                </TableCell>
                <TableCell data-label="Progress" className="px-3 py-3.5">
                  {project.activitiesCount > 0 ? (
                    <ProgressBar value={project.progress} showLabel={true} size="sm" className="w-24" />
                  ) : "Belum ada data"}
                </TableCell>
                <TableCell data-label="Deadline" className="px-3 py-3.5 text-content-secondary">{project.deadline}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </ListTable>
      </TableScrollRegion>
    </Card>
  );
}
