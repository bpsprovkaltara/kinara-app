"use client";


/**
 * Modul: Komponen: task-kanban-view.tsx
 * Tanggung jawab: Tampilan kanban board untuk aktivitas.
 * Fitur tambahan: spine warna tim, chip tim, dan badge "Saya" pada kartu.
 */

import { useId, useMemo, useState } from "react";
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
  Activity,
  Calendar,
  GripVertical,
  Loader2,
  Paperclip,
  Pencil,
  Target,
  Trash2,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FADE_IN } from "@/presentation/components/shared/motion";
import { usePrefersReducedMotion } from "@/presentation/hooks/use-prefers-reduced-motion";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { TimTag } from "@/presentation/components/shared/tim-tag";
import { getTeamColor } from "@/shared/utils/team-color";
import { shouldShowMineBadge } from "@/presentation/components/task/task-ownership";

/** Animasi jatuh DragOverlay memakai token gerak DS (base 200ms, ease-out). */
const KANBAN_DROP_ANIMATION: DropAnimation = { duration: 200, easing: "cubic-bezier(0.16, 1, 0.3, 1)" };

type AktivitasStatus =
  | "TODO"
  | "IN_PROGRESS"
  | "REVIEW"
  | "REVISI"
  | "DONE"
  | "BLOCKED";

const COLUMNS: {
  id: AktivitasStatus;
  label: string;
  color: string;
  bg: string;
  dot: string;
}[] = [
  {
    id: "TODO",
    label: "To Do",
    color: "border-border-strong",
    bg: "bg-muted/50",
    dot: "bg-muted-foreground",
  },
  {
    id: "IN_PROGRESS",
    label: "In Progress",
    color: "border-info/40",
    bg: "bg-info-bg",
    dot: "bg-info",
  },
  {
    id: "REVIEW",
    label: "Review",
    color: "border-primary/40",
    bg: "bg-primary/5",
    dot: "bg-primary",
  },
  {
    id: "REVISI",
    label: "Revisi",
    color: "border-warning/40",
    bg: "bg-warning-bg",
    dot: "bg-warning",
  },
  {
    id: "DONE",
    label: "Selesai",
    color: "border-success/40",
    bg: "bg-success-bg",
    dot: "bg-success",
  },
  {
    id: "BLOCKED",
    label: "Blocked",
    color: "border-destructive/40",
    bg: "bg-destructive/10",
    dot: "bg-destructive",
  },
];

const WORKFLOW_ENDPOINT_STATUSES = new Set<AktivitasStatus>(["REVIEW", "DONE"]);

const JENIS_LABELS: Record<string, string> = {
  LAPORAN: "Laporan",
  PRESENTASI: "Presentasi",
  RAPAT_KOORDINASI: "Rapat / Koordinasi",
  DOKUMEN_ADMINISTRASI: "Dokumen / Administrasi",
  PENGAWASAN_LAPANGAN: "Pengawasan Lapangan",
};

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

function getPelaksana(task: any) {
  return task.rkAnggota?.rkAnggota?.anggota?.[0]?.pegawai ?? null;
}

function AktivitasKanbanCard({
  task,
  col,
  rkAnggotaList,
  onEdit,
  onDelete,
  onPelaksanaan,
  currentPegawaiId,
  showMineBadge,
}: {
  task: any;
  col: (typeof COLUMNS)[number];
  rkAnggotaList: any[];
  onEdit?: (task: any) => void;
  onDelete?: (task: any) => void;
  onPelaksanaan?: (task: any) => void;
  currentPegawaiId?: string | null;
  showMineBadge?: boolean;
}) {
  // Kartu sumber tidak ikut digeser: DragOverlay sudah menampilkan bayangan yang
  // mengikuti kursor, jadi kartu asal cukup jadi placeholder redup (tanpa gerak ganda).
  const { attributes, listeners, setNodeRef, isDragging } =
    useDraggable({ id: task.id, data: { task }, disabled: !onEdit });

  const pelaksana = getPelaksana(task);
  const pelaksanaName = pelaksana?.namaLengkap ?? "—";
  const rkAnggota = rkAnggotaList.find(
    (rk: any) => rk.id === task.rkAnggota?.rkAnggotaId,
  );
  const rkLabel = rkAnggota?.code ?? task.code;
  const dateRange = formatDateRange(task.startDate, task.dueDate);
  const isComplete = col.id === "DONE";
  const isBlocked = col.id === "BLOCKED";

  const tim = task.tim as { id: string; name: string } | null | undefined;

  // Apakah aktivitas ini milik pengguna yang login
  const isMine =
    !!currentPegawaiId &&
    task.rkAnggota?.rkAnggota?.anggota?.some(
      (a: any) => a.pegawai.id === currentPegawaiId,
    );
  const shouldRenderMineBadge = shouldShowMineBadge({
    isKetuaTim: showMineBadge ?? false,
    isMine,
  });

  // Spine warna tim — menggantikan warna kolom bila tim diketahui
  const spineClass = tim
    ? getTeamColor(tim.id).spine
    : col.color;

  // Ring avatar untuk tugas sendiri
  const avatarRingClass =
    isMine && tim ? cn("ring-2 ring-offset-1", getTeamColor(tim.id).ring) : undefined;

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "group select-none rounded-xl border-l-[3px] bg-card p-4 shadow-sm transition-[box-shadow,transform,opacity] duration-fast ease-out hover:-translate-y-0.5 hover:shadow-md active:cursor-grabbing",
        spineClass,
        (isComplete || isBlocked) && "opacity-75",
        isDragging && "opacity-40 shadow-lg",
      )}
    >
      <div {...(onEdit ? attributes : {})} {...listeners} className={onEdit ? "cursor-grab" : undefined}>
        <div className="flex items-start gap-2">
          {onEdit && <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-start gap-1.5 flex-wrap">
              <p
                className={cn(
                  "text-sm font-medium",
                  onEdit && "cursor-pointer hover:underline",
                  isComplete
                    ? "text-muted-foreground line-through"
                    : "text-foreground",
                )}
                onClick={onEdit && ((e) => {
                  e.stopPropagation();
                  onEdit(task);
                })}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {task.name}
              </p>
              {/* Badge "Saya" hanya muncul saat ketua melihat campuran tugas. */}
              {shouldRenderMineBadge && (
                <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold bg-primary/10 text-content-secondary border border-border shrink-0">
                  Saya
                </span>
              )}
            </div>
            <div className="mb-2 flex items-center gap-1.5 flex-wrap">
              <p className="text-[11px] text-muted-foreground">{task.code}</p>
              {/* Chip tim pada kartu */}
              {tim && (
                <TimTag name={tim.name} colorKey={tim.id} size="sm" />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <AvatarInitials name={pelaksanaName} size="sm" className={avatarRingClass} />
                <span className="truncate">{pelaksanaName}</span>
              </div>
              <span className="text-muted-foreground">•</span>
              <span className="truncate">{rkLabel}</span>
            </div>
            {task.output && (
              <div className="mt-2 flex flex-wrap gap-1">
                <Badge
                  variant="secondary"
                  className="h-5 px-1.5 text-[10px]"
                >
                  {JENIS_LABELS[task.output] || task.output}
                </Badge>
                {task.jumlahTarget && (
                  <Badge
                    variant="secondary"
                    className="h-5 px-1.5 text-[10px] inline-flex items-center gap-0.5"
                  >
                    <Target className="h-2.5 w-2.5" />
                    {Number(task.jumlahTarget)} {task.satuanTarget ?? ""}
                  </Badge>
                )}
              </div>
            )}
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <Calendar className="h-3 w-3 shrink-0" />
                {dateRange}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-1 border-t border-border pt-2 opacity-0 transition-opacity group-hover:opacity-100">
        {onPelaksanaan && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            title="Pelaksanaan"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onPelaksanaan(task);
            }}
          >
            <Paperclip className="h-3.5 w-3.5 text-content-secondary" />
          </Button>
        )}
        {onEdit && <Button
          variant="ghost"
          size="icon"
          aria-label="Edit aktivitas"
          className="h-7 w-7"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onEdit(task);
          }}
        >
          <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>}
        {onDelete && <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(task);
          }}
          aria-label="Hapus aktivitas"
        >
          <Trash2 className="h-3.5 w-3.5 text-destructive" />
        </Button>}
      </div>
    </div>
  );
}

function AktivitasKanbanColumn({
  col,
  columnTasks,
  rkAnggotaList,
  onEdit,
  onDelete,
  onPelaksanaan,
  currentPegawaiId,
  showMineBadge,
}: {
  col: (typeof COLUMNS)[number];
  columnTasks: any[];
  rkAnggotaList: any[];
  onEdit?: (task: any) => void;
  onDelete?: (task: any) => void;
  onPelaksanaan?: (task: any) => void;
  currentPegawaiId?: string | null;
  showMineBadge?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id });

  return (
    <div className="min-w-[300px] max-w-[340px] flex-1">
      <div className="mb-3 flex items-center gap-2">
        <div className={cn("h-2.5 w-2.5 rounded-full", col.dot)} />
        <h3 className="text-sm font-semibold text-foreground">{col.label}</h3>
        <Badge variant="secondary" className="text-xs">
          {columnTasks.length}
        </Badge>
      </div>

      <div
        ref={setNodeRef}
        className={cn(
          "-m-1 min-h-[80px] space-y-3 rounded-xl p-1 transition-[background-color,box-shadow] duration-fast ease-out",
          col.bg,
          isOver && "ring-2 ring-inset ring-border-strong",
        )}
      >
        {columnTasks.map((task) => (
          <AktivitasKanbanCard
            key={task.id}
            task={task}
            col={col}
            rkAnggotaList={rkAnggotaList}
            onEdit={onEdit}
            onDelete={onDelete}
            onPelaksanaan={onPelaksanaan}
            currentPegawaiId={currentPegawaiId}
            showMineBadge={showMineBadge}
          />
        ))}
        {columnTasks.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Activity className="mb-2 h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Tidak ada aktivitas</p>
          </div>
        )}
      </div>
    </div>
  );
}

function GhostCard({ task }: { task: any }) {
  const pelaksana = getPelaksana(task);
  const pelaksanaName = pelaksana?.namaLengkap ?? "—";
  const dateRange = formatDateRange(task.startDate, task.dueDate);

  return (
    <Card className="w-[300px] rotate-2 cursor-grabbing border-border-strong bg-card p-4 shadow-xl opacity-95">
      <p className="text-sm font-medium text-foreground">{task.name}</p>
      <p className="mb-2 text-[11px] text-muted-foreground">{task.code}</p>
      <div className="flex items-center gap-2">
        <AvatarInitials name={pelaksanaName} size="sm" />
        <span className="text-[11px] text-muted-foreground">{pelaksanaName}</span>
      </div>
      <div className="mt-2 text-[11px] text-muted-foreground">{dateRange}</div>
    </Card>
  );
}

export interface TaskKanbanViewProps {
  tasks: any[];
  rkAnggotaList: any[];
  isLoading: boolean;
  onEdit?: (task: any) => void;
  onDelete?: (task: any) => void;
  onPelaksanaan?: (task: any) => void;
  onStatusChange?: (taskId: string, newStatus: string) => void;
  onQuickCreate?: (defaults: Record<string, unknown>) => void;
  /** Aktifkan mode visual identitas tim (spine + chip) — kolom tetap per status */
  groupByTim?: boolean;
  /** Id pegawai yang sedang login — dipakai untuk badge "Saya" */
  currentPegawaiId?: string | null;
  /** Tampilkan badge "Saya" hanya pada konteks ketua tim */
  showMineBadge?: boolean;
}

/** Komponen: TaskKanbanView. */
export function TaskKanbanView({
  tasks,
  rkAnggotaList,
  isLoading,
  onEdit,
  onDelete,
  onPelaksanaan,
  onStatusChange,
  currentPegawaiId,
  showMineBadge = false,
}: TaskKanbanViewProps) {
  const [activeTask, setActiveTask] = useState<any>(null);
  const dndContextId = useId();
  const reducedMotion = usePrefersReducedMotion();

  const grouped = useMemo(() => {
    const map: Record<AktivitasStatus, any[]> = {
      TODO: [],
      IN_PROGRESS: [],
      REVIEW: [],
      REVISI: [],
      DONE: [],
      BLOCKED: [],
    };
    for (const task of tasks) {
      const status = (task.status ?? "TODO") as AktivitasStatus;
      if (map[status]) {
        map[status].push(task);
      } else {
        map.TODO.push(task);
      }
    }
    return map;
  }, [tasks]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  function handleDragStart({ active }: DragStartEvent) {
    const task = tasks.find((t) => t.id === active.id);
    setActiveTask(task ?? null);
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveTask(null);
    if (!over) return;
    const task = tasks.find((t) => t.id === active.id);
    const nextStatus = over.id as AktivitasStatus;
    if (!task || task.status === nextStatus || WORKFLOW_ENDPOINT_STATUSES.has(nextStatus)) {
      return;
    }
    onStatusChange?.(task.id, nextStatus);
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="mb-4 h-10 w-10 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Memuat aktivitas...</p>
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
            <AktivitasKanbanColumn
              key={col.id}
              col={col}
              columnTasks={grouped[col.id]}
              rkAnggotaList={rkAnggotaList}
              onEdit={onEdit}
              onDelete={onDelete}
              onPelaksanaan={onPelaksanaan}
              currentPegawaiId={currentPegawaiId}
              showMineBadge={showMineBadge}
            />
          ))}
        </div>
      </div>

      <DragOverlay dropAnimation={reducedMotion ? null : KANBAN_DROP_ANIMATION}>
        {activeTask ? <GhostCard task={activeTask} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
