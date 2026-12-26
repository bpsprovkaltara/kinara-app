"use client";

/**
 * Komponen: TaskToolbar
 * Tanggung jawab: Toolbar halaman task — tab view mode, search, filter chip
 * (tim, siklus, kegiatan, status), segmented filter pelaksana, toggle group by tim,
 * tombol Tambah Aktivitas, dan tombol reset filter.
 * Semua state dan handler dioper dari TaskPage via props.
 */

import {
  Plus,
  Search,
  Send,
  X,
  List,
  Columns3,
  Calendar as CalendarIcon,
  Layers,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { Input } from "@/presentation/components/registry-ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/registry-ui/tooltip";
import {
  FilterChip,
  type FilterChipOption,
} from "@/presentation/components/shared/filter-chip";

type ViewMode = "table" | "kanban" | "calendar";
/** Skop pelaksana: semua / tugas saya / tugas anggota */
type AssigneeScope = "all" | "mine" | "members";

const viewModes: { value: ViewMode; label: string; icon: typeof List }[] = [
  { value: "table", label: "Table", icon: List },
  { value: "kanban", label: "Board", icon: Columns3 },
  { value: "calendar", label: "Calendar", icon: CalendarIcon },
];

const STATUS_FILTER_OPTIONS = [
  { value: "TODO", label: "To Do" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "REVIEW", label: "Review" },
  { value: "REVISI", label: "Revisi" },
  { value: "DONE", label: "Selesai" },
  { value: "BLOCKED", label: "Blocked" },
];

/** Opsi kegiatan untuk chip filter */
export interface KegiatanOption {
  id: string;
  code: string;
  name: string;
}

/** Opsi tim untuk chip filter */
export interface TimOption {
  id: string;
  name: string;
}

/** Opsi siklus penugasan untuk chip filter */
export interface SiklusOption {
  id: string;
  label: string;
}

export interface TaskToolbarProps {
  /** Mode tampilan aktif */
  activeView: ViewMode;
  onViewChange: (v: ViewMode) => void;
  onViewTabKeyDown: (e: React.KeyboardEvent) => void;

  /** State search */
  searchQuery: string;
  onSearchChange: (v: string) => void;

  /** Filter status */
  statusFilter: string;
  onStatusFilterChange: (v: string) => void;

  /** Filter kegiatan */
  kegiatanFilter: string;
  onKegiatanFilterChange: (v: string) => void;

  /** Filter tim */
  timFilter: string;
  onTimFilterChange: (v: string) => void;

  /** Filter siklus */
  siklusFilter: string;
  onSiklusFilterChange: (v: string) => void;

  /** Skop pelaksana (hanya relevan untuk ketua tim) */
  assigneeScope: AssigneeScope;
  onAssigneeScopeChange: (v: AssigneeScope) => void;

  /** Mode group by tim */
  groupByTim: boolean;
  onGroupByTimChange: (v: boolean) => void;

  /** Apakah pengguna adalah ketua tim */
  isKetuaTim: boolean;

  /** Apakah ada filter aktif */
  hasFilter: boolean;

  /** Callback reset semua filter */
  onResetFilter: () => void;

  /** Callback buka dialog tambah aktivitas */
  onCreate?: () => void;

  /** Jumlah aktivitas setelah filter client-side */
  filteredCount: number;
  /** Total aktivitas dari server */
  totalAktivitas: number;

  /** Opsi-opsi dropdown */
  kegiatanOptions: KegiatanOption[];
  timOptions: TimOption[];
  siklusOptions: SiklusOption[];

  /** Jumlah aktivitas layak milik sendiri berstatus Belum dikirim / Perlu kirim ulang */
  kipappReadyCount?: number;
  /** Callback mulai kirim massal ke KIPAPP */
  onBulkKirimKipapp?: () => void;
  /** Apakah kirim massal sedang berlangsung */
  isBulkKirimRunning?: boolean;
}

/**
 * Toolbar halaman task: tab view mode, search, filter chip, dan tombol aksi.
 */
export function TaskToolbar({
  activeView,
  onViewChange,
  onViewTabKeyDown,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  kegiatanFilter,
  onKegiatanFilterChange,
  timFilter,
  onTimFilterChange,
  siklusFilter,
  onSiklusFilterChange,
  assigneeScope,
  onAssigneeScopeChange,
  groupByTim,
  onGroupByTimChange,
  isKetuaTim,
  hasFilter,
  onResetFilter,
  onCreate,
  filteredCount,
  totalAktivitas,
  kegiatanOptions,
  timOptions,
  siklusOptions,
  kipappReadyCount = 0,
  onBulkKirimKipapp,
  isBulkKirimRunning = false,
}: TaskToolbarProps) {
  return (
    <Card
      className="overflow-hidden"
      role="toolbar"
      aria-label="Toolbar aktivitas"
    >
      <div
        className="flex items-center gap-1 px-5 pt-4 pb-0"
        role="tablist"
        aria-label="Tampilan aktivitas"
        onKeyDown={onViewTabKeyDown}
      >
        <TooltipProvider delayDuration={300}>
          {viewModes.map((mode) => {
            const Icon = mode.icon;
            const isActive = activeView === mode.value;
            return (
              <Tooltip key={mode.value}>
                <TooltipTrigger asChild>
                  <button
                    role="tab"
                    // Label teks disembunyikan di bawah sm; nama aksesibel tetap ada.
                    aria-label={mode.label}
                    aria-selected={isActive}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => onViewChange(mode.value)}
                    className={`relative flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors duration-fast ease-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 rounded-t-md ${isActive
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-content-secondary"
                      }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{mode.label}</span>
                    {/* Garis aktif selalu dirender agar bisa memudar/melebar, bukan muncul tiba-tiba. */}
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0 left-2 right-2 h-0.5 bg-primary rounded-full transition-[opacity,transform] duration-200 ease-out ${isActive ? "opacity-100 scale-x-100" : "opacity-0 scale-x-50"}`}
                    />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="sm:hidden">
                  {mode.label}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </TooltipProvider>
      </div>

      <div className="border-t border-border" />

      <div className="px-5 py-3 space-y-3">
        {/* Baris atas: pencarian (kiri) + counter hasil + tombol tambah (kanan) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-[220px] shrink-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari aktivitas..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 h-9 border-border rounded-lg"
              aria-label="Cari aktivitas"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              {filteredCount} dari {totalAktivitas} aktivitas
            </span>
            {onBulkKirimKipapp && (
              <div className="flex items-center gap-2">
                <Badge
                  variant="outline"
                  className="rounded-full text-xs font-medium whitespace-nowrap"
                >
                  {kipappReadyCount} siap dikirim
                </Badge>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onBulkKirimKipapp}
                  disabled={kipappReadyCount === 0 || isBulkKirimRunning}
                  className="whitespace-nowrap"
                >
                  <Send className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  Kirim semua yang siap dikirim
                </Button>
              </div>
            )}
            {onCreate && <Button
              onClick={onCreate}
              className="whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tambah Aktivitas
            </Button>}
          </div>
        </div>

        {/* Baris kontrol: filter pelaksana (ketua saja) + toggle group by tim */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented filter Semua / Tugas saya / Tugas anggota — hanya untuk ketua tim */}
          {isKetuaTim && (
            <div
              className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5 gap-0.5"
              role="group"
              aria-label="Filter pelaksana"
            >
              {(
                [
                  { value: "all", label: "Semua" },
                  { value: "mine", label: "Tugas saya" },
                  { value: "members", label: "Tugas anggota" },
                ] as { value: AssigneeScope; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => onAssigneeScopeChange(opt.value)}
                  className={cn(
                    "px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap",
                    assigneeScope === opt.value
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-content-secondary",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* Toggle group by tim — tersedia untuk semua peran */}
          {(activeView === "table" || activeView === "kanban") && (
            <button
              onClick={() => onGroupByTimChange(!groupByTim)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                groupByTim
                  ? "border-border-strong bg-primary/5 text-content-secondary"
                  : "border-border bg-muted/40 text-muted-foreground hover:text-content-secondary",
              )}
              aria-pressed={groupByTim}
            >
              <Layers className="h-3.5 w-3.5" />
              Group by tim
            </button>
          )}
        </div>

        {/* Baris chip filter */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Filter Tim — server-side, mengontrol tampilan chip Siklus */}
          <FilterChip
            label="Tim"
            searchable
            searchPlaceholder="Cari tim..."
            value={timFilter === "all" ? undefined : timFilter}
            options={timOptions.map((t): FilterChipOption => ({
              value: t.id,
              label: t.name,
            }))}
            onChange={(v) => onTimFilterChange(v ?? "all")}
          />
          {/* Chip Siklus hanya muncul setelah tim dipilih */}
          {timFilter !== "all" && (
            <FilterChip
              label="Siklus"
              value={siklusFilter === "all" ? undefined : siklusFilter}
              options={siklusOptions.map((s): FilterChipOption => ({
                value: s.id,
                label: s.label,
              }))}
              onChange={(v) => onSiklusFilterChange(v ?? "all")}
              emptyText="Belum ada siklus"
            />
          )}
          {/* Filter Kegiatan — opsi dipersempit dari aktivitas hasil filter tim/siklus */}
          <FilterChip
            label="Kegiatan"
            searchable
            searchPlaceholder="Cari kegiatan..."
            value={kegiatanFilter === "all" ? undefined : kegiatanFilter}
            options={kegiatanOptions.map((k): FilterChipOption => ({
              value: k.id,
              label: `${k.code} — ${k.name}`,
            }))}
            onChange={(v) => onKegiatanFilterChange(v ?? "all")}
            disabled={kegiatanOptions.length === 0}
            emptyText="Tidak ada kegiatan"
          />
          {/* Filter Status */}
          <FilterChip
            label="Status"
            value={statusFilter === "all" ? undefined : statusFilter}
            options={STATUS_FILTER_OPTIONS.map((o): FilterChipOption => ({
              value: o.value,
              label: o.label,
            }))}
            onChange={(v) => onStatusFilterChange(v ?? "all")}
          />
          {/* Tombol reset — hanya tampil bila ada filter aktif */}
          {hasFilter && (
            <button
              onClick={onResetFilter}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors whitespace-nowrap"
            >
              <X className="h-3 w-3" />
              Reset filter
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}
