"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, SlidersHorizontal } from "lucide-react";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { ProgressBar } from "@/presentation/components/shared/progress-bar";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Badge } from "@/presentation/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { cn } from "@/shared/utils/cn";

// Demo data - hierarchical (IKIJPT → RKKetua → Proyek)
const ikiJptHierarchy = [
  {
    code: "IKIJPT-01",
    name: "Peningkatan Kualitas Data Statistik",
    target: 25,
    progress: 92,
    rkKetua: [
      {
        code: "RK-01-A",
        name: "Penyusunan Metodologi Survei",
        team: "Tim Sensus Penduduk",
        status: "DISETUJUI" as const,
        progress: 95,
        proyek: [
          { code: "PRJ-01-A1", name: "Survei Sosial Ekonomi", pic: "Budi S.", progress: 85 },
          { code: "PRJ-01-A2", name: "Validasi Kuesioner SP", pic: "Siti R.", progress: 90 },
        ],
      },
      {
        code: "RK-01-B",
        name: "Implementasi Quality Control",
        team: "Tim Data Sektoral",
        status: "DISETUJUI" as const,
        progress: 88,
        proyek: [
          { code: "PRJ-01-B1", name: "SOP Quality Gate", pic: "Ahmad D.", progress: 85 },
        ],
      },
    ],
  },
  {
    code: "IKIJPT-02",
    name: "Percepatan Transformasi Digital",
    target: 20,
    progress: 68,
    rkKetua: [
      {
        code: "RK-02-A",
        name: "Digitalisasi Pengumpulan Data",
        team: "Tim Infrastruktur TI",
        status: "DIAJUKAN" as const,
        progress: 65,
        proyek: [
          { code: "PRJ-02-A1", name: "Digitalisasi Arsip", pic: "Rina H.", progress: 52 },
        ],
      },
    ],
  },
  {
    code: "IKIJPT-03",
    name: "Optimalisasi Pelayanan Publik",
    target: 20,
    progress: 85,
    rkKetua: [
      {
        code: "RK-03-A",
        name: "Portal Data Terpadu",
        team: "Tim Infrastruktur TI",
        status: "DISETUJUI" as const,
        progress: 85,
        proyek: [],
      },
    ],
  },
];

export default function RencanaKinerjaPage() {
  const [expandedIKIJPT, setExpandedIKIJPT] = useState<Set<string>>(new Set(["IKIJPT-01"]));
  const [expandedRK, setExpandedRK] = useState<Set<string>>(new Set(["RK-01-A"]));

  const toggleIKIJPT = (code: string) => {
    setExpandedIKIJPT((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const toggleRK = (code: string) => {
    setExpandedRK((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  return (
    <AppShell title="Rencana Kinerja" description="Hierarki rencana kinerja dari IKI JPT hingga proyek">
      <div className="space-y-6">
        {/* Toolbar */}
        <div className="flex items-center justify-between">
          <Select defaultValue="all">
            <SelectTrigger className="w-[200px] border-warm-200">
              <SelectValue placeholder="Tampilkan level..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Level</SelectItem>
              <SelectItem value="iki-jpt">IKI JPT saja</SelectItem>
              <SelectItem value="rk">Sampai RK Ketua</SelectItem>
              <SelectItem value="proyek">Sampai Proyek</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" className="border-warm-200">
            <SlidersHorizontal className="h-4 w-4" />
            Filter
          </Button>
        </div>

        {/* Tree hierarchy */}
        <div className="space-y-4">
          {ikiJptHierarchy.map((iku) => {
            const isExpanded = expandedIKIJPT.has(iku.code);
            return (
              <Card key={iku.code} className="border-warm-200 overflow-hidden">
                {/* IKI JPT Level */}
                <button
                  onClick={() => toggleIKIJPT(iku.code)}
                  className="w-full flex items-center gap-4 px-6 py-4 hover:bg-warm-50/50 transition-colors text-left"
                >
                  <div className={cn(
                    "transition-transform",
                    isExpanded && "rotate-90"
                  )}>
                    <ChevronRight className="h-4 w-4 text-navy-400" />
                  </div>
                  <span className="shrink-0 w-10 h-7 rounded-md bg-navy-800 text-white text-xs font-bold flex items-center justify-center">
                    {iku.code.split("-")[1]}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-navy-900 truncate">{iku.name}</p>
                    <p className="text-xs text-navy-400 mt-0.5">
                      {iku.rkKetua.length} RK Ketua &middot; Target {iku.target}%
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <ProgressBar value={iku.progress} size="sm" className="w-24" />
                  </div>
                </button>

                {/* RK Ketua Level */}
                {isExpanded && (
                  <div className="border-t border-warm-100">
                    {iku.rkKetua.map((rk) => {
                      const isRKExpanded = expandedRK.has(rk.code);
                      return (
                        <div key={rk.code}>
                          <button
                            onClick={() => toggleRK(rk.code)}
                            className="w-full flex items-center gap-4 pl-14 pr-6 py-3.5 hover:bg-warm-50/50 transition-colors text-left border-b border-warm-50"
                          >
                            <div className="w-0.5 h-8 bg-warm-200 -ml-4 shrink-0" />
                            <div className={cn(
                              "transition-transform",
                              isRKExpanded && "rotate-90"
                            )}>
                              <ChevronRight className="h-3.5 w-3.5 text-navy-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-navy-900 truncate">{rk.name}</p>
                                <StatusBadge status={rk.status} />
                              </div>
                              <p className="text-xs text-navy-400 mt-0.5">
                                {rk.code} &middot; {rk.team}
                              </p>
                            </div>
                            <ProgressBar value={rk.progress} size="sm" className="w-20 shrink-0" />
                          </button>

                          {/* Proyek Level */}
                          {isRKExpanded && rk.proyek.map((project) => (
                            <div key={project.code} className="pl-24 pr-6 py-3 hover:bg-warm-50/30 transition-colors border-b border-warm-50">
                              <div className="flex items-center gap-4">
                                <div className="w-0.5 h-6 bg-warm-200 -ml-6 shrink-0" />
                                <AvatarInitials name={project.pic} size="sm" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm text-navy-800">{project.name}</p>
                                  <p className="text-xs text-navy-400 mt-0.5">
                                    {project.code} &middot; PIC: {project.pic}
                                  </p>
                                </div>
                                <ProgressBar value={project.progress} size="sm" className="w-20 shrink-0" />
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
