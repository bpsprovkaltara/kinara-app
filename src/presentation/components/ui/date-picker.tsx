"use client";


/**
 * Modul: UI primitif: date-picker.tsx
 * Tanggung jawab: Komponen dasar shadcn/ui (Radix + Tailwind).
 */

import * as React from "react";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { Calendar as CalendarIcon, X } from "lucide-react";

import { cn } from "@/shared/utils/cn";
import { Button } from "@/presentation/components/registry-ui/button";
import { Calendar } from "@/presentation/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/presentation/components/registry-ui/popover";

interface DatePickerProps {
    date?: Date;
    onSelect?: (date: Date | undefined) => void;
    placeholder?: string;
    className?: string;
    disabled?: boolean;
    formatStr?: string;
}

/** Komponen: DatePicker. */
export function DatePicker({
    date,
    onSelect,
    placeholder = "Pilih tanggal",
    className,
    disabled = false,
    formatStr = "PPP",
}: DatePickerProps) {
    const [open, setOpen] = React.useState(false);

    // Handle date selection
    const handleSelect = (selectedDate: Date | undefined) => {
        if (onSelect) {
            onSelect(selectedDate);
        }
        setOpen(false); // Close popover after selection
    };

    // Handle clear
    const handleClear = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onSelect) {
            onSelect(undefined);
        }
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant={"outline"}
                    disabled={disabled}
                    className={cn(
                        "w-full justify-start text-left font-normal bg-white hover:bg-warm-50 border-warm-200 text-navy-900",
                        !date && "text-navy-400",
                        className
                    )}
                >
                    <CalendarIcon className="mr-2 h-4 w-4 text-navy-400" />
                    {date ? (
                        <span className="flex-1 truncate">
                            {format(date, formatStr, { locale: id })}
                        </span>
                    ) : (
                        <span className="flex-1 truncate">{placeholder}</span>
                    )}
                    {date && !disabled && (
                        <div
                            onClick={handleClear}
                            className="ml-auto rounded-full p-0.5 hover:bg-navy-100/50 text-navy-400 hover:text-navy-600 transition-colors"
                        >
                            <X className="h-3.5 w-3.5" />
                        </div>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="center">
                <Calendar
                    mode="single"
                    selected={date}
                    onSelect={handleSelect}
                />
            </PopoverContent>
        </Popover>
    );
}
