"use client";

/**
 * Komponen: TaskToolbar
 * Tanggung jawab: Toolbar halaman task dalam tiga baris — (1) tab view mode dan
 * aksi Kirim/Tambah, (2) search, filter pelaksana, group by tim, chip tim/siklus/
 * kegiatan, reset, dan jumlah hasil, (3) filter status beserta jumlah aktivitasnya.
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
  { value: "TODO", label: "To Do", dot: "bg-muted-foreground" },
  { value: "IN_PROGRESS", label: "In Progress", dot: "bg-info" },
  { value: "REVIEW", label: "Review", dot: "bg-primary" },
  { value: "REVISI", label: "Revisi", dot: "bg-warning" },
  { value: "DONE", label: "Selesai", dot: "bg-success" },
  { value: "BLOCKED", label: "Blocked", dot: "bg-destructive" },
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
  /** Jumlah per status di semua halaman menurut filter lain; kosong = angka tidak ditampilkan */
  statusCounts?: Record<string, number>;

  /** Opsi-opsi dropdown */
  kegiatanOptions: KegiatanOption[];
  timOptions: TimOption[];
  siklusOptions: SiklusOption[];

  /** Jumlah aktivitas layak milik sendiri berstatus Belum dikirim / Perlu kirim ulang */
  kipappReadyCount?: number;
  hasMultiplePages?: boolean;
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
  statusCounts,
  kegiatanOptions,
  timOptions,
  siklusOptions,
  kipappReadyCount = 0,
  hasMultiplePages,
  onBulkKirimKipapp,
  isBulkKirimRunning = false,
}: TaskToolbarProps) {
  return (
    <Card
      className="overflow-hidden"
      role="toolbar"
      aria-label="Toolbar aktivitas"
    >
      {/* Baris 1: tab tampilan + aksi. Di ponsel, Kirim turun ke baris sendiri. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-5 pt-2">
        <div
          className="flex items-center gap-1"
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
        {onBulkKirimKipapp && (
          <div className="order-3 flex w-full items-center gap-2 pb-2 sm:order-none sm:ml-auto sm:w-auto">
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
              aria-label={hasMultiplePages ? "Kirim semua yang siap dikirim di halaman ini" : "Kirim semua yang siap dikirim"}
              className="whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" aria-hidden />
              <span>
                {hasMultiplePages ? "Kirim di halaman ini" : <>Kirim semua<span className="hidden sm:inline"> yang siap dikirim</span></>}
              </span>
            </Button>
          </div>
        )}
        {onCreate && (
          <Button
            size="sm"
            onClick={onCreate}
            aria-label="Tambah Aktivitas"
            className={cn("mb-2 ml-auto whitespace-nowrap", onBulkKirimKipapp && "sm:ml-0")}
          >
            <Plus className="h-4 w-4" aria-hidden />
            <span>
              Tambah<span className="hidden sm:inline"> Aktivitas</span>
            </span>
          </Button>
        )}
      </div>

      <div className="space-y-2 px-5 py-3">
        {/* Baris 2: pencarian, pengelompokan, filter, dan jumlah hasil */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full shrink-0 sm:w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari aktivitas..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 h-8 border-border rounded-lg"
              aria-label="Cari aktivitas"
            />
          </div>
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
                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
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
          <span className="ml-auto text-sm text-muted-foreground whitespace-nowrap">
            {filteredCount} dari {totalAktivitas} aktivitas
          </span>
        </div>

        {/* Baris 3: filter status; ketuk sekali untuk menyaring, sekali lagi untuk melepas */}
        <div role="group" aria-label="Filter status" className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTER_OPTIONS.map((opt) => {
            const isActive = statusFilter === opt.value;
            const count = statusCounts && (statusCounts[opt.value] ?? 0);
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => onStatusFilterChange(isActive ? "all" : opt.value)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-fast ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "border-primary/40 bg-primary/10 text-content-primary"
                    : "border-border bg-card text-content-secondary hover:border-border-strong hover:text-content-primary",
                )}
              >
                <span className={cn("h-2 w-2 rounded-full", opt.dot)} aria-hidden="true" />
                {opt.label}
                {count !== undefined && (
                  <span className="font-semibold tabular-nums text-content-primary">{count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
