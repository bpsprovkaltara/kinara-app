"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Pencil, Plus, Trash2, Target } from "lucide-react";

function formatDate(date?: string | Date | null): string {
  if (!date) return "";
  try {
    const d = typeof date === "string" ? new Date(date) : date;
    return format(d, "d MMM yyyy", { locale: localeId });
  } catch {
    return "";
  }
}
import { cn } from "@/shared/utils/cn";
import { Badge } from "@/presentation/components/ui/badge";
import { Button } from "@/presentation/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";

type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "BLOCKED";

const JENIS_TASK_LABELS: Record<string, string> = {
  LAPORAN: "Laporan",
  PRESENTASI: "Presentasi",
  RAPAT_KOORDINASI: "Rapat / Koordinasi",
  DOKUMEN_ADMINISTRASI: "Dokumen / Administrasi",
  PENGAWASAN_LAPANGAN: "Pengawasan Lapangan",
};

const COLUMNS: {
  status: TaskStatus;
  label: string;
  dotColor: string;
  borderColor: string;
}[] = [
  {
    status: "TODO",
    label: "Todo",
    dotColor: "bg-navy-300",
    borderColor: "border-l-navy-300",
  },
  {
    status: "IN_PROGRESS",
    label: "In Progress",
    dotColor: "bg-amber-400",
    borderColor: "border-l-amber-400",
  },
  {
    status: "BLOCKED",
    label: "Blocked",
    dotColor: "bg-red-400",
    borderColor: "border-l-red-400",
  },
  {
    status: "DONE",
    label: "Done",
    dotColor: "bg-emerald-500",
    borderColor: "border-l-emerald-500",
  },
];

interface TaskKanbanViewProps {
  tasks: any[];
  rkAnggotaList: any[];
  isLoading: boolean;
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
  onStatusChange: (taskId: string, newStatus: string) => void;
  onQuickCreate: (defaults: Record<string, unknown>) => void;
}

// --- Draggable Card ---
function KanbanCard({
  task,
  rkAnggotaList,
  borderColor,
  isDone,
  onEdit,
  onDelete,
}: {
  task: any;
  rkAnggotaList: any[];
  borderColor: string;
  isDone: boolean;
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: task.id, data: { task } });

  const rkAnggota = useMemo(() => {
    return rkAnggotaList.find(
      (rk: any) => rk.id === task.kegiatanRKAnggota?.rkAnggotaId,
    );
  }, [rkAnggotaList, task.kegiatanRKAnggota?.rkAnggotaId]);

  const pelaksana = task.kegiatanRKAnggota?.rkAnggota?.anggota?.[0]?.pegawai;

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      className={cn(
        "bg-white border border-warm-200 rounded-xl p-4 transition-all hover:shadow-md hover:-translate-y-0.5 cursor-grab active:cursor-grabbing group select-none",
        "border-l-[3px]",
        borderColor,
        isDone && "opacity-70",
        isDragging && "opacity-40 shadow-lg",
      )}
    >
      {/* Drag handle area covers whole card except action buttons */}
      <div {...listeners}>
        <div className="flex items-start justify-between gap-2 mb-1">
          <p
            className={cn(
              "text-sm font-medium cursor-pointer hover:underline flex-1",
              isDone ? "text-navy-500 line-through" : "text-navy-900",
            )}
            onClick={(e) => {
              e.stopPropagation();
              onEdit(task);
            }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {task.name}
          </p>
          {pelaksana && (
            <div className="h-5 w-5 rounded-full bg-navy-100 flex items-center justify-center text-[8px] font-bold text-navy-700 shrink-0 ring-1 ring-white" title={pelaksana.namaLengkap}>
              {pelaksana.namaLengkap?.substring(0, 2)}
            </div>
          )}
        </div>
        {task.description && !isDone && (
          <p className="text-[11px] text-navy-400 mb-2 line-clamp-2">
            {task.description}
          </p>
        )}
        {task.jenisAktivitas && (
          <div className="flex flex-wrap items-center gap-1.5 mb-2">
            <Badge
              variant="outline"
              className="bg-violet-50 text-violet-700 border-violet-200 rounded-full text-[10px] font-medium"
            >
              {JENIS_TASK_LABELS[task.jenisAktivitas] || task.jenisAktivitas}
            </Badge>
            {task.jumlahTarget && (
              <Badge
                variant="outline"
                className="bg-navy-50 text-navy-700 border-navy-200 rounded-full text-[10px] font-medium flex items-center gap-1"
              >
                <Target className="h-2.5 w-2.5" />
                {Number(task.jumlahTarget)} {task.satuanTarget || ""}
              </Badge>
            )}
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-navy-400 font-medium">
            {rkAnggota?.code || task.code}
          </span>
          {task.dueDate && (
            <span
              className={cn(
                "text-[11px]",
                task.status === "IN_PROGRESS"
                  ? "text-amber-600 font-medium"
                  : "text-navy-400",
              )}
            >
              {formatDate(task.dueDate)}
            </span>
          )}
        </div>
      </div>

      {/* Hover actions */}
      <div className="flex items-center gap-1 mt-2 pt-2 border-t border-warm-100 opacity-0 group-hover:opacity-100 transition-opacity">
        <TooltipProvider delayDuration={300}>
          <Tooltip>
            <TooltipTrigger asChild>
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
                <Pencil className="h-3.5 w-3.5 text-navy-400" />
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
                  onDelete(task);
                }}
              >
                <Trash2 className="h-3.5 w-3.5 text-red-400" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Hapus</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  );
}

// --- Droppable Column ---
function KanbanColumn({
  col,
  columnTasks,
  rkAnggotaList,
  onEdit,
  onDelete,
  onQuickCreate,
}: {
  col: (typeof COLUMNS)[number];
  columnTasks: any[];
  rkAnggotaList: any[];
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
  onQuickCreate: (defaults: Record<string, unknown>) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col.status });
  const [showInput, setShowInput] = useState(false);
  const [quickName, setQuickName] = useState("");

  return (
    <div className="min-w-[280px] max-w-[320px] flex-1">
      {/* Column header */}
      <div className="flex items-center gap-2 mb-3">
        <div className={cn("w-2.5 h-2.5 rounded-full", col.dotColor)} />
        <h3 className="text-sm font-semibold text-navy-700">{col.label}</h3>
        <span className="text-xs text-navy-400 bg-warm-100 px-1.5 py-0.5 rounded">
          {columnTasks.length}
        </span>
      </div>

      {/* Cards drop zone */}
      <div
        ref={setNodeRef}
        className={cn(
          "space-y-3 min-h-[60px] rounded-xl p-1 -m-1 transition-colors",
          isOver && "bg-warm-50/50 ring-2 ring-inset ring-navy-200",
        )}
      >
        {columnTasks.map((task: any) => (
          <KanbanCard
            key={task.id}
            task={task}
            rkAnggotaList={rkAnggotaList}
            borderColor={col.borderColor}
            isDone={col.status === "DONE"}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
        {columnTasks.length === 0 && !isOver && (
          <div className="text-center py-8 text-sm text-navy-300 border border-dashed border-warm-200 rounded-xl">
            Tidak ada task
          </div>
        )}
      </div>

      {/* Quick add */}
      <div className="mt-3">
        {showInput ? (
          <input
            autoFocus
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && quickName.trim()) {
                onQuickCreate({ status: col.status, name: quickName.trim() });
                setQuickName("");
                setShowInput(false);
              }
              if (e.key === "Escape") {
                setShowInput(false);
                setQuickName("");
              }
            }}
            onBlur={() => {
              setShowInput(false);
              setQuickName("");
            }}
            placeholder="Nama task baru..."
            className="w-full text-sm px-3 py-2 border border-navy-300 rounded-lg outline-none focus:ring-2 focus:ring-navy-400 bg-white"
          />
        ) : (
          <button
            onClick={() => setShowInput(true)}
            className="w-full flex items-center gap-1.5 text-xs text-navy-400 hover:text-navy-600 hover:bg-warm-100 rounded-lg px-3 py-2 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah task
          </button>
        )}
      </div>
    </div>
  );
}

// --- Ghost card for DragOverlay ---
function GhostCard({ task }: { task: any }) {
  return (
    <div className="bg-white border border-navy-300 rounded-xl p-4 shadow-xl opacity-95 w-[280px] rotate-2 cursor-grabbing">
      <p className="text-sm font-medium text-navy-900">{task.name}</p>
      {task.description && (
        <p className="text-[11px] text-navy-400 mt-1 line-clamp-2">
          {task.description}
        </p>
      )}
    </div>
  );
}

export function TaskKanbanView({
  tasks,
  rkAnggotaList,
  isLoading,
  onEdit,
  onDelete,
  onStatusChange,
  onQuickCreate,
}: TaskKanbanViewProps) {
  const [activeTask, setActiveTask] = useState<any>(null);

  const grouped = useMemo(() => {
    const map: Record<TaskStatus, any[]> = {
      TODO: [],
      IN_PROGRESS: [],
      BLOCKED: [],
      DONE: [],
    };
    for (const task of tasks) {
      const status = task.status as TaskStatus;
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
    setActiveTask(task || null);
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
      <div className="flex items-center justify-center py-16">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-navy-300 border-t-navy-600" />
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-max">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.status}
              col={col}
              columnTasks={grouped[col.status]}
              rkAnggotaList={rkAnggotaList}
              onEdit={onEdit}
              onDelete={onDelete}
              onQuickCreate={onQuickCreate}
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
