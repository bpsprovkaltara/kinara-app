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
  isSameDay,
  addMonths,
  subMonths,
  isToday,
  parseISO,
} from "date-fns";
import { id as localeId } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";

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
}

export function TaskCalendarView({
  tasks,
  isLoading,
  onEdit,
}: TaskCalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: calStart, end: calEnd });
  }, [currentMonth]);

  // Map tasks to their due dates
  const tasksByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const task of tasks) {
      if (!task.dueDate) continue;
      try {
        const dateStr =
          typeof task.dueDate === "string"
            ? task.dueDate.split("T")[0]
            : format(new Date(task.dueDate), "yyyy-MM-dd");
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
      <div className="flex items-center justify-center py-16">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-navy-300 border-t-navy-600" />
      </div>
    );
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

          return (
            <div
              key={idx}
              className={`min-h-[100px] border-b border-r border-warm-100 p-1.5 ${
                !inMonth ? "bg-warm-50/50" : ""
              }`}
            >
              <div
                className={`text-xs font-medium mb-1 w-6 h-6 flex items-center justify-center rounded-full ${
                  today
                    ? "bg-navy-800 text-white"
                    : inMonth
                      ? "text-navy-700"
                      : "text-navy-300"
                }`}
              >
                {format(day, "d")}
              </div>
              <div className="space-y-0.5">
                {dayTasks.slice(0, 3).map((task: any) => (
                  <button
                    key={task.id}
                    onClick={() => onEdit(task)}
                    className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] font-medium truncate transition-colors hover:opacity-80 ${
                      STATUS_COLORS[task.status] || "bg-navy-200"
                    } text-white`}
                  >
                    {task.name}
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
