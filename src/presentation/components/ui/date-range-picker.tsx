"use client";

/**
 * Modul: UI primitif: date-range-picker.tsx
 * Tanggung jawab: Pemilih rentang tanggal ringan untuk form inline.
 */

import * as React from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  isWithinInterval,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { id } from "date-fns/locale";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  MousePointer2,
  X,
} from "lucide-react";

import { cn } from "@/shared/utils/cn";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/presentation/components/registry-ui/popover";

export interface DateRangeValue {
  from?: Date;
  to?: Date;
}

interface DateRangePickerProps {
  value?: DateRangeValue;
  onSelect?: (value: DateRangeValue) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

function formatRange(value?: DateRangeValue) {
  if (!value?.from) return null;
  if (!value.to) return format(value.from, "dd MMM yyyy", { locale: id });
  return `${format(value.from, "dd MMM", { locale: id })} - ${format(value.to, "dd MMM yyyy", { locale: id })}`;
}

/** Komponen: DateRangePicker. */
export function DateRangePicker({
  value,
  onSelect,
  placeholder = "Rentang tanggal",
  className,
  disabled = false,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false);
  const [currentMonth, setCurrentMonth] = React.useState<Date>(
    value?.from ?? new Date(),
  );

  const days = React.useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const weekDays = React.useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 7 }).map((_, index) =>
      format(
        new Date(
          start.getFullYear(),
          start.getMonth(),
          start.getDate() + index,
        ),
        "EEEEE",
        { locale: id },
      ),
    );
  }, []);

  function handleSelectDate(day: Date) {
    const from = value?.from;
    const to = value?.to;

    if (!from || to) {
      onSelect?.({ from: day, to: undefined });
      return;
    }

    if (isBefore(day, from)) {
      onSelect?.({ from: day, to: from });
    } else {
      onSelect?.({ from, to: day });
    }
    setOpen(false);
  }

  function handleClear(event: React.MouseEvent) {
    event.stopPropagation();
    onSelect?.({ from: undefined, to: undefined });
  }

  const label = formatRange(value);
  const isPickingEnd = Boolean(value?.from && !value.to);
  const stepLabel = isPickingEnd ? "Selesai" : "Mulai";
  const helperText = isPickingEnd
    ? "Pilih tanggal selesai untuk menutup rentang."
    : "Pilih tanggal mulai rentang aktivitas.";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className={cn(
            "w-full justify-start text-left font-normal bg-white hover:bg-warm-50 border-warm-200 text-navy-900 transition-[background-color,box-shadow] duration-200",
            !label && "text-navy-400",
            isPickingEnd &&
              "bg-navy-50/80 shadow-[0_0_0_1px_rgba(15,23,42,0.18)] ",
            className,
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4 text-navy-400" />
          <span className="flex-1 truncate">{label ?? placeholder}</span>
          {label && !disabled && (
            <span
              onClick={handleClear}
              className="ml-auto rounded-full p-0.5 hover:bg-navy-100/50 text-navy-400 hover:text-navy-600 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="center">
        <div className="p-3 w-fit bg-white rounded-md border border-warm-200 shadow-sm">
          <div
            className={cn(
              "mb-3 flex items-center gap-2 rounded-md px-2.5 py-2 text-xs transition-colors",
              isPickingEnd
                ? "bg-navy-50 text-navy-700"
                : "bg-warm-50 text-navy-500",
            )}
          >
            <MousePointer2
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-200",
                isPickingEnd && "translate-x-0.5 text-navy-700",
              )}
            />
            <span>{helperText}</span>
          </div>
          <div className="flex items-center justify-between mb-4 space-x-2">
            <p className="text-sm font-medium text-navy-900 capitalize">
              {format(currentMonth, "MMMM yyyy", { locale: id })}
            </p>
            <div className="flex items-center space-x-1">
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7 bg-transparent border-transparent hover:bg-navy-50 text-navy-600"
                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7 bg-transparent border-transparent hover:bg-navy-50 text-navy-600"
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-2">
            {weekDays.map((day, index) => (
              <div
                key={`${day}-${index}`}
                className="text-[0.8rem] font-medium text-navy-400 text-center flex items-center justify-center h-8 w-8"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {days.map((day) => {
              const isCurrentMonth = isSameMonth(day, currentMonth);
              const isStart = value?.from ? isSameDay(day, value.from) : false;
              const isEnd = value?.to ? isSameDay(day, value.to) : false;
              const isBetween =
                value?.from && value?.to
                  ? isWithinInterval(day, { start: value.from, end: value.to })
                  : false;
              const isFutureEnd =
                value?.from && !value.to && isAfter(day, value.from);

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => handleSelectDate(day)}
                  className={cn(
                    "h-8 w-8 text-sm p-0 font-normal rounded-md flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-400 focus-visible:ring-offset-1",
                    !isCurrentMonth && "text-navy-300 opacity-50 invisible",
                    isCurrentMonth && "text-navy-700 hover:bg-navy-50",
                    isBetween && "bg-navy-50 text-navy-900",
                    isFutureEnd &&
                      "ring-1 ring-inset ring-navy-100 hover:bg-navy-100",
                    (isStart || isEnd) &&
                      "bg-navy-900 text-white hover:bg-navy-800 font-medium shadow-sm",
                    isStart &&
                      isPickingEnd &&
                      "ring-2 ring-navy-300 ring-offset-1",
                  )}
                >
                  {format(day, "d")}
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
