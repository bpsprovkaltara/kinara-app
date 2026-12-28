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
import { getHeatColor, getScoreCaptions, getScoreStroke, getTeamColor, heatTiers, taskStatusStyles } from "./dashboard-data";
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
 * Satu kartu untuk persentase dan jumlah di baliknya; menggantikan empat kartu angka
 * yang mengulang persentase IKI dan task. `action` diisi filter dan tombol halaman.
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
        <ul className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
          {scores.map((s) => (
            <li key={s.label} className="flex items-center gap-3">
              <ScoreRing value={s.value} color={getScoreStroke(s.label)} />
              <div className="min-w-0">
                <p className="text-sm font-medium text-content-primary">{s.label}</p>
                {captions[s.label] && (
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
          <p className="text-sm text-content-secondary mt-0.5">Progress per indikator kinerja individu JPT</p>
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
        {ikiProgress.map((iku) => (
          <div key={iku.id || iku.code} className="px-6 py-4 hover:bg-surface-canvas/50 transition-colors">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3 min-w-0">
                <span className="shrink-0 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center whitespace-nowrap">
                  {iku.code}
                </span>
                <div className="min-w-0">
                  <ClampedText lines={2} textClassName="text-sm font-medium text-content-primary">{iku.name}</ClampedText>
                  <p className="text-xs text-content-secondary mt-0.5">
                    {iku.rkKetua} RK Ketua &middot; Target {iku.target}%
                  </p>
                </div>
              </div>
              <span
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
      <SectionLoading />
    );
  }

  const teams = data?.data?.teams || [];
  const displayCount = count !== undefined ? count : teams.length;

  return (
    <Card variant="surface" className={FADE_IN}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
        <h2 className="text-base font-semibold text-content-primary">Tim Saya</h2>
        <span className="text-xs text-content-secondary font-medium">{displayCount} tim</span>
      </div>
      <div className="divide-y divide-border-subtle">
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
                    {team.members} anggota &middot; {team.role}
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
        {recentTasks.map((task) => {
          // Status di luar peta (mis. enum baru) jatuh ke gaya TODO, bukan crash.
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
                      {" "}&middot; {style.label}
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
          {achievements.map((iku) => (
            <div key={iku.code}>
              <div className="flex items-center justify-between mb-1">
                <span
                  className="mr-3 text-xs font-medium text-content-primary"
                >
                  {iku.code ? `${iku.code} - ` : ""}{iku.name}
                </span>
                <span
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
                </span>
              </div>
              <div className="h-6 rounded-md bg-surface-sunken overflow-hidden">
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
      <SectionLoading />
    );
  }

  const heatmap = data?.data?.heatmapData || [];

  return (
    <Card variant="surface" className={FADE_IN}>
      <CardContent className="p-6">
        <h3 className="text-base font-semibold text-content-primary mb-4">Target Aspek per IKI JPT</h3>
        <TableScrollRegion label="Heatmap target aspek per IKI JPT">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="text-left text-xs font-medium text-content-secondary pb-2 pr-3">IKI JPT</th>
                <th className="text-center text-xs font-medium text-content-secondary pb-2 px-1">Kuantitas</th>
                <th className="text-center text-xs font-medium text-content-secondary pb-2 px-1">Kualitas</th>
                <th className="text-center text-xs font-medium text-content-secondary pb-2 px-1">Waktu</th>
                <th className="text-center text-xs font-medium text-content-secondary pb-2 px-1">Biaya</th>
              </tr>
            </thead>
            <tbody>
              {heatmap.map((row) => (
                <tr key={row.iku}>
                  <td className="text-xs font-medium text-content-primary py-1 pr-3">{row.iku}</td>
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
        </TableScrollRegion>
        <div className="flex flex-wrap items-center justify-center gap-4 mt-4">
          {[...heatTiers].reverse().map((tier) => (
            <div key={tier.label} className="flex items-center gap-1.5">
              <div className={cn("w-3 h-3 rounded border border-border-default", tier.className)} aria-hidden="true" />
              <span className="text-[10px] text-content-secondary">{tier.label}</span>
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
      <SectionLoading />
    );
  }

  return (
    <Card variant="surface" className={FADE_IN}>
      <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-content-primary">Peringkat Pegawai</h3>
          <p className="text-sm text-content-secondary mt-0.5">Berdasarkan capaian kinerja individu</p>
        </div>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-[180px] border-border-subtle" aria-label="Urutkan peringkat pegawai">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="achievement">Capaian Tertinggi</SelectItem>
            <SelectItem value="task">Task Terbanyak</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <TableScrollRegion label="Tabel peringkat pegawai">
      <ListTable>
        <TableHeader>
          <TableRow className="bg-surface-canvas hover:bg-surface-canvas">
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4 w-16">
              Rank
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4">
              Pegawai
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4">
              Tim
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4 text-center">
              RK
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4 text-center">
              Task
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4">
              Capaian IKI
            </TableHead>
            <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4">
              Status
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedLeaderboard.map((person) => (
            <TableRow key={person.rank} className="hover:bg-surface-canvas/50">
              <TableCell className="px-4 py-3.5">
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
              <TableCell className="px-4 py-3.5">
                <div className="flex min-w-44 items-center gap-3">
                  <AvatarInitials name={person.name} size="md" />
                  <span className="font-medium text-content-primary">{person.name}</span>
                </div>
              </TableCell>
              <TableCell data-label="Tim" className="px-4 py-3.5 text-content-secondary">
                <div className="min-w-24">{person.team}</div>
              </TableCell>
              <TableCell data-label="RK" className="px-4 py-3.5 text-center text-content-primary">{person.rkCount}</TableCell>
              <TableCell data-label="Task" className="px-4 py-3.5 text-center text-content-primary">
                {person.taskCompletion}
              </TableCell>
              <TableCell data-label="Capaian IKI" className="px-4 py-3.5">
                <ProgressBar value={person.achievement} size="sm" className="w-24" />
              </TableCell>
              <TableCell data-label="Status" className="px-4 py-3.5">
                <StatusBadge status={person.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </ListTable>
      </TableScrollRegion>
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
          <p className="text-sm text-content-secondary mt-0.5">Proyek yang sedang berjalan di periode ini</p>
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
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4">
                Proyek
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4">
                PIC
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4">
                Status
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4">
                Progress
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-4">
                Deadline
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {activeProjects.map((project) => (
              <TableRow key={project.id || project.code} className="hover:bg-surface-canvas/50">
                <TableCell className="px-4 py-3.5">
                  <div className="min-w-52">
                    <ClampedText textClassName="font-medium text-content-primary">{project.name}</ClampedText>
                    <p className="text-xs text-content-secondary mt-0.5">
                      {project.code} &middot; {project.team}
                    </p>
                  </div>
                </TableCell>
                <TableCell data-label="PIC" className="px-4 py-3.5">
                  <div className="flex min-w-32 items-center gap-2">
                    <AvatarInitials name={project.pic ?? "Tanpa PIC"} size="sm" />
                    <span className="text-content-primary">{project.pic ?? "Tanpa PIC"}</span>
                  </div>
                </TableCell>
                <TableCell data-label="Status" className="px-4 py-3.5">
                  <StatusBadge status={project.status} />
                </TableCell>
                <TableCell data-label="Progress" className="px-4 py-3.5">
                  <ProgressBar value={project.progress} showLabel={true} size="sm" className="w-24" />
                </TableCell>
                <TableCell data-label="Deadline" className="px-4 py-3.5 text-content-secondary">{project.deadline}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </ListTable>
      </TableScrollRegion>
    </Card>
  );
}
