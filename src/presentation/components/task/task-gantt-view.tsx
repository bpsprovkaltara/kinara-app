"use client";

import { useMemo, useRef } from "react";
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
  isSameDay,
  isToday,
} from "date-fns";
import { id as localeId } from "date-fns/locale";
import { StatusBadge } from "@/presentation/components/shared/status-badge";

const STATUS_COLORS: Record<string, string> = {
  TODO: "bg-navy-300",
  IN_PROGRESS: "bg-amber-400",
  DONE: "bg-emerald-500",
  BLOCKED: "bg-red-400",
};

const STATUS_COLORS_LIGHT: Record<string, string> = {
  TODO: "bg-navy-100",
  IN_PROGRESS: "bg-amber-100",
  DONE: "bg-emerald-100",
  BLOCKED: "bg-red-100",
};

interface TaskGanttViewProps {
  tasks: any[];
  rkAnggotaList: any[];
  isLoading: boolean;
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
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

export function TaskGanttView({
  tasks,
  isLoading,
  onEdit,
}: TaskGanttViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Calculate date range and task positions
  const { days, tasksWithDates, rangeStart, dayWidth } = useMemo(() => {
    const dayWidth = 36; // px per day
    const now = startOfDay(new Date());

    // Collect all valid dates from tasks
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
        // Tasks without dates: place at today as a single-day dot
        processed.push({ task, start: now, end: now });
      }
    }

    if (allDates.length === 0) {
      return { days: [], tasksWithDates: [], rangeStart: now, dayWidth };
    }

    // Add padding of 7 days on each side
    const rangeStart = addDays(dateMin(allDates), -7);
    const rangeEnd = addDays(dateMax(allDates), 14);

    const days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });

    return { days, tasksWithDates: processed, rangeStart, dayWidth };
  }, [tasks]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-navy-300 border-t-navy-600" />
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="text-center py-16 text-sm text-navy-400 bg-white rounded-xl border border-warm-200">
        Tidak ada task ditemukan
      </div>
    );
  }

  const totalWidth = days.length * dayWidth;

  return (
    <div className="bg-white rounded-xl border border-warm-200 overflow-hidden">
      <div className="flex">
        {/* Left: task names (fixed) */}
        <div className="w-[240px] shrink-0 border-r border-warm-200 bg-warm-50/50">
          {/* Header */}
          <div className="h-[52px] flex items-center px-4 border-b border-warm-100">
            <span className="text-xs font-medium text-navy-500 uppercase tracking-wider">
              Task
            </span>
          </div>
          {/* Task rows */}
          {tasksWithDates.map(({ task }) => (
            <div
              key={task.id}
              className="h-[44px] flex items-center px-4 border-b border-warm-100 hover:bg-warm-50 cursor-pointer"
              onClick={() => onEdit(task)}
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm text-navy-900 font-medium truncate">
                  {task.name}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Right: gantt bars (scrollable) */}
        <div className="flex-1 overflow-x-auto" ref={scrollRef}>
          <div style={{ width: totalWidth, minWidth: "100%" }}>
            {/* Timeline header */}
            <div className="h-[52px] flex border-b border-warm-100 relative">
              {days.map((day, idx) => {
                const isWeekendDay = isWeekend(day);
                const isTodayDay = isToday(day);
                const isFirstOfMonth = day.getDate() === 1;

                return (
                  <div
                    key={idx}
                    className={`flex-shrink-0 flex flex-col items-center justify-center border-r border-warm-100/50 ${
                      isWeekendDay ? "bg-warm-50/80" : ""
                    } ${isTodayDay ? "bg-amber-50" : ""}`}
                    style={{ width: dayWidth }}
                  >
                    {isFirstOfMonth && (
                      <span className="text-[9px] font-semibold text-navy-600 uppercase">
                        {format(day, "MMM", { locale: localeId })}
                      </span>
                    )}
                    <span
                      className={`text-[10px] ${
                        isTodayDay
                          ? "bg-navy-800 text-white w-5 h-5 rounded-full flex items-center justify-center font-bold"
                          : isWeekendDay
                            ? "text-navy-300"
                            : "text-navy-500"
                      }`}
                    >
                      {format(day, "d")}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Task bars */}
            {tasksWithDates.map(({ task, start, end }) => {
              const startOffset = differenceInDays(start, rangeStart);
              const duration = Math.max(1, differenceInDays(end, start) + 1);
              const left = startOffset * dayWidth;
              const width = duration * dayWidth;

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
                      className={`absolute top-0 bottom-0 border-r border-warm-100/50 ${
                        isWeekend(day) ? "bg-warm-50/40" : ""
                      } ${isToday(day) ? "bg-amber-50/50" : ""}`}
                      style={{ left: idx * dayWidth, width: dayWidth }}
                    />
                  ))}

                  {/* Bar */}
                  <div
                    className={`absolute top-[10px] h-[24px] rounded-md cursor-pointer transition-all hover:opacity-80 hover:shadow-sm flex items-center px-2 ${
                      STATUS_COLORS[task.status] || "bg-navy-300"
                    }`}
                    style={{
                      left: Math.max(0, left),
                      width: Math.max(dayWidth, width),
                    }}
                    onClick={() => onEdit(task)}
                  >
                    <span className="text-[10px] font-medium text-white truncate">
                      {task.code}
                    </span>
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
