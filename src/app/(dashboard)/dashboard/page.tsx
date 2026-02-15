"use client";

import Link from "next/link";
import { Target, TrendingUp, FolderKanban, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { ProgressBar } from "@/presentation/components/shared/progress-bar";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Card } from "@/presentation/components/ui/card";
import { Button } from "@/presentation/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";

// Demo data -- will be replaced with API hooks
const ikiJptProgress = [
  { code: "01", name: "Peningkatan Kualitas Data Statistik", rkKetua: 3, target: 25, progress: 92 },
  { code: "02", name: "Percepatan Transformasi Digital", rkKetua: 2, target: 20, progress: 68 },
  { code: "03", name: "Optimalisasi Pelayanan Publik", rkKetua: 4, target: 20, progress: 85 },
  { code: "04", name: "Penguatan Tata Kelola Internal", rkKetua: 2, target: 15, progress: 45 },
  { code: "05", name: "Pengembangan SDM Berbasis Kompetensi", rkKetua: 1, target: 20, progress: 71 },
];

const teams = [
  { initials: "SP", name: "Tim Sensus Penduduk", members: 5, role: "Ketua", avatars: ["Budi S.", "Siti R."], extra: 3, bgColor: "bg-navy-800" },
  { initials: "DS", name: "Tim Data Sektoral", members: 3, role: "Anggota", avatars: ["Dewi W."], extra: 2, bgColor: "bg-amber-600" },
  { initials: "TI", name: "Tim Infrastruktur TI", members: 4, role: "Anggota", avatars: ["Rina H."], extra: 3, bgColor: "bg-navy-600" },
];

const recentTasks = [
  { name: "Finalisasi kuesioner SP2026", status: "DONE" as const, info: "Selesai hari ini" },
  { name: "Review data kecamatan Q1", status: "IN_PROGRESS" as const, info: "Deadline besok" },
  { name: "Koordinasi petugas lapangan", status: "TODO" as const, info: "Deadline 15 Feb" },
  { name: "Setup server staging", status: "BLOCKED" as const, info: "Menunggu approval" },
];

const projects = [
  { name: "Survei Sosial Ekonomi Nasional", code: "IKI-01-A", team: "Tim Sensus Penduduk", pic: "Budi S.", status: "BERJALAN", progress: 85, deadline: "28 Mar 2026" },
  { name: "Digitalisasi Arsip Kabupaten", code: "IKI-02-B", team: "Tim Infrastruktur TI", pic: "Rina H.", status: "BERJALAN", progress: 52, deadline: "15 Apr 2026" },
  { name: "Penyusunan Laporan Tahunan", code: "IKI-03-A", team: "Tim Data Sektoral", pic: "Dewi W.", status: "BERJALAN", progress: 93, deadline: "20 Feb 2026" },
  { name: "Pelatihan Enumerator Baru", code: "IKI-05-A", team: "Tim Sensus Penduduk", pic: "Siti R.", status: "DRAFT", progress: 10, deadline: "30 May 2026" },
];

const taskStatusStyles: Record<string, { border: string; bg: string; done?: boolean; dot?: boolean }> = {
  DONE: { border: "border-emerald-500 bg-emerald-500", bg: "", done: true },
  IN_PROGRESS: { border: "border-amber-400 bg-amber-50", bg: "" },
  TODO: { border: "border-navy-200 bg-white", bg: "" },
  BLOCKED: { border: "border-red-300 bg-red-50", bg: "", dot: true },
};

export default function DashboardPage() {
  return (
    <AppShell title="Dashboard" description="Ringkasan capaian kinerja periode berjalan">
      <div className="space-y-8">
        {/* KPI Summary Cards */}
        <section aria-label="Ringkasan indikator kinerja">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Indikator Kinerja Individu JPT"
              value={12}
              icon={Target}
              iconBgColor="bg-navy-50"
              iconColor="text-navy-700"
              trend={{ value: "2 baru", positive: true }}
            />
            <StatCard
              title="Capaian rata-rata IKI JPT"
              value="78.5%"
              icon={TrendingUp}
              iconBgColor="bg-amber-50"
              iconColor="text-amber-700"
              subtitle="On track"
            />
            <StatCard
              title="Total proyek"
              value={15}
              icon={FolderKanban}
              iconBgColor="bg-sky-50"
              iconColor="text-sky-700"
              subtitle="8 berjalan"
            />
            <StatCard
              title="Task diselesaikan"
              value="42 / 63"
              icon={CheckCircle2}
              iconBgColor="bg-emerald-50"
              iconColor="text-emerald-700"
              subtitle="67%"
            />
          </div>
        </section>

        {/* Two-column layout */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* IKI JPT Progress */}
          <section className="xl:col-span-2">
            <Card className="border-warm-200">
              <div className="flex items-center justify-between px-6 py-4 border-b border-warm-100">
                <div>
                  <h2 className="text-base font-semibold text-navy-900">Capaian IKI JPT</h2>
                  <p className="text-sm text-navy-500 mt-0.5">Progress per indikator kinerja individu JPT</p>
                </div>
                <Link href="/iki-jpt" className="text-sm text-navy-600 hover:text-navy-800 font-medium transition-colors">
                  Lihat semua
                </Link>
              </div>
              <div className="divide-y divide-warm-100">
                {ikiJptProgress.map((iku) => (
                  <div key={iku.code} className="px-6 py-4 hover:bg-warm-50/50 transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="shrink-0 w-8 h-8 rounded-lg bg-navy-800 text-white text-xs font-bold flex items-center justify-center">
                          {iku.code}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-navy-900 truncate">{iku.name}</p>
                          <p className="text-xs text-navy-400 mt-0.5">
                            {iku.rkKetua} RK Ketua &middot; Target {iku.target}%
                          </p>
                        </div>
                      </div>
                      <span className={`shrink-0 text-sm font-semibold ml-4 ${
                        iku.progress >= 80 ? "text-emerald-600" : iku.progress >= 50 ? "text-amber-600" : "text-red-600"
                      }`}>
                        {iku.progress}%
                      </span>
                    </div>
                    <ProgressBar value={iku.progress} showLabel={false} size="sm" />
                  </div>
                ))}
              </div>
            </Card>
          </section>

          {/* Right column */}
          <div className="space-y-6">
            {/* Tim Saya */}
            <Card className="border-warm-200">
              <div className="flex items-center justify-between px-5 py-4 border-b border-warm-100">
                <h2 className="text-base font-semibold text-navy-900">Tim Saya</h2>
                <span className="text-xs text-navy-400 font-medium">3 tim</span>
              </div>
              <div className="divide-y divide-warm-100">
                {teams.map((team) => (
                  <div key={team.name} className="px-5 py-3.5 hover:bg-warm-50/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-lg ${team.bgColor} flex items-center justify-center text-xs font-bold text-white`}>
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
                          <div key={name} className="ring-2 ring-white rounded-full">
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

            {/* Task Terbaru */}
            <Card className="border-warm-200">
              <div className="flex items-center justify-between px-5 py-4 border-b border-warm-100">
                <h2 className="text-base font-semibold text-navy-900">Task Terbaru</h2>
                <Link href="/task" className="text-sm text-navy-600 hover:text-navy-800 font-medium transition-colors">
                  Semua
                </Link>
              </div>
              <div className="divide-y divide-warm-100">
                {recentTasks.map((task) => {
                  const style = taskStatusStyles[task.status];
                  return (
                    <div key={task.name} className="px-5 py-3.5 hover:bg-warm-50/50 transition-colors">
                      <div className="flex items-start gap-3">
                        <div className={`mt-0.5 w-5 h-5 rounded border-2 ${style.border} flex items-center justify-center shrink-0`}>
                          {style.done && (
                            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                              <path d="M2 5l2 2 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          )}
                          {style.dot && (
                            <div className="w-2 h-2 rounded-full bg-red-500" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className={`text-sm text-navy-900 ${style.done ? "line-through decoration-navy-300" : ""}`}>
                            {task.name}
                          </p>
                          <p className="text-xs text-navy-400 mt-0.5">
                            {task.info}
                            {task.status === "IN_PROGRESS" && <span className="text-amber-600 font-medium"> &middot; In Progress</span>}
                            {task.status === "TODO" && <span className="text-navy-500"> &middot; Todo</span>}
                            {task.status === "BLOCKED" && <span className="text-red-500 font-medium"> &middot; Blocked</span>}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>

        {/* Proyek Aktif table */}
        <Card className="border-warm-200">
          <div className="flex items-center justify-between px-6 py-4 border-b border-warm-100">
            <div>
              <h2 className="text-base font-semibold text-navy-900">Proyek Aktif</h2>
              <p className="text-sm text-navy-500 mt-0.5">Proyek yang sedang berjalan di periode ini</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="border-warm-200">
                Filter
              </Button>
              <Button size="sm">Tambah Proyek</Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-warm-50 hover:bg-warm-50">
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">Proyek</TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">PIC</TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">Status</TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">Progress</TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">Deadline</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projects.map((project) => (
                  <TableRow key={project.code} className="hover:bg-warm-50/50">
                    <TableCell className="px-6 py-3.5">
                      <div>
                        <p className="font-medium text-navy-900">{project.name}</p>
                        <p className="text-xs text-navy-400 mt-0.5">{project.code} &middot; {project.team}</p>
                      </div>
                    </TableCell>
                    <TableCell className="px-6 py-3.5">
                      <div className="flex items-center gap-2">
                        <AvatarInitials name={project.pic} size="sm" />
                        <span className="text-navy-700">{project.pic}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-6 py-3.5">
                      <StatusBadge status={project.status} />
                    </TableCell>
                    <TableCell className="px-6 py-3.5">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={project.progress} showLabel={true} size="sm" className="w-24" />
                      </div>
                    </TableCell>
                    <TableCell className="px-6 py-3.5 text-navy-500">{project.deadline}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
