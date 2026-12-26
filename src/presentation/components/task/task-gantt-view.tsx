"use client";


/**
 * Modul: Komponen: task-gantt-view.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useMemo, useRef, useState, useEffect } from "react";
import { Loader2, Activity, GripHorizontal } from "lucide-react";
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
import { FADE_IN } from "@/presentation/components/shared/motion";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Card } from "@/presentation/components/registry-ui/card";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/presentation/components/registry-ui/popover";
import { GanttCreateForm } from "@/presentation/components/task/gantt-create-form";
import type { InlineCreatePayload } from "@/presentation/components/task/inline-create-row";

const STATUS_COLORS: Record<string, string> = {
  TODO: "bg-muted-foreground",
  IN_PROGRESS: "bg-info",
  REVIEW: "bg-primary",
  REVISI: "bg-warning",
  DONE: "bg-success",
  BLOCKED: "bg-destructive",
};

interface TaskGanttViewProps {
  tasks: any[];
  rkAnggotaList: any[];
  isLoading: boolean;
  kegiatanList?: any[];
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
  onDateChange: (
    taskId: string,
    updates: { startDate?: string; dueDate?: string },
  ) => void;
  onInlineCreate?: (payload: InlineCreatePayload) => Promise<boolean>;
}

function parseDate(str: string | undefined | null): Date | null {
  if (!str) return null;
  try {
    const dateStr = typeof str === "string" ? str.split("T")[0] : "";
    if (!dateStr) return null;
    return startOfDay(parseISO(dateStr));
  } catch {
    return null;
  }
}

function dateToStr(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

type DragState = {
  type: "move" | "resize";
  taskId: string;
  startX: number;
  originalStart: Date;
  originalEnd: Date;
};

type DateOverride = { startDate?: string; dueDate?: string };

function getPelaksana(task: any) {
  return task.rkAnggota?.rkAnggota?.anggota?.[0]?.pegawai ?? null;
}

/** Komponen: TaskGanttView. */
export function TaskGanttView({
  tasks,
  rkAnggotaList = [],
  isLoading,
  kegiatanList = [],
  onEdit,
  onDateChange,
  onInlineCreate,
}: TaskGanttViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const localOverridesRef = useRef<Record<string, DateOverride>>({});
  const wasDraggedRef = useRef(false);
  const [localOverrides, setLocalOverrides] =
    useState<Record<string, DateOverride>>({});

  // Inline creation (drag / double-click on the creation lane)
  const laneRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<{ a: number; b: number } | null>(
    null,
  );
  const [draft, setDraft] = useState<{
    startIdx: number;
    endIdx: number;
    startDate: string;
    dueDate: string;
  } | null>(null);

  function setOverride(taskId: string, update: DateOverride) {
    localOverridesRef.current = {
      ...localOverridesRef.current,
      [taskId]: { ...localOverridesRef.current[taskId], ...update },
    };
    setLocalOverrides({ ...localOverridesRef.current });
  }

  function clearOverride(taskId: string) {
    const next = { ...localOverridesRef.current };
    delete next[taskId];
    localOverridesRef.current = next;
    setLocalOverrides({ ...next });
  }

  const { days, tasksWithDates, tasksWithoutDates, rangeStart, dayWidth } =
    useMemo(() => {
      const dayWidth = 36;
      const now = startOfDay(new Date());

      const allDates: Date[] = [now];
      const withDates: { task: any; start: Date; end: Date }[] = [];
      const withoutDates: { task: any }[] = [];

      for (const task of tasks) {
        const start = parseDate(task.startDate);
        const end = parseDate(task.dueDate);

        if (start || end) {
          const effectiveStart = start || addDays(end!, -1);
          const effectiveEnd = end || addDays(start!, 1);
          allDates.push(effectiveStart, effectiveEnd);
          withDates.push({
            task,
            start: effectiveStart,
            end: effectiveEnd,
          });
        } else {
          withoutDates.push({ task });
        }
      }

      let rangeStart = now;
      let days: Date[] = [];

      if (allDates.length > 0) {
        rangeStart = addDays(dateMin(allDates), -7);
        const rangeEnd = addDays(dateMax(allDates), 14);
        days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });
      } else if (tasks.length > 0) {
        rangeStart = addDays(now, -7);
        const rangeEnd = addDays(now, 14);
        days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });
      }

      return {
        days,
        tasksWithDates: withDates,
        tasksWithoutDates: withoutDates,
        rangeStart,
        dayWidth,
      };
    }, [tasks]);

  useEffect(() => {
    if (!scrollRef.current || days.length === 0) return;
    const today = startOfDay(new Date());
    const todayIdx = days.findIndex(
      (d) =>
        d.getDate() === today.getDate() &&
        d.getMonth() === today.getMonth() &&
        d.getFullYear() === today.getFullYear(),
    );
    if (todayIdx >= 0) {
      const scrollLeft =
        todayIdx * dayWidth - scrollRef.current.clientWidth / 2 + dayWidth / 2;
      scrollRef.current.scrollLeft = Math.max(0, scrollLeft);
    }
  }, [days, dayWidth]);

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
          startDate: dateToStr(newStart),
          dueDate: dateToStr(newEnd),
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
      wasDraggedRef.current = false;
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
        const clampedEnd =
          newEnd >= dragStateRef.current.originalStart
            ? newEnd
            : dragStateRef.current.originalStart;
        setOverride(task.id, { dueDate: dateToStr(clampedEnd) });
      }
    }

    function onMouseUp() {
      const override = localOverridesRef.current[task.id];
      if (override && wasDraggedRef.current) {
        onDateChange(task.id, override);
      }
      clearOverride(task.id);
      dragStateRef.current = null;
      wasDraggedRef.current = false;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    }

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }

  function laneIdxFromX(clientX: number): number {
    const el = laneRef.current;
    if (!el) return 0;
    const x = clientX - el.getBoundingClientRect().left;
    return Math.max(0, Math.min(days.length - 1, Math.floor(x / dayWidth)));
  }

  function openDraft(a: number, b: number) {
    const startIdx = Math.min(a, b);
    const endIdx = Math.max(a, b);
    setDraft({
      startIdx,
      endIdx,
      startDate: dateToStr(addDays(rangeStart, startIdx)),
      dueDate: dateToStr(addDays(rangeStart, endIdx)),
    });
  }

  function onLaneMouseDown(e: React.MouseEvent) {
    if (draft) return;
    e.preventDefault();
    const startIdx = laneIdxFromX(e.clientX);
    let moved = false;

    function move(ev: MouseEvent) {
      const cur = laneIdxFromX(ev.clientX);
      if (cur !== startIdx) moved = true;
      setSelection({ a: startIdx, b: cur });
    }
    function up(ev: MouseEvent) {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      const cur = laneIdxFromX(ev.clientX);
      setSelection(null);
      // Drag → custom range; plain click → 1-day default.
      openDraft(startIdx, moved ? cur : startIdx);
    }
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  }

  function onLaneDoubleClick(e: React.MouseEvent) {
    if (draft) return;
    const idx = laneIdxFromX(e.clientX);
    openDraft(idx, idx);
  }

  if (isLoading) {
    return (
      <Card className="border-border p-12">
        <div className="flex flex-col items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">Memuat timeline aktivitas...</p>
        </div>
      </Card>
    );
  }

  if (tasks.length === 0 && !onInlineCreate) {
    return (
      <Card className="border-border p-12">
        <div className="flex flex-col items-center justify-center text-center">
          <Activity className="h-12 w-12 text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">Tidak ada aktivitas</p>
        </div>
      </Card>
    );
  }

  const totalWidth = days.length * dayWidth;
  const todayIdx = days.findIndex((d) => isToday(d));

  return (
    <div className={cn("bg-card rounded-xl border border-border overflow-hidden", FADE_IN)}>
      <div className="flex">
        <div className="w-[240px] shrink-0 border-r border-border bg-muted/20">
          <div className="h-[52px] flex items-center px-4 border-b border-border">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Aktivitas
            </span>
          </div>
          {tasksWithDates.map(({ task }) => {
            const pelaksana = getPelaksana(task);
            const rka = rkAnggotaList.find(
              (r: any) => r.id === task.rkAnggota?.rkAnggotaId,
            );

            return (
              <div
                key={task.id}
                className="h-[44px] flex items-center gap-2 px-4 border-b border-border hover:bg-muted/40"
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left group"
                  onClick={() => onEdit(task)}
                >
                  <p className="text-sm text-foreground font-medium truncate group-hover:text-content-secondary transition-colors duration-fast ease-out">
                    {task.name}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-xs text-muted-foreground truncate">
                      {task.code}
                      {rka && <> &middot; {rka.code}</>}
                    </span>
                    <StatusBadge status={task.status} />
                    {pelaksana && (
                      <AvatarInitials
                        name={pelaksana.namaLengkap}
                        size="sm"
                        className="shrink-0"
                      />
                    )}
                  </div>
                </button>
              </div>
            );
          })}
          {tasksWithoutDates.map(({ task }) => (
            <div
              key={task.id}
              className="h-[44px] flex items-center gap-2 px-4 border-b border-border hover:bg-muted/40"
            >
              <button
                type="button"
                className="min-w-0 flex-1 text-left group"
                onClick={() => onEdit(task)}
              >
                <p className="text-sm text-foreground font-medium truncate group-hover:text-content-secondary transition-colors duration-fast ease-out">
                  {task.name}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-xs text-muted-foreground truncate">
                    {task.code}
                  </span>
                  <StatusBadge status={task.status} />
                </div>
              </button>
            </div>
          ))}
          {onInlineCreate && (
            <div className="h-[44px] flex items-center px-4 border-b border-border bg-muted/10">
              <span className="text-xs text-muted-foreground italic">
                Aktivitas baru
              </span>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-x-auto" ref={scrollRef}>
          <div style={{ width: totalWidth, minWidth: "100%" }}>
            <div className="h-[52px] flex border-b border-border relative">
              {days.map((day, idx) => {
                const isWeekendDay = isWeekend(day);
                const isTodayDay = isToday(day);
                const isFirstOfMonth = day.getDate() === 1;

                return (
                  <div
                    key={idx}
                    className={cn(
                      "flex-shrink-0 flex flex-col items-center justify-center border-r border-border/50",
                      isWeekendDay && "bg-muted/30",
                      isTodayDay && "bg-warning-bg",
                    )}
                    style={{ width: dayWidth }}
                  >
                    {isFirstOfMonth && (
                      <span className="text-[9px] font-semibold text-content-secondary uppercase">
                        {format(day, "MMM", { locale: localeId })}
                      </span>
                    )}
                    <span
                      className={cn(
                        "text-[10px]",
                        isTodayDay
                          ? "bg-primary text-primary-foreground w-5 h-5 rounded-full flex items-center justify-center font-bold"
                          : isWeekendDay
                            ? "text-muted-foreground"
                            : "text-muted-foreground",
                      )}
                    >
                      {format(day, "d")}
                    </span>
                  </div>
                );
              })}
            </div>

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
                  className="h-[44px] flex items-center border-b border-border relative"
                  style={{ width: totalWidth }}
                >
                  {days.map((day, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        "absolute top-0 bottom-0 border-r border-border/50",
                        isWeekend(day) && "bg-muted/15",
                        isToday(day) && "bg-warning-bg/50",
                      )}
                      style={{ left: idx * dayWidth, width: dayWidth }}
                    />
                  ))}

                  {todayIdx >= 0 && (
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-warning z-10 pointer-events-none"
                      style={{ left: todayIdx * dayWidth + dayWidth / 2 }}
                    />
                  )}

                  <div
                    className={cn(
                      "absolute top-[10px] h-[24px] rounded-md select-none flex items-center cursor-grab active:cursor-grabbing",
                      STATUS_COLORS[task.status] || "bg-muted-foreground",
                      override && "ring-2 ring-card shadow-lg opacity-90",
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
                    <GripHorizontal className="w-3 h-3 text-primary-foreground/80 ml-1 shrink-0" />
                    <span className="text-[10px] font-medium text-primary-foreground truncate px-2 flex-1">
                      {task.code}
                    </span>
                    <div
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize rounded-r-md hover:bg-black/20"
                      onMouseDown={(e) =>
                        onResizeMouseDown(
                          e,
                          task,
                          effectiveStart,
                          effectiveEnd,
                        )
                      }
                    />
                  </div>
                </div>
              );
            })}

            {tasksWithoutDates.map(({ task }) => (
              <div
                key={task.id}
                className="h-[44px] flex items-center border-b border-border relative"
                style={{ width: totalWidth }}
              >
                {days.map((day, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "absolute top-0 bottom-0 border-r border-border/50",
                      isWeekend(day) && "bg-muted/15",
                      isToday(day) && "bg-warning-bg/50",
                    )}
                    style={{ left: idx * dayWidth, width: dayWidth }}
                  />
                ))}
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-xs text-muted-foreground italic">
                    Tanggal belum diatur
                  </span>
                </div>
              </div>
            ))}

            {onInlineCreate && (
              <div
                ref={laneRef}
                className="h-[44px] relative cursor-crosshair select-none bg-muted/10"
                style={{ width: totalWidth }}
                onMouseDown={onLaneMouseDown}
                onDoubleClick={onLaneDoubleClick}
              >
                {days.map((day, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "absolute top-0 bottom-0 border-r border-border/50",
                      isWeekend(day) && "bg-muted/15",
                      isToday(day) && "bg-warning-bg/50",
                    )}
                    style={{ left: idx * dayWidth, width: dayWidth }}
                  />
                ))}

                {!draft && !selection && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="text-xs text-muted-foreground italic">
                      Klik atau tarik di sini untuk menambah aktivitas
                    </span>
                  </div>
                )}

                {selection && (
                  <div
                    className="absolute top-[10px] h-[24px] rounded-md bg-border-strong/60 ring-1 ring-ring pointer-events-none"
                    style={{
                      left: Math.min(selection.a, selection.b) * dayWidth,
                      width: (Math.abs(selection.b - selection.a) + 1) * dayWidth,
                    }}
                  />
                )}

                {draft && (
                  <Popover
                    open
                    modal={false}
                    onOpenChange={(o) => {
                      if (!o) setDraft(null);
                    }}
                  >
                    <PopoverAnchor asChild>
                      <div
                        className="absolute top-[10px] h-[24px] rounded-md bg-primary/80 shadow-lg ring-2 ring-card"
                        style={{
                          left: draft.startIdx * dayWidth,
                          width: (draft.endIdx - draft.startIdx + 1) * dayWidth,
                        }}
                      />
                    </PopoverAnchor>
                    <PopoverContent
                      align="start"
                      className="w-auto"
                      onInteractOutside={(e) => {
                        if (
                          (e.target as Element)?.closest?.(
                            "[data-radix-popper-content-wrapper]",
                          )
                        ) {
                          e.preventDefault();
                        }
                      }}
                    >
                      <GanttCreateForm
                        startDate={draft.startDate}
                        dueDate={draft.dueDate}
                        kegiatanList={kegiatanList}
                        onCreate={onInlineCreate}
                        onCancel={() => setDraft(null)}
                      />
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
