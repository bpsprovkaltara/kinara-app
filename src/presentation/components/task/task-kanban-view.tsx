"use client";

import { useMemo } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { Button } from "@/presentation/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";

type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "BLOCKED";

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
}

export function TaskKanbanView({
  tasks,
  rkAnggotaList,
  isLoading,
  onEdit,
  onDelete,
}: TaskKanbanViewProps) {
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-navy-300 border-t-navy-600" />
      </div>
    );
  }

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-4 min-w-max">
        {COLUMNS.map((col) => {
          const columnTasks = grouped[col.status];
          return (
            <div
              key={col.status}
              className="min-w-[280px] max-w-[320px] flex-1"
            >
              {/* Column header */}
              <div className="flex items-center gap-2 mb-3">
                <div className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                <h3 className="text-sm font-semibold text-navy-700">
                  {col.label}
                </h3>
                <span className="text-xs text-navy-400 bg-warm-100 px-1.5 py-0.5 rounded">
                  {columnTasks.length}
                </span>
              </div>

              {/* Cards */}
              <div className="space-y-3">
                {columnTasks.map((task: any) => {
                  const rkAnggota = rkAnggotaList.find(
                    (rk: any) => rk.id === task.rkAnggotaId,
                  );
                  const isDone = col.status === "DONE";

                  return (
                    <div
                      key={task.id}
                      className={`bg-white border border-warm-200 rounded-xl p-4 transition-all hover:shadow-md hover:-translate-y-0.5 cursor-pointer group ${
                        col.status !== "TODO"
                          ? `border-l-[3px] ${col.borderColor}`
                          : ""
                      } ${isDone ? "opacity-70" : ""}`}
                    >
                      <p
                        className={`text-sm font-medium mb-1 ${
                          isDone
                            ? "text-navy-500 line-through"
                            : "text-navy-900"
                        }`}
                      >
                        {task.name}
                      </p>
                      {task.description && !isDone && (
                        <p className="text-[11px] text-navy-400 mb-2 line-clamp-2">
                          {task.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-navy-400">
                          {rkAnggota?.code || task.code}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {task.dueDate && (
                            <span
                              className={`text-[11px] ${
                                col.status === "IN_PROGRESS"
                                  ? "text-amber-600 font-medium"
                                  : "text-navy-400"
                              }`}
                            >
                              {task.dueDate}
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
                })}
                {columnTasks.length === 0 && (
                  <div className="text-center py-8 text-sm text-navy-300 border border-dashed border-warm-200 rounded-xl">
                    Tidak ada task
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
