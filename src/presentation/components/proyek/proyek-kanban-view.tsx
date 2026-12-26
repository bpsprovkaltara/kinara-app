"use client";


/**
 * Modul: Komponen: proyek-kanban-view.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  type DropAnimation,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import {
  Calendar,
  FolderKanban,
  GripVertical,
  Loader2,
  Pencil,
  Trash2,
  UserPlus,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FADE_IN } from "@/presentation/components/shared/motion";
import { usePrefersReducedMotion } from "@/presentation/hooks/use-prefers-reduced-motion";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/registry-ui/tooltip";

/** Animasi jatuh DragOverlay memakai token gerak DS (base 200ms, ease-out). */
const KANBAN_DROP_ANIMATION: DropAnimation = { duration: 200, easing: "cubic-bezier(0.16, 1, 0.3, 1)" };

type StatusProyek = "DRAFT" | "BERJALAN" | "SELESAI" | "DIBATALKAN";

const COLUMNS: {
  id: StatusProyek;
  label: string;
  color: string;
  bg: string;
  dot: string;
}[] = [
  {
    id: "DRAFT",
    label: "Draft",
    color: "border-border-strong",
    bg: "bg-muted",
    dot: "bg-content-tertiary",
  },
  {
    id: "BERJALAN",
    label: "Berjalan",
    color: "border-info",
    bg: "bg-info-bg",
    dot: "bg-info",
  },
  {
    id: "SELESAI",
    label: "Selesai",
    color: "border-success",
    bg: "bg-success-bg",
    dot: "bg-success",
  },
  {
    id: "DIBATALKAN",
    label: "Dibatalkan",
    color: "border-destructive/60",
    bg: "bg-error-bg",
    dot: "bg-destructive",
  },
];

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

function formatDateRange(start?: string | null, end?: string | null): string {
  const s = formatDate(start);
  const e = formatDate(end);
  if (s === "—" && e === "—") return "—";
  if (s === "—") return `s.d. ${e}`;
  if (e === "—") return `${s} s.d.`;
  return `${s} – ${e}`;
}

// --- Draggable Card ---
function ProyekKanbanCard({
  proyek,
  col,
  onEdit,
  onDelete,
}: {
  proyek: any;
  col: (typeof COLUMNS)[number];
  onEdit?: (proyek: any) => void;
  onDelete?: (proyek: any) => void;
}) {
  // Kartu sumber tidak ikut digeser: DragOverlay sudah menampilkan bayangan yang
  // mengikuti kursor, jadi kartu asal cukup jadi placeholder redup (tanpa gerak ganda).
  const { attributes, listeners, setNodeRef, isDragging } =
    useDraggable({ id: proyek.id, data: { proyek }, disabled: !onEdit });

  const picName = proyek.pic?.namaLengkap ?? "—";
  const timName = proyek.rkKetua?.tim?.name ?? "—";
  const rkCount = proyek._count?.rkAnggota ?? 0;
  const dateRange = formatDateRange(proyek.startDate, proyek.endDate);
  const isComplete = col.id === "SELESAI";
  const isCancelled = col.id === "DIBATALKAN";

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "group select-none rounded-xl border-l-[3px] bg-card p-4 shadow-sm transition-[box-shadow,transform,opacity] duration-fast ease-out hover:-translate-y-0.5 hover:shadow-md active:cursor-grabbing",
        col.color,
        (isComplete || isCancelled) && "opacity-75",
        isDragging && "opacity-40 shadow-lg",
      )}
    >
      <div {...(onEdit ? attributes : {})} {...listeners} className="cursor-grab">
        <div className="flex items-start gap-2">
          {onEdit && <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-content-tertiary" />}
          <div className="min-w-0 flex-1">
            <p
              className={cn(
                "mb-1 cursor-pointer text-sm font-medium hover:underline",
                (isComplete || isCancelled)
                  ? "text-muted-foreground line-through"
                  : "text-foreground",
              )}
              onClick={(e) => {
                e.stopPropagation();
                onEdit?.(proyek);
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {proyek.name}
            </p>
            <p className="mb-2 text-[11px] text-muted-foreground">{proyek.code}</p>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <AvatarInitials name={picName} size="sm" />
                <span className="truncate">{picName}</span>
              </div>
              <span className="text-content-tertiary">•</span>
              <span className="truncate">{timName}</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <Calendar className="h-3 w-3 shrink-0" />
                {dateRange}
              </span>
              {rkCount > 0 && (
                <Badge
                  variant="secondary"
                  className="h-5 shrink-0 px-1.5 text-[10px]"
                >
                  {rkCount} RK
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Hover actions */}
      {onEdit && onDelete && (
        <div className="mt-2 flex items-center gap-1 border-t border-border-subtle pt-2 opacity-0 transition-opacity group-hover:opacity-100">
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  asChild
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <Link href={`/proyek/${proyek.id}?tab=anggota`}>
                    <UserPlus className="h-3.5 w-3.5 text-muted-foreground" />
                  </Link>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Tambah Anggota</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit?.(proyek);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Edit</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(proyek);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Hapus</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      )}
    </div>
  );
}

// --- Droppable Column ---
function ProyekKanbanColumn({
  col,
  columnProyek,
  onEdit,
  onDelete,
}: {
  col: (typeof COLUMNS)[number];
  columnProyek: any[];
  onEdit?: (proyek: any) => void;
  onDelete?: (proyek: any) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id });

  return (
    <div className="min-w-[300px] max-w-[340px] flex-1">
      {/* Column header */}
      <div className="mb-3 flex items-center gap-2">
        <div className={cn("h-2.5 w-2.5 rounded-full", col.dot)} />
        <h3 className="text-sm font-semibold text-foreground">{col.label}</h3>
        <Badge variant="secondary" className="text-xs">
          {columnProyek.length}
        </Badge>
      </div>

      {/* Cards drop zone */}
      <div
        ref={setNodeRef}
        className={cn(
          "-m-1 min-h-[80px] space-y-3 rounded-xl p-1 transition-[background-color,box-shadow] duration-fast ease-out",
          col.bg,
          isOver && "ring-2 ring-inset ring-border-strong",
        )}
      >
        {columnProyek.map((proyek) => (
          <ProyekKanbanCard
            key={proyek.id}
            proyek={proyek}
            col={col}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
        {columnProyek.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <FolderKanban className="mb-2 h-10 w-10 text-content-tertiary" />
            <p className="text-sm text-content-tertiary">Tidak ada proyek</p>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Ghost card for DragOverlay ---
function GhostCard({ proyek }: { proyek: any }) {
  const picName = proyek.pic?.namaLengkap ?? "—";
  const dateRange = formatDateRange(proyek.startDate, proyek.endDate);
  const rkCount = proyek._count?.rkAnggota ?? 0;

  return (
    <Card className="w-[300px] rotate-2 cursor-grabbing border-border-strong bg-card p-4 shadow-xl opacity-95">
      <p className="text-sm font-medium text-foreground">{proyek.name}</p>
      <p className="mb-2 text-[11px] text-muted-foreground">{proyek.code}</p>
      <div className="flex items-center gap-2">
        <AvatarInitials name={picName} size="sm" />
        <span className="text-[11px] text-muted-foreground">{picName}</span>
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{dateRange}</span>
        {rkCount > 0 && (
          <Badge variant="secondary" className="text-[10px]">
            {rkCount} RK
          </Badge>
        )}
      </div>
    </Card>
  );
}

// --- Main component ---
export interface ProyekKanbanViewProps {
  proyekList: any[];
  isLoading: boolean;
  onEdit?: (proyek: any) => void;
  onDelete?: (proyek: any) => void;
  onStatusChange?: (proyekId: string, newStatus: string) => void;
}

/** Komponen: ProyekKanbanView. */
export function ProyekKanbanView({
  proyekList,
  isLoading,
  onEdit,
  onDelete,
  onStatusChange,
}: ProyekKanbanViewProps) {
  const [activeProyek, setActiveProyek] = useState<any>(null);
  const dndContextId = useId();
  const reducedMotion = usePrefersReducedMotion();

  const grouped = useMemo(() => {
    const map: Record<StatusProyek, any[]> = {
      DRAFT: [],
      BERJALAN: [],
      SELESAI: [],
      DIBATALKAN: [],
    };
    for (const proyek of proyekList) {
      const status = (proyek.status ?? "DRAFT") as StatusProyek;
      if (map[status]) {
        map[status].push(proyek);
      } else {
        map.DRAFT.push(proyek);
      }
    }
    return map;
  }, [proyekList]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  function handleDragStart({ active }: DragStartEvent) {
    const proyek = proyekList.find((p) => p.id === active.id);
    setActiveProyek(proyek ?? null);
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveProyek(null);
    if (!over) return;
    const proyek = proyekList.find((p) => p.id === active.id);
    if (!proyek || proyek.status === over.id) return;
    onStatusChange?.(proyek.id, over.id as string);
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="mb-4 h-10 w-10 animate-spin text-content-tertiary" />
        <p className="text-sm text-muted-foreground">Memuat proyek...</p>
      </div>
    );
  }

  return (
    <DndContext
      id={dndContextId}
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className={cn("overflow-x-auto pb-4", FADE_IN)}>
        <div className="flex min-w-max gap-4">
          {COLUMNS.map((col) => (
            <ProyekKanbanColumn
              key={col.id}
              col={col}
              columnProyek={grouped[col.id]}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      </div>

      <DragOverlay dropAnimation={reducedMotion ? null : KANBAN_DROP_ANIMATION}>
        {activeProyek ? <GhostCard proyek={activeProyek} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
