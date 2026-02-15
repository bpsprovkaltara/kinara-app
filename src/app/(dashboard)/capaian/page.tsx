"use client";

import { Target, TrendingUp, FolderKanban, CheckCircle2, Download } from "lucide-react";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { ProgressBar } from "@/presentation/components/shared/progress-bar";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Card, CardContent } from "@/presentation/components/ui/card";
import { Button } from "@/presentation/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { cn } from "@/shared/utils/cn";

// Demo data
const overviewScores = [
  { label: "IKI JPT Capaian", value: 78, color: "stroke-navy-700" },
  { label: "Target Aspek", value: 70, color: "stroke-amber-500" },
  { label: "Proyek", value: 85, color: "stroke-emerald-500" },
  { label: "Task", value: 67, color: "stroke-sky-500" },
];

const ikuAchievements = [
  { code: "IKI JPT-01", name: "Peningkatan Kualitas Data", percentage: 92 },
  { code: "IKI JPT-02", name: "Transformasi Digital", percentage: 68 },
  { code: "IKI JPT-03", name: "Pelayanan Publik", percentage: 85 },
  { code: "IKI JPT-04", name: "Tata Kelola Internal", percentage: 45 },
  { code: "IKI JPT-05", name: "Pengembangan SDM", percentage: 71 },
];

const heatmapData = [
  { iku: "IKI JPT-01", kuantitas: 95, kualitas: 88, waktu: 92, biaya: 90 },
  { iku: "IKI JPT-02", kuantitas: 70, kualitas: 65, waktu: 72, biaya: 60 },
  { iku: "IKI JPT-03", kuantitas: 88, kualitas: 82, waktu: 85, biaya: 80 },
  { iku: "IKI JPT-04", kuantitas: 50, kualitas: 42, waktu: 48, biaya: 40 },
  { iku: "IKI JPT-05", kuantitas: 75, kualitas: 70, waktu: 68, biaya: 72 },
];

const leaderboard = [
  { rank: 1, name: "Rina Hartati", team: "Tim Infrastruktur TI", rkCount: 2, taskCompletion: "18/20", achievement: 92, status: "AKTIF" as const },
  { rank: 2, name: "Budi Santoso", team: "Tim Sensus Penduduk", rkCount: 3, taskCompletion: "14/18", achievement: 85, status: "AKTIF" as const },
  { rank: 3, name: "Dewi Wulandari", team: "Tim Data Sektoral", rkCount: 2, taskCompletion: "12/15", achievement: 80, status: "AKTIF" as const },
  { rank: 4, name: "Siti Rahayu", team: "Tim Sensus Penduduk", rkCount: 1, taskCompletion: "8/12", achievement: 72, status: "AKTIF" as const },
  { rank: 5, name: "Ahmad Fauzi", team: "Tim Data Sektoral", rkCount: 1, taskCompletion: "6/10", achievement: 55, status: "AKTIF" as const },
];

function getHeatColor(val: number) {
  if (val >= 80) return "bg-emerald-500 text-white";
  if (val >= 60) return "bg-amber-400 text-white";
  if (val >= 40) return "bg-orange-400 text-white";
  return "bg-red-400 text-white";
}

function CircularProgress({ value, label, color }: { value: number; label: string; color: string }) {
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

export default function CapaianPage() {
  return (
    <AppShell title="Capaian" description="Monitoring capaian kinerja organisasi">
      <div className="space-y-6">
        {/* Toolbar */}
        <div className="flex items-center justify-between">
          <Select defaultValue="all">
            <SelectTrigger className="w-[200px] border-warm-200">
              <SelectValue placeholder="Pilih Tim..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Tim</SelectItem>
              <SelectItem value="sp">Tim Sensus Penduduk</SelectItem>
              <SelectItem value="ds">Tim Data Sektoral</SelectItem>
              <SelectItem value="ti">Tim Infrastruktur TI</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" className="border-warm-200">
            <Download className="h-4 w-4" />
            Export
          </Button>
        </div>

        {/* Overview Scores */}
        <Card className="border-warm-200">
          <CardContent className="p-6">
            <h3 className="text-base font-semibold text-navy-900 mb-6 text-center">Ringkasan Capaian</h3>
            <div className="flex items-center justify-center gap-8 sm:gap-12 flex-wrap">
              {overviewScores.map((s) => (
                <CircularProgress key={s.label} value={s.value} label={s.label} color={s.color} />
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Two-column: Bar chart + Heatmap */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* IKI JPT Achievement Bar Chart */}
          <Card className="border-warm-200">
            <CardContent className="p-6">
              <h3 className="text-base font-semibold text-navy-900 mb-4">Capaian per IKI JPT</h3>
              <div className="space-y-3">
                {ikuAchievements.map((iku) => (
                  <div key={iku.code}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-navy-700 truncate max-w-[200px]">{iku.name}</span>
                      <span className={cn(
                        "text-xs font-semibold",
                        iku.percentage >= 80 ? "text-emerald-600" : iku.percentage >= 50 ? "text-amber-600" : "text-red-600"
                      )}>
                        {iku.percentage}%
                      </span>
                    </div>
                    <div className="h-6 rounded-md bg-warm-100 overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-md transition-all duration-700",
                          iku.percentage >= 80 ? "bg-emerald-500" : iku.percentage >= 50 ? "bg-amber-500" : "bg-red-400"
                        )}
                        style={{ width: `${iku.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Target Aspek Heatmap */}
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
                    {heatmapData.map((row) => (
                      <tr key={row.iku}>
                        <td className="text-xs font-medium text-navy-700 py-1 pr-3">{row.iku}</td>
                        {[row.kuantitas, row.kualitas, row.waktu, row.biaya].map((val, i) => (
                          <td key={i} className="py-1 px-1">
                            <div className={cn(
                              "rounded-md text-center py-2 text-xs font-semibold",
                              getHeatColor(val)
                            )}>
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
        </div>

        {/* Leaderboard */}
        <Card className="border-warm-200">
          <div className="px-6 py-4 border-b border-warm-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-navy-900">Peringkat Pegawai</h3>
              <p className="text-sm text-navy-500 mt-0.5">Berdasarkan capaian kinerja individu</p>
            </div>
            <Select defaultValue="achievement">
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
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-16">Rank</TableHead>
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">Pegawai</TableHead>
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">Tim</TableHead>
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 text-center">RK</TableHead>
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 text-center">Task</TableHead>
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">Capaian IKI</TableHead>
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leaderboard.map((person) => (
                <TableRow key={person.rank} className="hover:bg-warm-50/50">
                  <TableCell className="px-6 py-3.5">
                    <span className={cn(
                      "inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold",
                      person.rank === 1 ? "bg-amber-100 text-amber-700" :
                      person.rank === 2 ? "bg-navy-100 text-navy-700" :
                      person.rank === 3 ? "bg-orange-100 text-orange-700" :
                      "bg-warm-100 text-navy-500"
                    )}>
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
                  <TableCell className="px-6 py-3.5 text-center text-navy-700">{person.taskCompletion}</TableCell>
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
      </div>
    </AppShell>
  );
}
