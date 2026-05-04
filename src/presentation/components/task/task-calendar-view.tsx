"use client";

import { useState, useMemo } from "react";
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  addMonths,
  subMonths,
  isToday,
} from "date-fns";
import { id as localeId } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { Button } from "@/presentation/components/ui/button";
import { TaskEmptyState } from "./task-empty-state";

const STATUS_COLORS: Record<string, string> = {
  TODO: "bg-navy-300",
  IN_PROGRESS: "bg-amber-400",
  DONE: "bg-emerald-500",
  BLOCKED: "bg-red-400",
};

interface TaskCalendarViewProps {
  tasks: any[];
  rkAnggotaList: any[];
  isLoading: boolean;
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
  onDateChange: (taskId: string, updates: { startDate?: string; dueDate?: string }) => void;
  onQuickCreate: (defaults: Record<string, unknown>) => void;
}

export function TaskCalendarView({
  tasks,
  isLoading,
  onEdit,
  onDateChange,
  onQuickCreate,
}: TaskCalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: calStart, end: calEnd });
  }, [currentMonth]);

  const tasksByDate = useMemo(() => {
    const map: Record<string, { task: any; type: "start" | "due" | "both" }[]> = {};

    const toDateStr = (val: string | Date): string | null => {
      try {
        return typeof val === "string"
          ? val.split("T")[0]
          : format(new Date(val), "yyyy-MM-dd");
      } catch {
        return null;
      }
    };

    for (const task of tasks) {
      const startStr = task.startDate ? toDateStr(task.startDate) : null;
      const dueStr = task.dueDate ? toDateStr(task.dueDate) : null;

      if (startStr && dueStr && startStr === dueStr) {
        if (!map[startStr]) map[startStr] = [];
        map[startStr].push({ task, type: "both" });
      } else {
        if (startStr) {
          if (!map[startStr]) map[startStr] = [];
          map[startStr].push({ task, type: "start" });
        }
        if (dueStr) {
          if (!map[dueStr]) map[dueStr] = [];
          map[dueStr].push({ task, type: "due" });
        }
      }
    }

    return map;
  }, [tasks]);

  const dayNames = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-navy-300 border-t-navy-600" />
      </div>
    );
  }

  if (tasks.length === 0) {
    return <TaskEmptyState />;
  }

  return (
    <div className="bg-white rounded-xl border border-warm-200 overflow-hidden">
      {/* Calendar header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-warm-100">
        <h3 className="text-lg font-semibold text-navy-900">
          {format(currentMonth, "MMMM yyyy", { locale: localeId })}
        </h3>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="border-warm-200"
            onClick={() => setCurrentMonth(new Date())}
          >
            Hari Ini
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 px-6 py-2 border-b border-warm-100 bg-warm-50/30">
        <span className="text-[10px] text-navy-500 font-medium">Keterangan:</span>
        <span className="flex items-center gap-1 text-[10px] text-navy-500">
          <span className="inline-block w-3 h-3 rounded border border-navy-400" />
          ▸ Mulai
        </span>
        <span className="flex items-center gap-1 text-[10px] text-navy-500">
          <span className="inline-block w-3 h-3 rounded bg-navy-300" />
          ◂ Tenggat
        </span>
        <span className="flex items-center gap-1 text-[10px] text-navy-500">
          <span className="inline-block w-3 h-3 rounded bg-navy-300" />
          ● Mulai &amp; Tenggat
        </span>
      </div>

      {/* Day names */}
      <div className="grid grid-cols-7 border-b border-warm-100">
        {dayNames.map((day) => (
          <div
            key={day}
            className="px-2 py-2 text-center text-xs font-medium text-navy-500 uppercase tracking-wider"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7">
        {calendarDays.map((day, idx) => {
          const dateStr = format(day, "yyyy-MM-dd");
          const dayTasks = tasksByDate[dateStr] || [];
          const inMonth = isSameMonth(day, currentMonth);
          const today = isToday(day);
          const isDropTarget = dragOverDate === dateStr;

          return (
            <div
              key={idx}
              className={cn(
                "min-h-[100px] border-b border-r border-warm-100 p-1.5 cursor-pointer transition-colors",
                !inMonth && "bg-warm-50/50",
                isDropTarget && "bg-navy-50 ring-2 ring-inset ring-navy-300",
              )}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverDate(dateStr);
              }}
              onDragLeave={(e) => {
                // Only clear if leaving to outside this cell
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDragOverDate(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                const taskId = e.dataTransfer.getData("taskId");
                const dateType = e.dataTransfer.getData("dateType");
                if (taskId) {
                  if (dateType === "start") {
                    onDateChange(taskId, { startDate: dateStr });
                  } else {
                    onDateChange(taskId, { dueDate: dateStr });
                  }
                }
                setDraggingTaskId(null);
                setDragOverDate(null);
              }}
              onClick={(e) => {
                // Only create when clicking empty area (not a task button)
                if ((e.target as HTMLElement).closest("button")) return;
                onQuickCreate({ dueDate: dateStr });
              }}
            >
              <div
                className={cn(
                  "text-xs font-medium mb-1 w-6 h-6 flex items-center justify-center rounded-full",
                  today
                    ? "bg-navy-800 text-white"
                    : inMonth
                      ? "text-navy-700"
                      : "text-navy-300",
                )}
              >
                {format(day, "d")}
              </div>
              <div className="space-y-0.5">
                {dayTasks.slice(0, 3).map((entry: { task: any; type: "start" | "due" | "both" }, entryIdx: number) => (
                  <button
                    key={`${entry.task.id}-${entry.type}-${entryIdx}`}
                    draggable
                    onDragStart={(e) => {
                      setDraggingTaskId(entry.task.id);
                      e.dataTransfer.setData("taskId", entry.task.id);
                      e.dataTransfer.setData("dateType", entry.type);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => {
                      setDraggingTaskId(null);
                      setDragOverDate(null);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(entry.task);
                    }}
                    className={cn(
                      "w-full text-left px-1.5 py-0.5 rounded text-[10px] font-medium truncate transition-opacity hover:opacity-80 cursor-grab active:cursor-grabbing",
                      entry.type === "start"
                        ? "bg-transparent border border-current"
                        : STATUS_COLORS[entry.task.status] || "bg-navy-200",
                      entry.type === "start"
                        ? {
                            TODO: "text-navy-400",
                            IN_PROGRESS: "text-amber-500",
                            DONE: "text-emerald-600",
                            BLOCKED: "text-red-500",
                          }[entry.task.status as string] || "text-navy-400"
                        : "text-white",
                      draggingTaskId === entry.task.id && "opacity-40",
                    )}
                    title={
                      entry.type === "start"
                        ? `Mulai: ${entry.task.name}`
                        : entry.type === "due"
                          ? `Tenggat: ${entry.task.name}`
                          : `${entry.task.name} (mulai & tenggat)`
                    }
                  >
                    {entry.type === "start" && "▸ "}
                    {entry.type === "due" && "◂ "}
                    {entry.type === "both" && "● "}
                    {entry.task.name}
                  </button>
                ))}
                {dayTasks.length > 3 && (
                  <p className="text-[10px] text-navy-400 px-1">
                    +{dayTasks.length - 3} lainnya
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
