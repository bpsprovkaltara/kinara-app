"use client";


/**
 * Modul: Komponen: proyek-gantt-view.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useMemo, useRef, useState, useEffect } from "react";
import { Loader2, FolderKanban, GripHorizontal } from "lucide-react";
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
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-muted-foreground",
  BERJALAN: "bg-info",
  SELESAI: "bg-success",
  DIBATALKAN: "bg-destructive",
};

interface ProyekGanttViewProps {
  proyekList: any[];
  isLoading: boolean;
  onEdit?: (proyek: any) => void;
  onDelete?: (proyek: any) => void;
  onDateChange?: (
    proyekId: string,
    updates: { startDate?: string; endDate?: string }
  ) => void;
}

// --- Helper functions ---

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

function formatDateShort(date: Date): string {
  return format(date, "d MMM", { locale: localeId });
}

function daysBetween(a: Date, b: Date): number {
  return differenceInDays(b, a);
}

function addDaysToDate(date: Date, n: number): Date {
  return addDays(date, n);
}

function dateToStr(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

// --- Drag state ---

type DragState = {
  type: "move" | "resize";
  proyekId: string;
  startX: number;
  originalStart: Date;
  originalEnd: Date;
};

type DateOverride = { startDate?: string; endDate?: string };

/** Komponen: ProyekGanttView. */
export function ProyekGanttView({
  proyekList,
  isLoading,
  onEdit,
  onDateChange,
}: ProyekGanttViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const ProjectName = onEdit ? "button" : "div";
  const dragStateRef = useRef<DragState | null>(null);
  const localOverridesRef = useRef<Record<string, DateOverride>>({});
  const wasDraggedRef = useRef(false);
  const [localOverrides, setLocalOverrides] =
    useState<Record<string, DateOverride>>({});

  function setOverride(proyekId: string, update: DateOverride) {
    localOverridesRef.current = {
      ...localOverridesRef.current,
      [proyekId]: { ...localOverridesRef.current[proyekId], ...update },
    };
    setLocalOverrides({ ...localOverridesRef.current });
  }

  function clearOverride(proyekId: string) {
    const next = { ...localOverridesRef.current };
    delete next[proyekId];
    localOverridesRef.current = next;
    setLocalOverrides({ ...next });
  }

  // Calculate date range and project positions
  const { days, proyekWithDates, proyekWithoutDates, rangeStart, dayWidth } =
    useMemo(() => {
      const dayWidth = 36;
      const now = startOfDay(new Date());

      const allDates: Date[] = [now];
      const withDates: { proyek: any; start: Date; end: Date }[] = [];
      const withoutDates: { proyek: any }[] = [];

      for (const proyek of proyekList) {
        const startRaw = proyek.startDate;
        const endRaw = proyek.endDate;
        const start = parseDate(startRaw);
        const end = parseDate(endRaw);

        if (start || end) {
          // If only startDate: endDate = startDate + 1 day
          // If only endDate: startDate = endDate - 1 day
          const effectiveStart = start || addDaysToDate(end!, -1);
          const effectiveEnd = end || addDaysToDate(start!, 1);
          allDates.push(effectiveStart, effectiveEnd);
          withDates.push({
            proyek,
            start: effectiveStart,
            end: effectiveEnd,
          });
        } else {
          withoutDates.push({ proyek });
        }
      }

      let rangeStart = now;
      let days: Date[] = [];

      if (allDates.length > 0) {
        rangeStart = addDaysToDate(dateMin(allDates), -7);
        const rangeEnd = addDaysToDate(dateMax(allDates), 14);
        days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });
      } else if (proyekList.length > 0) {
        // All projects have no dates: show reasonable default range
        rangeStart = addDaysToDate(now, -7);
        const rangeEnd = addDaysToDate(now, 14);
        days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });
      }

      return {
        days,
        proyekWithDates: withDates,
        proyekWithoutDates: withoutDates,
        rangeStart,
        dayWidth,
      };
    }, [proyekList]);

  // Auto-scroll to today on mount
  useEffect(() => {
    if (!scrollRef.current || days.length === 0) return;
    const today = startOfDay(new Date());
    const todayIdx = days.findIndex(
      (d) =>
        d.getDate() === today.getDate() &&
        d.getMonth() === today.getMonth() &&
        d.getFullYear() === today.getFullYear()
    );
    if (todayIdx >= 0) {
      const scrollLeft =
        todayIdx * dayWidth - scrollRef.current.clientWidth / 2 + dayWidth / 2;
      scrollRef.current.scrollLeft = Math.max(0, scrollLeft);
    }
  }, [days, dayWidth]);

  function onBarMouseDown(
    e: React.MouseEvent,
    proyek: any,
    proyekStart: Date,
    proyekEnd: Date
  ) {
    if (!onDateChange) return;
    e.preventDefault();
    wasDraggedRef.current = false;
    dragStateRef.current = {
      type: "move",
      proyekId: proyek.id,
      startX: e.clientX,
      originalStart: proyekStart,
      originalEnd: proyekEnd,
    };

    function onMouseMove(ev: MouseEvent) {
      if (!dragStateRef.current) return;
      const deltaDays = Math.round(
        (ev.clientX - dragStateRef.current.startX) / dayWidth
      );
      if (deltaDays !== 0) {
        wasDraggedRef.current = true;
        const newStart = addDaysToDate(dragStateRef.current.originalStart, deltaDays);
        const newEnd = addDaysToDate(dragStateRef.current.originalEnd, deltaDays);
        setOverride(proyek.id, {
          startDate: dateToStr(newStart),
          endDate: dateToStr(newEnd),
        });
      }
    }

    function onMouseUp() {
      const override = localOverridesRef.current[proyek.id];
      if (override && wasDraggedRef.current) {
        onDateChange?.(proyek.id, override);
      }
      clearOverride(proyek.id);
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
    proyek: any,
    proyekStart: Date,
    proyekEnd: Date
  ) {
    if (!onDateChange) return;
    e.preventDefault();
    e.stopPropagation();
    wasDraggedRef.current = false;
    dragStateRef.current = {
      type: "resize",
      proyekId: proyek.id,
      startX: e.clientX,
      originalStart: proyekStart,
      originalEnd: proyekEnd,
    };

    function onMouseMove(ev: MouseEvent) {
      if (!dragStateRef.current) return;
      const deltaDays = Math.round(
        (ev.clientX - dragStateRef.current.startX) / dayWidth
      );
      if (deltaDays !== 0) {
        wasDraggedRef.current = true;
        const newEnd = addDaysToDate(dragStateRef.current.originalEnd, deltaDays);
        const clampedEnd =
          newEnd >= dragStateRef.current.originalStart
            ? newEnd
            : dragStateRef.current.originalStart;
        setOverride(proyek.id, { endDate: dateToStr(clampedEnd) });
      }
    }

    function onMouseUp() {
      const override = localOverridesRef.current[proyek.id];
      if (override && wasDraggedRef.current) {
        onDateChange?.(proyek.id, override);
      }
      clearOverride(proyek.id);
      dragStateRef.current = null;
      wasDraggedRef.current = false;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    }

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }

  if (isLoading) {
    return (
      <SectionCard>
        <div className="flex flex-col items-center justify-center py-8" role="status">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-3" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Memuat timeline proyek...</p>
        </div>
      </SectionCard>
    );
  }

  if (proyekList.length === 0) {
    return (
      <SectionCard noPadding>
        <EmptyState
          icon={FolderKanban}
          title="Tidak ada proyek ditemukan"
          description="Coba ubah filter atau buat proyek baru"
        />
      </SectionCard>
    );
  }

  const totalWidth = days.length * dayWidth;
  const todayIdx = days.findIndex((d) => isToday(d));

  return (
    <div className={cn("bg-card rounded-xl border border-border overflow-hidden", FADE_IN)}>
      <div className="flex">
        {/* Left: project names (fixed 240px) */}
        <div className="w-[240px] shrink-0 border-r border-border bg-muted/30">
          <div className="h-[52px] flex items-center px-4 border-b border-border-subtle">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Proyek
            </span>
          </div>
          {proyekWithDates.map(({ proyek }) => (
            <div
              key={proyek.id}
              className="h-[44px] flex items-center gap-2 px-4 border-b border-border-subtle hover:bg-muted/50"
            >
              <ProjectName
                type={onEdit ? "button" : undefined}
                className="min-w-0 flex-1 text-left group"
                onClick={onEdit && (() => onEdit(proyek))}
              >
                <p className="text-sm text-foreground font-medium truncate group-hover:text-foreground">
                  {proyek.name}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-xs text-muted-foreground truncate">
                    {proyek.code}
                  </span>
                  <StatusBadge status={proyek.status} />
                  {proyek.pic && (
                    <AvatarInitials
                      name={proyek.pic.namaLengkap}
                      size="sm"
                      className="shrink-0"
                    />
                  )}
                </div>
              </ProjectName>
            </div>
          ))}
          {proyekWithoutDates.map(({ proyek }) => (
            <div
              key={proyek.id}
              className="h-[44px] flex items-center gap-2 px-4 border-b border-border-subtle hover:bg-muted/50"
            >
              <ProjectName
                type={onEdit ? "button" : undefined}
                className="min-w-0 flex-1 text-left group"
                onClick={onEdit && (() => onEdit(proyek))}
              >
                <p className="text-sm text-foreground font-medium truncate group-hover:text-foreground">
                  {proyek.name}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-xs text-muted-foreground truncate">
                    {proyek.code}
                  </span>
                  <StatusBadge status={proyek.status} />
                </div>
              </ProjectName>
            </div>
          ))}
        </div>

        {/* Right: gantt timeline (scrollable) */}
        <div className="flex-1 overflow-x-auto" ref={scrollRef}>
          <div style={{ width: totalWidth, minWidth: "100%" }}>
            {/* Timeline header */}
            <div className="h-[52px] flex border-b border-border-subtle relative">
              {days.map((day, idx) => {
                const isWeekendDay = isWeekend(day);
                const isTodayDay = isToday(day);
                const isFirstOfMonth = day.getDate() === 1;

                return (
                  <div
                    key={idx}
                    className={cn(
                      "flex-shrink-0 flex flex-col items-center justify-center border-r border-border-subtle",
                      isWeekendDay && "bg-muted/60",
                      isTodayDay && "bg-warning-bg"
                    )}
                    style={{ width: dayWidth }}
                  >
                    {isFirstOfMonth && (
                      <span className="text-[9px] font-semibold text-muted-foreground uppercase">
                        {format(day, "MMM", { locale: localeId })}
                      </span>
                    )}
                    <span
                      className={cn(
                        "text-[10px]",
                        isTodayDay
                          ? "bg-primary text-primary-foreground w-5 h-5 rounded-full flex items-center justify-center font-bold"
                          : isWeekendDay
                            ? "text-content-tertiary"
                            : "text-muted-foreground"
                      )}
                    >
                      {format(day, "d")}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Project bars */}
            {proyekWithDates.map(({ proyek, start, end }) => {
              const override = localOverrides[proyek.id];
              const effectiveStart = override?.startDate
                ? startOfDay(parseISO(override.startDate))
                : start;
              const effectiveEnd = override?.endDate
                ? startOfDay(parseISO(override.endDate))
                : end;

              const startOffset = differenceInDays(effectiveStart, rangeStart);
              const duration = Math.max(
                1,
                differenceInDays(effectiveEnd, effectiveStart) + 1
              );
              const barLeft = startOffset * dayWidth;
              const barWidth = duration * dayWidth;

              return (
                <div
                  key={proyek.id}
                  className="h-[44px] flex items-center border-b border-border-subtle relative"
                  style={{ width: totalWidth }}
                >
                  {/* Background grid */}
                  {days.map((day, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        "absolute top-0 bottom-0 border-r border-border-subtle",
                        isWeekend(day) && "bg-muted/30",
                        isToday(day) && "bg-warning-bg/50"
                      )}
                      style={{ left: idx * dayWidth, width: dayWidth }}
                    />
                  ))}

                  {/* Today vertical line */}
                  {todayIdx >= 0 && (
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-warning z-10 pointer-events-none"
                      style={{ left: todayIdx * dayWidth + dayWidth / 2 }}
                    />
                  )}

                  {/* Bar */}
                  <div
                    className={cn(
                      "absolute top-[10px] h-[24px] rounded-md select-none flex items-center",
                      onDateChange && "cursor-grab active:cursor-grabbing",
                      STATUS_COLORS[proyek.status] || "bg-content-tertiary",
                      override && "ring-2 ring-white shadow-lg opacity-90"
                    )}
                    style={{
                      left: Math.max(0, barLeft),
                      width: Math.max(dayWidth, barWidth),
                    }}
                    onMouseDown={(e) =>
                      onBarMouseDown(e, proyek, effectiveStart, effectiveEnd)
                    }
                    onClick={() => {
                      if (!wasDraggedRef.current) onEdit?.(proyek);
                    }}
                  >
                    {onDateChange && <GripHorizontal className="w-3 h-3 text-white/80 ml-1 shrink-0" />}
                    <span className="text-[10px] font-medium text-white truncate px-2 flex-1">
                      {proyek.code}
                    </span>
                    {/* Resize handle */}
                    {onDateChange && <div
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize rounded-r-md hover:bg-black/20"
                      onMouseDown={(e) =>
                        onResizeMouseDown(
                          e,
                          proyek,
                          effectiveStart,
                          effectiveEnd
                        )
                      }
                    />}
                  </div>
                </div>
              );
            })}

            {/* Projects without dates */}
            {proyekWithoutDates.map(({ proyek }) => (
              <div
                key={proyek.id}
                className="h-[44px] flex items-center border-b border-border-subtle relative"
                style={{ width: totalWidth }}
              >
                {days.map((day, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "absolute top-0 bottom-0 border-r border-border-subtle",
                      isWeekend(day) && "bg-muted/30",
                      isToday(day) && "bg-warning-bg/50"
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
          </div>
        </div>
      </div>
    </div>
  );
}
