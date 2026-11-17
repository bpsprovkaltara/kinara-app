"use client";


/**
 * Modul: UI primitif: calendar.tsx
 * Tanggung jawab: Komponen dasar shadcn/ui (Radix + Tailwind).
 */

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
    addMonths,
    eachDayOfInterval,
    endOfMonth,
    endOfWeek,
    format,
    isSameDay,
    isSameMonth,
    startOfMonth,
    startOfWeek,
    subMonths,
} from "date-fns";
import { id } from "date-fns/locale";

import { cn } from "@/shared/utils/cn";
import { Button } from "@/presentation/components/registry-ui/button";

export type CalendarProps = {
    mode?: "single";
    selected?: Date;
    onSelect?: (date: Date | undefined) => void;
    className?: string;
    disabled?: (date: Date) => boolean;
};

/** Komponen: Calendar. */
export function Calendar({
    mode = "single",
    selected,
    onSelect,
    className,
    disabled,
}: CalendarProps) {
    const [currentMonth, setCurrentMonth] = React.useState<Date>(
        selected || new Date(),
    );

    const days = React.useMemo(() => {
        const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
        const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
        return eachDayOfInterval({ start, end });
    }, [currentMonth]);

    const weekDays = React.useMemo(() => {
        const start = startOfWeek(new Date(), { weekStartsOn: 1 });
        return Array.from({ length: 7 }).map((_, i) =>
            format(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), "EEEEE", { locale: id }),
        );
    }, []);

    const handlePreviousMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
    const handleNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));

    const handleSelectDefaults = (day: Date) => {
        if (mode === "single" && onSelect) {
            if (selected && isSameDay(day, selected)) {
                onSelect(undefined);
            } else {
                onSelect(day);
            }
        }
    };

    return (
        <div className={cn("p-3 w-fit bg-white rounded-md border border-warm-200 shadow-sm", className)}>
            <div className="flex items-center justify-between mb-4 space-x-2">
                <p className="text-sm font-medium text-navy-900 capitalize">
                    {format(currentMonth, "MMMM yyyy", { locale: id })}
                </p>
                <div className="flex items-center space-x-1">
                    <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7 bg-transparent border-transparent hover:bg-navy-50 text-navy-600"
                        onClick={handlePreviousMonth}
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7 bg-transparent border-transparent hover:bg-navy-50 text-navy-600"
                        onClick={handleNextMonth}
                    >
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-2">
                {weekDays.map((day, i) => (
                    <div
                        key={i}
                        className="text-[0.8rem] font-medium text-navy-400 text-center flex items-center justify-center h-8 w-8"
                    >
                        {day}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
                {days.map((day, i) => {
                    const isSelected = selected ? isSameDay(day, selected) : false;
                    const isCurrentMonth = isSameMonth(day, currentMonth);
                    const isDisabled = disabled ? disabled(day) : false;
                    const isToday = isSameDay(day, new Date());

                    return (
                        <button
                            key={i}
                            onClick={() => !isDisabled && handleSelectDefaults(day)}
                            disabled={isDisabled}
                            className={cn(
                                "h-8 w-8 text-sm p-0 font-normal rounded-md flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-400 focus-visible:ring-offset-1",
                                !isCurrentMonth && "text-navy-300 opacity-50 invisible", // Hide days outside month for cleaner look or keep invisible
                                isCurrentMonth && "text-navy-700 hover:bg-navy-50",
                                isSelected &&
                                "bg-navy-900 text-white hover:bg-navy-800 font-medium shadow-sm",
                                isToday && !isSelected && "bg-navy-50 text-navy-900 font-semibold border border-navy-200",
                                isDisabled && "text-navy-300 opacity-50 cursor-not-allowed hover:bg-transparent"
                            )}
                        >
                            {format(day, "d")}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
