"use client";


/**
 * Modul: Komponen: task-calendar-view.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState, useMemo } from "react";
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  addMonths,
  subMonths,
  getDay,
} from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Activity,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FADE_IN } from "@/presentation/components/shared/motion";
import { Card } from "@/presentation/components/registry-ui/card";
import { Button } from "@/presentation/components/registry-ui/button";

const INDONESIAN_MONTHS: Record<number, string> = {
  0: "Januari",
  1: "Februari",
  2: "Maret",
  3: "April",
  4: "Mei",
  5: "Juni",
  6: "Juli",
  7: "Agustus",
  8: "September",
  9: "Oktober",
  10: "November",
  11: "Desember",
};

const STATUS_COLORS: Record<string, string> = {
  TODO: "bg-muted-foreground",
  IN_PROGRESS: "bg-info",
  REVIEW: "bg-primary",
  REVISI: "bg-warning",
  DONE: "bg-success",
  BLOCKED: "bg-destructive",
};

function getDaysInMonth(year: number, month: number): Date[] {
  const monthStart = startOfMonth(new Date(year, month, 1));
  const monthEnd = endOfMonth(monthStart);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  return eachDayOfInterval({ start: calStart, end: calEnd });
}

function formatMonthYear(date: Date): string {
  return `${INDONESIAN_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isToday(date: Date): boolean {
  return isSameDay(date, new Date());
}

function isWeekend(date: Date): boolean {
  const day = getDay(date);
  return day === 0 || day === 6;
}

export interface TaskCalendarViewProps {
  tasks: any[];
  rkAnggotaList: any[];
  isLoading: boolean;
  onEdit?: (task: any) => void;
  onDelete?: (task: any) => void;
  onDateChange?: (
    taskId: string,
    updates: { startDate?: string; dueDate?: string },
  ) => void;
  onQuickCreate?: (defaults: Record<string, unknown>) => void;
}

/** Komponen: TaskCalendarView. */
export function TaskCalendarView({
  tasks,
  isLoading,
  onEdit,
  onDateChange,
  onQuickCreate,
}: TaskCalendarViewProps) {
  const TaskItem = onEdit ? "button" : "div";
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);

  const calendarDays = useMemo(() => {
    return getDaysInMonth(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
    );
  }, [currentMonth]);

  const tasksByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const task of tasks) {
      const rawDate = task.dueDate || task.startDate;
      if (!rawDate) continue;
      try {
        const dateStr =
          typeof rawDate === "string"
            ? rawDate.split("T")[0]
            : format(new Date(rawDate), "yyyy-MM-dd");
        if (!map[dateStr]) map[dateStr] = [];
        map[dateStr].push(task);
      } catch {
        // skip invalid dates
      }
    }
    return map;
  }, [tasks]);

  const dayNames = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

  if (isLoading) {
    return (
      <Card className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="text-sm">Memuat aktivitas...</span>
        </div>
      </Card>
    );
  }

  return (
    <Card className={cn("overflow-hidden", FADE_IN)}>
      <div className="flex items-center justify-between border-b px-6 py-4">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-lg font-semibold">
            {formatMonthYear(currentMonth)}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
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

      <div className="grid grid-cols-7 border-b">
        {dayNames.map((day) => (
          <div
            key={day}
            className="px-2 py-2 text-center text-xs font-medium uppercase tracking-wider text-muted-foreground"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Kunci bulan: grid hari memudar masuk saat berpindah bulan (150ms, tanpa geser). */}
      <div
        key={`${currentMonth.getFullYear()}-${currentMonth.getMonth()}`}
        className="grid grid-cols-7 animate-in fade-in-0 duration-150 ease-out"
      >
        {calendarDays.map((day, idx) => {
          const dateStr = format(day, "yyyy-MM-dd");
          const dayTasks = tasksByDate[dateStr] || [];
          const inMonth =
            day.getMonth() === currentMonth.getMonth() &&
            day.getFullYear() === currentMonth.getFullYear();
          const today = isToday(day);
          const weekend = isWeekend(day);
          const isDropTarget = dragOverDate === dateStr;

          return (
            <div
              key={idx}
              className={cn(
                "min-h-[100px] border-b border-r p-1.5 transition-colors last:border-r-0",
                onQuickCreate && "cursor-pointer",
                !inMonth && "bg-muted/30",
                weekend && "bg-muted/20",
                isDropTarget && "bg-primary/10 ring-2 ring-inset ring-primary/50",
              )}
              onDragOver={onDateChange && ((e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDragOverDate(dateStr);
              })}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDragOverDate(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                const taskId = e.dataTransfer.getData("taskId");
                if (taskId) {
                  onDateChange?.(taskId, { dueDate: dateStr });
                }
                setDraggingTaskId(null);
                setDragOverDate(null);
              }}
              onClick={onQuickCreate && ((e) => {
                if ((e.target as HTMLElement).closest("button")) return;
                onQuickCreate({ dueDate: dateStr });
              })}
            >
              <div
                className={cn(
                  "mb-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium",
                  today
                    ? "bg-primary text-primary-foreground"
                    : inMonth
                      ? "text-foreground"
                      : "text-muted-foreground",
                )}
              >
                {format(day, "d")}
              </div>
              <div className="space-y-0.5">
                {dayTasks.slice(0, 3).map((task: any) => (
                  <TaskItem
                    key={task.id}
                    type={onEdit ? "button" : undefined}
                    draggable={!!onDateChange}
                    onDragStart={(e) => {
                      setDraggingTaskId(task.id);
                      e.dataTransfer.setData("taskId", task.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => {
                      setDraggingTaskId(null);
                      setDragOverDate(null);
                    }}
                    onClick={onEdit && ((e) => {
                      e.stopPropagation();
                      onEdit(task);
                    })}
                    className={cn(
                      "w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium text-primary-foreground transition-opacity",
                      onDateChange && "hover:opacity-90 cursor-grab active:cursor-grabbing",
                      STATUS_COLORS[task.status] ?? "bg-muted-foreground",
                      draggingTaskId === task.id && "opacity-40",
                    )}
                  >
                    {task.name}
                  </TaskItem>
                ))}
                {dayTasks.length > 3 && (
                  <p className="px-1 text-[10px] text-muted-foreground">
                    +{dayTasks.length - 3} lainnya
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
