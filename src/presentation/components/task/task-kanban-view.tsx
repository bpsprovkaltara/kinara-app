"use client";


/**
 * Modul: Komponen: task-kanban-view.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useId, useMemo, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  Activity,
  Calendar,
  GripVertical,
  Loader2,
  Pencil,
  Target,
  Trash2,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Badge } from "@/presentation/components/ui/badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";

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
    color: "border-slate-300",
    bg: "bg-slate-50",
    dot: "bg-slate-400",
  },
  {
    id: "IN_PROGRESS",
    label: "In Progress",
    color: "border-blue-300",
    bg: "bg-blue-50",
    dot: "bg-blue-500",
  },
  {
    id: "REVIEW",
    label: "Review",
    color: "border-violet-300",
    bg: "bg-violet-50",
    dot: "bg-violet-400",
  },
  {
    id: "REVISI",
    label: "Revisi",
    color: "border-orange-300",
    bg: "bg-orange-50",
    dot: "bg-orange-400",
  },
  {
    id: "DONE",
    label: "Selesai",
    color: "border-emerald-300",
    bg: "bg-emerald-50",
    dot: "bg-emerald-500",
  },
  {
    id: "BLOCKED",
    label: "Blocked",
    color: "border-red-300",
    bg: "bg-red-50",
    dot: "bg-red-400",
  },
];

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
}: {
  task: any;
  col: (typeof COLUMNS)[number];
  rkAnggotaList: any[];
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: task.id, data: { task } });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  const pelaksana = getPelaksana(task);
  const pelaksanaName = pelaksana?.namaLengkap ?? "—";
  const rkAnggota = rkAnggotaList.find(
    (rk: any) => rk.id === task.rkAnggota?.rkAnggotaId,
  );
  const rkLabel = rkAnggota?.code ?? task.code;
  const dateRange = formatDateRange(task.startDate, task.dueDate);
  const isComplete = col.id === "DONE";
  const isBlocked = col.id === "BLOCKED";

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group select-none rounded-xl border-l-[3px] bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md active:cursor-grabbing",
        col.color,
        (isComplete || isBlocked) && "opacity-75",
        isDragging && "opacity-40 shadow-lg",
      )}
    >
      <div {...attributes} {...listeners} className="cursor-grab">
        <div className="flex items-start gap-2">
          <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
          <div className="min-w-0 flex-1">
            <p
              className={cn(
                "mb-1 cursor-pointer text-sm font-medium hover:underline",
                isComplete
                  ? "text-slate-500 line-through"
                  : "text-slate-900",
              )}
              onClick={(e) => {
                e.stopPropagation();
                onEdit(task);
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {task.name}
            </p>
            <p className="mb-2 text-[11px] text-slate-500">{task.code}</p>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <div className="flex items-center gap-1.5">
                <AvatarInitials name={pelaksanaName} size="sm" />
                <span className="truncate">{pelaksanaName}</span>
              </div>
              <span className="text-slate-300">•</span>
              <span className="truncate">{rkLabel}</span>
            </div>
            {task.jenisAktivitas && (
              <div className="mt-2 flex flex-wrap gap-1">
                <Badge
                  variant="secondary"
                  className="h-5 px-1.5 text-[10px]"
                >
                  {JENIS_LABELS[task.jenisAktivitas] || task.jenisAktivitas}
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
              <span className="flex items-center gap-1 text-[11px] text-slate-500">
                <Calendar className="h-3 w-3 shrink-0" />
                {dateRange}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-1 border-t border-slate-100 pt-2 opacity-0 transition-opacity group-hover:opacity-100">
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onEdit(task);
          }}
        >
          <Pencil className="h-3.5 w-3.5 text-slate-500" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(task);
          }}
        >
          <Trash2 className="h-3.5 w-3.5 text-red-500" />
        </Button>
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
}: {
  col: (typeof COLUMNS)[number];
  columnTasks: any[];
  rkAnggotaList: any[];
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id });

  return (
    <div className="min-w-[300px] max-w-[340px] flex-1">
      <div className="mb-3 flex items-center gap-2">
        <div className={cn("h-2.5 w-2.5 rounded-full", col.dot)} />
        <h3 className="text-sm font-semibold text-slate-700">{col.label}</h3>
        <Badge variant="secondary" className="text-xs">
          {columnTasks.length}
        </Badge>
      </div>

      <div
        ref={setNodeRef}
        className={cn(
          "-m-1 min-h-[80px] space-y-3 rounded-xl p-1 transition-colors",
          col.bg,
          isOver && "ring-2 ring-inset ring-slate-300",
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
          />
        ))}
        {columnTasks.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Activity className="mb-2 h-10 w-10 text-slate-300" />
            <p className="text-sm text-slate-400">Tidak ada aktivitas</p>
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
    <Card className="w-[300px] rotate-2 cursor-grabbing border-slate-300 bg-white p-4 shadow-xl opacity-95">
      <p className="text-sm font-medium text-slate-900">{task.name}</p>
      <p className="mb-2 text-[11px] text-slate-500">{task.code}</p>
      <div className="flex items-center gap-2">
        <AvatarInitials name={pelaksanaName} size="sm" />
        <span className="text-[11px] text-slate-500">{pelaksanaName}</span>
      </div>
      <div className="mt-2 text-[11px] text-slate-500">{dateRange}</div>
    </Card>
  );
}

export interface TaskKanbanViewProps {
  tasks: any[];
  rkAnggotaList: any[];
  isLoading: boolean;
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
  onStatusChange: (taskId: string, newStatus: string) => void;
  onQuickCreate?: (defaults: Record<string, unknown>) => void;
}

/** Komponen: TaskKanbanView. */
export function TaskKanbanView({
  tasks,
  rkAnggotaList,
  isLoading,
  onEdit,
  onDelete,
  onStatusChange,
}: TaskKanbanViewProps) {
  const [activeTask, setActiveTask] = useState<any>(null);
  const dndContextId = useId();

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
    if (!task || task.status === over.id) return;
    onStatusChange(task.id, over.id as string);
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="mb-4 h-10 w-10 animate-spin text-slate-400" />
        <p className="text-sm text-slate-500">Memuat aktivitas...</p>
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
      <div className="overflow-x-auto pb-4">
        <div className="flex min-w-max gap-4">
          {COLUMNS.map((col) => (
            <AktivitasKanbanColumn
              key={col.id}
              col={col}
              columnTasks={grouped[col.id]}
              rkAnggotaList={rkAnggotaList}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      </div>

      <DragOverlay>
        {activeTask ? <GhostCard task={activeTask} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
