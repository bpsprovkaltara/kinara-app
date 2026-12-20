"use client";


/**
 * Modul: Halaman: /rencana-kinerja
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState, useMemo } from "react";
import {
  ChevronRight,
  Target,
  Users,
  FileText,
  FolderKanban,
  ClipboardList,
  Loader2,
  ListTree,
} from "lucide-react";

import { ProgressBar } from "@/presentation/components/shared/progress-bar";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Skeleton } from "@/presentation/components/registry-ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/registry-ui/tooltip";
import { cn } from "@/shared/utils/cn";
import { usePeriodeList } from "@/presentation/hooks/use-periode";
import {
  useRencanaKinerjaHierarchy,
  type RKIKUNode,
  type RKKetuaNode,
  type RKProyekNode,
  type RKAnggotaNode,
} from "@/presentation/hooks/use-rencana-kinerja";

// ============================================================================
// SUMMARY STATS
// ============================================================================

function HierarchySummary({ data }: { data: RKIKUNode[] }) {
  const stats = useMemo(() => {
    let totalIKU = data.length;
    let totalRKKetua = 0;
    let totalProyek = 0;
    let totalRKAnggota = 0;

    for (const iku of data) {
      totalRKKetua += iku.rkKetua.length;
      for (const rk of iku.rkKetua) {
        totalProyek += rk.proyek.length;
        for (const proyek of rk.proyek) {
          totalRKAnggota += proyek.rkAnggota.length;
        }
      }
    }
    return { totalIKU, totalRKKetua, totalProyek, totalRKAnggota };
  }, [data]);

  const items = [
    { label: "IKU", count: stats.totalIKU, icon: Target, color: "text-content-primary bg-surface-sunken" },
    { label: "RK Ketua", count: stats.totalRKKetua, icon: FileText, color: "text-feedback-info bg-feedback-info-bg" },
    { label: "Proyek", count: stats.totalProyek, icon: FolderKanban, color: "text-content-accent bg-feedback-warning-bg" },
    { label: "RK Anggota", count: stats.totalRKAnggota, icon: ClipboardList, color: "text-feedback-success bg-feedback-success-bg" },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {items.map((item) => (
        <Card key={item.label} variant="surface" className="px-4 py-3">
          <div className="flex items-center gap-3">
            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", item.color)}>
              <item.icon className="h-4 w-4" />
            </div>
            <div>
              <p className="text-lg font-bold text-content-primary tabular-nums">{item.count}</p>
              <p className="text-xs text-content-secondary">{item.label}</p>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

// ============================================================================
// LOADING SKELETON
// ============================================================================

function HierarchySkeleton() {
  return (
    <div className="space-y-4" role="status">
      <span className="sr-only">Memuat rencana kinerja…</span>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} aria-hidden="true" aria-label={undefined} className="h-16 rounded-lg" />
        ))}
      </div>
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} aria-hidden="true" aria-label={undefined} className="h-20 rounded-lg" />
      ))}
    </div>
  );
}

// ============================================================================
// RK ANGGOTA ITEM (Level 5)
// ============================================================================

function RKAnggotaItem({ rka }: { rka: RKAnggotaNode }) {
  const firstAnggota = rka.anggota?.[0]?.pegawai;
  const namaPertama = firstAnggota?.namaLengkap ?? "?";
  const totalAnggota = rka.anggota?.length ?? 0;
  const totalAktivitas = rka._count?.aktivitas ?? 0;
  return (
    <div className="flex items-center gap-3 pl-[8.5rem] pr-6 py-2.5 hover:bg-surface-canvas/30 transition-colors border-b border-border-subtle last:border-b-0">
      <div className="w-0.5 h-5 bg-feedback-success/30 shrink-0" />
      <div className="w-1.5 h-1.5 rounded-full bg-feedback-success shrink-0" />
      <AvatarInitials name={namaPertama} size="sm" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm text-content-primary truncate">{rka.name}</p>
          <StatusBadge status={rka.status} />
        </div>
        <p className="text-xs text-content-secondary mt-0.5">
          {rka.code} &middot; {totalAnggota} anggota
          {totalAktivitas > 0 && (
            <span> &middot; {totalAktivitas} aktivitas</span>
          )}
        </p>
      </div>
    </div>
  );
}

// ============================================================================
// PROYEK ITEM (Level 4)
// ============================================================================

function ProyekItem({
  proyek,
  isExpanded,
  onToggle,
}: {
  proyek: RKProyekNode;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const hasChildren = proyek.rkAnggota.length > 0;

  return (
    <div>
      <button
        onClick={onToggle}
        disabled={!hasChildren}
        className={cn(
          "w-full flex items-center gap-3 pl-24 pr-6 py-3 transition-colors text-left border-b border-border-subtle",
          hasChildren ? "hover:bg-surface-canvas/30 cursor-pointer" : "cursor-default",
        )}
      >
        <div className="w-0.5 h-6 bg-feedback-warning/30 shrink-0" />
        {hasChildren ? (
          <div className={cn("transition-transform shrink-0", isExpanded && "rotate-90")}>
            <ChevronRight className="h-3 w-3 text-content-secondary" />
          </div>
        ) : (
          <div className="w-3 shrink-0" />
        )}
        <div className="w-6 h-6 rounded bg-feedback-warning-bg flex items-center justify-center shrink-0">
          <FolderKanban className="h-3 w-3 text-content-accent" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm text-content-primary truncate">{proyek.name}</p>
            <StatusBadge status={proyek.status} />
          </div>
          <p className="text-xs text-content-secondary mt-0.5">
            {proyek.code} &middot; PIC: {proyek.pic.namaLengkap}
            {proyek._count.rkAnggota > 0 && (
              <span> &middot; {proyek._count.rkAnggota} RK Anggota</span>
            )}
          </p>
        </div>
      </button>

      {isExpanded &&
        proyek.rkAnggota.map((rka) => (
          <RKAnggotaItem key={rka.id} rka={rka} />
        ))}
    </div>
  );
}

// ============================================================================
// RK KETUA ITEM (Level 3) — includes Tim info
// ============================================================================

function RKKetuaItem({
  rk,
  expandedProyek,
  onToggleProyek,
  isExpanded,
  onToggle,
}: {
  rk: RKKetuaNode;
  expandedProyek: Set<string>;
  onToggleProyek: (id: string) => void;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const hasChildren = rk.proyek.length > 0;
  const ketua = rk.tim.anggota.find((a) => a.isKetua);

  return (
    <div>
      <button
        onClick={onToggle}
        disabled={!hasChildren}
        className={cn(
          "w-full flex items-center gap-3 pl-14 pr-6 py-3 transition-colors text-left border-b border-border-subtle",
          hasChildren ? "hover:bg-surface-canvas/50 cursor-pointer" : "cursor-default",
        )}
      >
        <div className="w-0.5 h-8 bg-feedback-info/30 shrink-0" />
        {hasChildren ? (
          <div className={cn("transition-transform shrink-0", isExpanded && "rotate-90")}>
            <ChevronRight className="h-3.5 w-3.5 text-content-secondary" />
          </div>
        ) : (
          <div className="w-3.5 shrink-0" />
        )}
        <div className="w-7 h-7 rounded-md bg-feedback-info-bg flex items-center justify-center shrink-0">
          <FileText className="h-3.5 w-3.5 text-feedback-info" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-content-primary truncate">{rk.name}</p>
            <StatusBadge status={rk.status} />
          </div>
          <p className="text-xs text-content-secondary mt-0.5">
            {rk.code} &middot;{" "}
            <Users className="inline h-3 w-3 -mt-0.5" /> {rk.tim.name}
            {ketua && <span> &middot; Ketua: {ketua.pegawai.namaLengkap}</span>}
            {rk._count.proyek > 0 && (
              <span> &middot; {rk._count.proyek} Proyek</span>
            )}
          </p>
        </div>
      </button>

      {isExpanded &&
        rk.proyek.map((proyek) => (
          <ProyekItem
            key={proyek.id}
            proyek={proyek}
            isExpanded={expandedProyek.has(proyek.id)}
            onToggle={() => onToggleProyek(proyek.id)}
          />
        ))}
    </div>
  );
}

// ============================================================================
// IKU CARD (Level 1-2)
// ============================================================================

function IKUCard({
  iku,
  expandedRK,
  expandedProyek,
  onToggleRK,
  onToggleProyek,
  isExpanded,
  onToggle,
}: {
  iku: RKIKUNode;
  expandedRK: Set<string>;
  expandedProyek: Set<string>;
  onToggleRK: (id: string) => void;
  onToggleProyek: (id: string) => void;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const hasChildren = iku.rkKetua.length > 0;

  return (
    <Card variant="surface" className="overflow-hidden">
      <button
        onClick={onToggle}
        disabled={!hasChildren}
        className={cn(
          "w-full flex items-center gap-4 px-6 py-4 transition-colors text-left",
          hasChildren ? "hover:bg-surface-canvas/50 cursor-pointer" : "cursor-default",
        )}
      >
        {hasChildren ? (
          <div className={cn("transition-transform shrink-0", isExpanded && "rotate-90")}>
            <ChevronRight className="h-4 w-4 text-content-secondary" />
          </div>
        ) : (
          <div className="w-4 shrink-0" />
        )}
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
          <Target className="h-4 w-4 text-primary-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-content-primary truncate">{iku.name}</p>
            {iku.tim && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant="outline" className="shrink-0 text-[10px] font-normal border-border-subtle text-content-secondary">
                      <Users className="h-3 w-3 mr-1" />
                      {iku.tim.name}
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>Tim terkait: {iku.tim.name}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
          <p className="text-xs text-content-secondary mt-0.5">
            {iku.code} &middot; Target {iku.target}% &middot; {iku._count.rkKetua} RK Ketua
          </p>
        </div>
      </button>

      {isExpanded && hasChildren && (
        <div className="border-t border-border-subtle">
          {iku.rkKetua.map((rk) => (
            <RKKetuaItem
              key={rk.id}
              rk={rk}
              expandedProyek={expandedProyek}
              onToggleProyek={onToggleProyek}
              isExpanded={expandedRK.has(rk.id)}
              onToggle={() => onToggleRK(rk.id)}
            />
          ))}
        </div>
      )}
    </Card>
  );
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function RencanaKinerjaPage() {
  // Periode selection
  const { data: periodeRes, isLoading: loadingPeriode } = usePeriodeList();
  const periodes = periodeRes?.data ?? [];
  const activePeriode = periodes.find((p) => p.isActive);
  const [selectedPeriodeId, setSelectedPeriodeId] = useState<string>("");

  const periodeId = selectedPeriodeId || activePeriode?.id || "";

  // Hierarchy data
  const {
    data: hierarchyRes,
    isLoading: loadingHierarchy,
    isError,
  } = useRencanaKinerjaHierarchy({ periodeId });
  const ikuList = hierarchyRes?.data ?? [];

  // Expand/collapse state
  const [expandedIKU, setExpandedIKU] = useState<Set<string>>(new Set());
  const [expandedRK, setExpandedRK] = useState<Set<string>>(new Set());
  const [expandedProyek, setExpandedProyek] = useState<Set<string>>(new Set());

  const toggle = (set: Set<string>, id: string): Set<string> => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };

  const expandAll = () => {
    const allIKU = new Set(ikuList.map((iku) => iku.id));
    const allRK = new Set(
      ikuList.flatMap((iku) => iku.rkKetua.map((rk) => rk.id)),
    );
    const allProyek = new Set(
      ikuList.flatMap((iku) =>
        iku.rkKetua.flatMap((rk) => rk.proyek.map((p) => p.id)),
      ),
    );
    setExpandedIKU(allIKU);
    setExpandedRK(allRK);
    setExpandedProyek(allProyek);
  };

  const collapseAll = () => {
    setExpandedIKU(new Set());
    setExpandedRK(new Set());
    setExpandedProyek(new Set());
  };

  const isAllExpanded =
    ikuList.length > 0 && expandedIKU.size === ikuList.length;

  const isLoading = loadingPeriode || loadingHierarchy;

  return (
    <>
      <div className="space-y-5">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 justify-between">
          <div className="flex items-center gap-3">
            <Select
              value={periodeId}
              onValueChange={setSelectedPeriodeId}
              disabled={loadingPeriode}
            >
              <SelectTrigger aria-label="Pilih periode" className="w-[220px] border-border-subtle">
                <SelectValue placeholder={loadingPeriode ? "Memuat..." : "Pilih Periode"} />
              </SelectTrigger>
              <SelectContent>
                {periodes.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                    {p.isActive && (
                      <Badge variant="outline" className="ml-2 text-[10px] border-feedback-success/30 text-content-primary bg-feedback-success-bg">
                        Aktif
                      </Badge>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {ikuList.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="border-border-subtle"
              onClick={isAllExpanded ? collapseAll : expandAll}
            >
              <ListTree className="h-4 w-4" />
              {isAllExpanded ? "Tutup Semua" : "Buka Semua"}
            </Button>
          )}
        </div>

        {/* Content */}
        {isLoading ? (
          <HierarchySkeleton />
        ) : isError ? (
          <Card variant="surface">
            <EmptyState
              title="Gagal memuat data"
              description="Terjadi kesalahan saat memuat hierarki rencana kinerja. Silakan coba lagi."
            />
          </Card>
        ) : !periodeId ? (
          <Card variant="surface">
            <EmptyState
              title="Pilih Periode"
              description="Silakan pilih periode kinerja untuk melihat hierarki rencana kinerja."
              icon={Target}
            />
          </Card>
        ) : ikuList.length === 0 ? (
          <Card variant="surface">
            <EmptyState
              title="Belum ada data"
              description="Belum ada IKU yang terdaftar pada periode ini. Silakan tambahkan IKU terlebih dahulu."
              icon={Target}
            />
          </Card>
        ) : (
          <>
            {/* Summary stats */}
            <HierarchySummary data={ikuList} />

            {/* Hierarchy Tree */}
            <div className="space-y-3">
              {ikuList.map((iku) => (
                <IKUCard
                  key={iku.id}
                  iku={iku}
                  expandedRK={expandedRK}
                  expandedProyek={expandedProyek}
                  onToggleRK={(id) => setExpandedRK(toggle(expandedRK, id))}
                  onToggleProyek={(id) => setExpandedProyek(toggle(expandedProyek, id))}
                  isExpanded={expandedIKU.has(iku.id)}
                  onToggle={() => setExpandedIKU(toggle(expandedIKU, iku.id))}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
