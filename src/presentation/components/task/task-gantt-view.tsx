"use client";

import { useMemo, useRef, useState } from "react";
import {
  format,
  differenceInDays,
  addDays,
  startOfDay,
  parseISO,
  min as dateMin,
  max as dateMax,
  eachDayOfInterval,
  isWeekend,
  isToday,
} from "date-fns";
import { id as localeId } from "date-fns/locale";
import { cn } from "@/shared/utils/cn";
import { TaskEmptyState } from "./task-empty-state";

const STATUS_COLORS: Record<string, string> = {
  TODO: "bg-navy-300",
  IN_PROGRESS: "bg-amber-400",
  DONE: "bg-emerald-500",
  BLOCKED: "bg-red-400",
};

interface TaskGanttViewProps {
  tasks: any[];
  rkAnggotaList: any[];
  isLoading: boolean;
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
  onDateChange: (taskId: string, updates: { startDate?: string; dueDate?: string }) => void;
}

function parseDate(d: string | undefined | null): Date | null {
  if (!d) return null;
  try {
    const str = typeof d === "string" ? d.split("T")[0] : "";
    if (!str) return null;
    return startOfDay(parseISO(str));
  } catch {
    return null;
  }
}

type DragState = {
  type: "move" | "resize";
  taskId: string;
  startX: number;
  originalStart: Date;
  originalEnd: Date;
};

type DateOverride = { startDate?: string; dueDate?: string };

export function TaskGanttView({
  tasks,
  rkAnggotaList = [],
  isLoading,
  onEdit,
  onDelete,
  onDateChange,
}: TaskGanttViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const localOverridesRef = useRef<Record<string, DateOverride>>({});
  const wasDraggedRef = useRef(false);
  const [localOverrides, setLocalOverrides] = useState<Record<string, DateOverride>>({});

  function setOverride(taskId: string, update: DateOverride) {
    localOverridesRef.current = { ...localOverridesRef.current, [taskId]: update };
    setLocalOverrides({ ...localOverridesRef.current });
  }

  function clearOverride(taskId: string) {
    const next = { ...localOverridesRef.current };
    delete next[taskId];
    localOverridesRef.current = next;
    setLocalOverrides({ ...next });
  }

  // Calculate date range and task positions
  const { days, tasksWithDates, rangeStart, dayWidth } = useMemo(() => {
    const dayWidth = 36;
    const now = startOfDay(new Date());

    const allDates: Date[] = [now];
    const processed: { task: any; start: Date; end: Date }[] = [];

    for (const task of tasks) {
      const start = parseDate(task.startDate);
      const end = parseDate(task.dueDate);

      if (start || end) {
        const effectiveStart = start || end!;
        const effectiveEnd = end || start!;
        allDates.push(effectiveStart, effectiveEnd);
        processed.push({ task, start: effectiveStart, end: effectiveEnd });
      } else {
        processed.push({ task, start: now, end: now });
      }
    }

    if (allDates.length === 0) {
      return { days: [], tasksWithDates: [], rangeStart: now, dayWidth };
    }

    const rangeStart = addDays(dateMin(allDates), -7);
    const rangeEnd = addDays(dateMax(allDates), 14);
    const days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });

    return { days, tasksWithDates: processed, rangeStart, dayWidth };
  }, [tasks]);

  function onBarMouseDown(
    e: React.MouseEvent,
    task: any,
    taskStart: Date,
    taskEnd: Date,
  ) {
    e.preventDefault();
    wasDraggedRef.current = false;
    dragStateRef.current = {
      type: "move",
      taskId: task.id,
      startX: e.clientX,
      originalStart: taskStart,
      originalEnd: taskEnd,
    };

    function onMouseMove(ev: MouseEvent) {
      if (!dragStateRef.current) return;
      const deltaDays = Math.round(
        (ev.clientX - dragStateRef.current.startX) / dayWidth,
      );
      if (deltaDays !== 0) {
        wasDraggedRef.current = true;
        const newStart = addDays(dragStateRef.current.originalStart, deltaDays);
        const newEnd = addDays(dragStateRef.current.originalEnd, deltaDays);
        setOverride(task.id, {
          startDate: format(newStart, "yyyy-MM-dd"),
          dueDate: format(newEnd, "yyyy-MM-dd"),
        });
      }
    }

    function onMouseUp() {
      const override = localOverridesRef.current[task.id];
      if (override && wasDraggedRef.current) {
        onDateChange(task.id, override);
      }
      clearOverride(task.id);
      dragStateRef.current = null;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    }

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }

  function onResizeMouseDown(
    e: React.MouseEvent,
    task: any,
    taskStart: Date,
    taskEnd: Date,
  ) {
    e.preventDefault();
    e.stopPropagation();
    wasDraggedRef.current = false;
    dragStateRef.current = {
      type: "resize",
      taskId: task.id,
      startX: e.clientX,
      originalStart: taskStart,
      originalEnd: taskEnd,
    };

    function onMouseMove(ev: MouseEvent) {
      if (!dragStateRef.current) return;
      const deltaDays = Math.round(
        (ev.clientX - dragStateRef.current.startX) / dayWidth,
      );
      if (deltaDays !== 0) {
        wasDraggedRef.current = true;
        const newEnd = addDays(dragStateRef.current.originalEnd, deltaDays);
        // Clamp: newEnd must be >= originalStart
        const clampedEnd =
          newEnd >= dragStateRef.current.originalStart
            ? newEnd
            : dragStateRef.current.originalStart;
        setOverride(task.id, {
          dueDate: format(clampedEnd, "yyyy-MM-dd"),
        });
      }
    }

    function onMouseUp() {
      const override = localOverridesRef.current[task.id];
      if (override && wasDraggedRef.current) {
        onDateChange(task.id, override);
      }
      clearOverride(task.id);
      dragStateRef.current = null;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    }

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-navy-300 border-t-navy-600" />
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <TaskEmptyState />
    );
  }

  const totalWidth = days.length * dayWidth;

  return (
    <div className="bg-white rounded-xl border border-warm-200 overflow-hidden">
      <div className="flex">
        {/* Left: task names (fixed) */}
        <div className="w-[240px] shrink-0 border-r border-warm-200 bg-warm-50/50">
          <div className="h-[52px] flex items-center px-4 border-b border-warm-100">
            <span className="text-xs font-medium text-navy-500 uppercase tracking-wider">
              Task
            </span>
          </div>
              {tasksWithDates.map(({ task }) => {
                const rka = rkAnggotaList.find((r: any) => r.id === task.kegiatanRKAnggota?.rkAnggotaId);
                const pelaksana = task.kegiatanRKAnggota?.rkAnggota?.anggota?.[0]?.pegawai;

                return (
                  <div
                    key={task.id}
                    className="h-[44px] flex items-center px-4 border-b border-warm-100 hover:bg-warm-50 cursor-pointer transition-colors group"
                    onClick={() => onEdit(task)}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] text-navy-900 font-semibold truncate group-hover:text-navy-700">
                          {task.name}
                        </p>
                        {pelaksana && (
                          <div className="h-5 w-5 rounded-full bg-navy-100 flex items-center justify-center text-[8px] font-bold text-navy-700 shrink-0 ring-1 ring-white" title={pelaksana.namaLengkap}>
                            {pelaksana.namaLengkap?.substring(0, 2)}
                          </div>
                        )}
                      </div>
                      <p className="text-[10px] text-navy-400 truncate flex items-center gap-1">
                        <span className="font-medium text-navy-600">{rka?.code || task.code}</span>
                        {rka?.name && <span className="opacity-60">· {rka.name}</span>}
                      </p>
                    </div>
                  </div>
                );
              })}
        </div>

        {/* Right: gantt bars (scrollable) */}
        <div className="flex-1 overflow-x-auto" ref={scrollRef}>
          <div style={{ width: totalWidth, minWidth: "100%" }}>
            {/* Timeline header */}
            <div className="h-[52px] flex border-b border-warm-100 relative sticky top-0 z-10 bg-white">
              {days.map((day, idx) => {
                const isWeekendDay = isWeekend(day);
                const isTodayDay = isToday(day);
                const isFirstOfMonth = day.getDate() === 1;

                return (
                  <div
                    key={idx}
                    className={cn(
                      "flex-shrink-0 flex flex-col items-center justify-center border-r border-warm-100/50",
                      isWeekendDay && "bg-warm-50/80",
                      isTodayDay && "bg-amber-50",
                    )}
                    style={{ width: dayWidth }}
                  >
                    {isFirstOfMonth && (
                      <span className="text-[9px] font-semibold text-navy-600 uppercase">
                        {format(day, "MMM", { locale: localeId })}
                      </span>
                    )}
                    <span
                      className={cn(
                        "text-[10px]",
                        isTodayDay
                          ? "bg-navy-800 text-white w-5 h-5 rounded-full flex items-center justify-center font-bold"
                          : isWeekendDay
                            ? "text-navy-300"
                            : "text-navy-500",
                      )}
                    >
                      {format(day, "d")}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Task bars */}
            {tasksWithDates.map(({ task, start, end }) => {
              const override = localOverrides[task.id];
              const effectiveStart = override?.startDate
                ? startOfDay(parseISO(override.startDate))
                : start;
              const effectiveEnd = override?.dueDate
                ? startOfDay(parseISO(override.dueDate))
                : end;

              const startOffset = differenceInDays(effectiveStart, rangeStart);
              const duration = Math.max(
                1,
                differenceInDays(effectiveEnd, effectiveStart) + 1,
              );
              const barLeft = startOffset * dayWidth;
              const barWidth = duration * dayWidth;

              return (
                <div
                  key={task.id}
                  className="h-[44px] flex items-center border-b border-warm-100 relative"
                  style={{ width: totalWidth }}
                >
                  {/* Background grid lines */}
                  {days.map((day, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        "absolute top-0 bottom-0 border-r border-warm-100/50",
                        isWeekend(day) && "bg-warm-50/40",
                        isToday(day) && "bg-amber-50/50",
                      )}
                      style={{ left: idx * dayWidth, width: dayWidth }}
                    />
                  ))}

                  {/* Bar */}
                  <div
                    className={cn(
                      "absolute top-[10px] h-[24px] rounded-md select-none flex items-center cursor-grab active:cursor-grabbing",
                      STATUS_COLORS[task.status] || "bg-navy-300",
                      override && "ring-2 ring-white shadow-lg opacity-90",
                    )}
                    style={{
                      left: Math.max(0, barLeft),
                      width: Math.max(dayWidth, barWidth),
                    }}
                    onMouseDown={(e) =>
                      onBarMouseDown(e, task, effectiveStart, effectiveEnd)
                    }
                    onClick={() => {
                      if (!wasDraggedRef.current) onEdit(task);
                    }}
                  >
                    <span className="text-[10px] font-medium text-white truncate px-2 flex-1">
                      {task.code}
                    </span>
                    {/* Resize handle — right edge 8px */}
                    <div
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize rounded-r-md hover:bg-black/20"
                      onMouseDown={(e) =>
                        onResizeMouseDown(e, task, effectiveStart, effectiveEnd)
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
