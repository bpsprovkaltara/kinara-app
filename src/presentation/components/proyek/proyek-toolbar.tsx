"use client";

/**
 * Komponen: ProyekToolbar
 * Tanggung jawab: Toolbar halaman proyek — tab view mode, search, filter status, tombol tambah.
 * Semua state dan handler dioper dari page via props.
 */

import { Search, Plus, X, List, Columns3, GanttChart, Calendar, Download } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/registry-ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";

type ViewMode = "table" | "kanban" | "calendar" | "gantt";

const viewModes: { value: ViewMode; label: string; icon: typeof List }[] = [
  { value: "table", label: "Table", icon: List },
  { value: "kanban", label: "Board", icon: Columns3 },
  { value: "calendar", label: "Calendar", icon: Calendar },
  { value: "gantt", label: "Gantt", icon: GanttChart },
];

interface ProyekToolbarProps {
  /** Nilai pencarian saat ini. */
  searchQuery: string;
  /** Callback saat nilai pencarian berubah. */
  onSearchChange: (value: string) => void;
  /** Status filter aktif ("all" atau kode status). */
  filterStatus: string;
  /** Callback saat filter status berubah. */
  onFilterChange: (value: string) => void;
  /** Tab view mode yang sedang aktif. */
  activeView: ViewMode;
  /** Callback saat tab view mode berganti. */
  onViewChange: (view: ViewMode) => void;
  /** Handler keyboard untuk navigasi tab view mode. */
  onViewTabKeyDown: (e: React.KeyboardEvent) => void;
  /** Callback saat tombol "Tambah Proyek" diklik. */
  onCreate?: () => void;
  /** Callback saat tombol kontekstual "Impor dari KIPAPP" diklik (Ketua Tim aktif / KEPALA / UMUM). */
  onImportKipapp?: () => void;
}

/** Toolbar navigasi + aksi di halaman proyek. */
export function ProyekToolbar({
  searchQuery,
  onSearchChange,
  filterStatus,
  onFilterChange,
  activeView,
  onViewChange,
  onViewTabKeyDown,
  onCreate,
  onImportKipapp,
}: ProyekToolbarProps) {
  return (
    <SectionCard noPadding>
      <div role="toolbar" aria-label="Toolbar proyek">
      {/* Tab view mode */}
      <div
        className="flex items-center gap-1 px-5 pt-4 pb-0"
        role="tablist"
        aria-label="Tampilan proyek"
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
                    aria-selected={isActive}
                    aria-label={mode.label}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => onViewChange(mode.value)}
                    className={`relative flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors duration-fast ease-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 rounded-t-md ${isActive
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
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

      {/* Separator */}
      <div className="border-t border-border" />

      {/* Search + Filter + Action */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-3">
        <div className="relative w-full sm:w-[220px] shrink-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input
            placeholder="Cari proyek..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-9 border-border rounded-lg"
            aria-label="Cari proyek"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <Select value={filterStatus} onValueChange={onFilterChange}>
            <SelectTrigger
              aria-label="Filter status"
              className={cn(
                "w-full sm:w-[180px] h-9 border-border rounded-lg transition-colors",
                filterStatus !== "all" && "border-border-strong bg-muted",
              )}
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="DRAFT">Draft</SelectItem>
              <SelectItem value="BERJALAN">Berjalan</SelectItem>
              <SelectItem value="SELESAI">Selesai</SelectItem>
              <SelectItem value="DIBATALKAN">Dibatalkan</SelectItem>
            </SelectContent>
          </Select>
          {filterStatus !== "all" && (
            <button
              onClick={() => onFilterChange("all")}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors whitespace-nowrap rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-3 w-3" />
              Reset filter
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onImportKipapp && (
            <Button
              type="button"
              variant="outline"
              onClick={onImportKipapp}
              className="whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              Impor dari KIPAPP
            </Button>
          )}
          {onCreate && (
            <Button
              onClick={onCreate}
              className="whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Tambah Proyek
            </Button>
          )}
        </div>
      </div>
      </div>
    </SectionCard>
  );
}
