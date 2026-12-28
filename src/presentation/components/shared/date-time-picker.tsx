"use client";

/**
 * Modul: Komponen: date-time-picker.tsx
 * Tanggung jawab: Pemilih tanggal dan jam, pengganti `<input type="datetime-local">`.
 *
 * Design system belum punya pemilih waktu dan DatePicker-nya tidak menerima batas
 * minimum, jadi komponen ini menyusun Popover, Calendar, dan Select dari registry.
 * Nilainya tetap string `yyyy-MM-ddTHH:mm` waktu lokal; "" = belum dipilih.
 */

import { useState } from "react";
import { format, startOfDay } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Calendar as CalendarIcon } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Calendar } from "@/presentation/components/registry-ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/presentation/components/registry-ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { cn } from "@/shared/utils/cn";
import {
  firstSelectableTime,
  formatDateTimeValue,
  MINUTE_STEP,
  parseDateTimeValue,
  withDay,
  withTime,
} from "@/shared/utils/date-time-input";

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => i * MINUTE_STEP);
const pad = (n: number) => String(n).padStart(2, "0");

interface DateTimePickerProps {
  id?: string;
  "aria-labelledby"?: string;
  /** `yyyy-MM-ddTHH:mm` waktu lokal, atau "". */
  value: string;
  onChange: (value: string) => void;
  /** Waktu paling awal yang boleh dipilih. */
  min?: Date;
  placeholder?: string;
  className?: string;
}

export function DateTimePicker({
  value,
  onChange,
  min,
  placeholder = "Pilih tanggal dan jam",
  className,
  ...triggerProps
}: DateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseDateTimeValue(value);
  const earliest = min ? firstSelectableTime(min) : undefined;
  const isPast = (time: { hour?: number; minute?: number }) =>
    !!selected && !!earliest && withTime(selected, time) < earliest;

  const emit = (date: Date) => onChange(formatDateTimeValue(date));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          {...triggerProps}
          type="button"
          variant="outline"
          className={cn(
            "justify-start border-border bg-background text-left shadow-sm",
            !selected && "font-normal text-muted-foreground",
            className,
          )}
        >
          <CalendarIcon className="text-muted-foreground" aria-hidden="true" />
          <span className="truncate">
            {selected ? format(selected, "dd MMM yyyy, HH.mm", { locale: localeId }) : placeholder}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto border-border p-0 shadow-xl"
        align="start"
        collisionPadding={8}
      >
        <Calendar
          mode="single"
          required
          selected={selected ?? undefined}
          defaultMonth={selected ?? earliest}
          onSelect={(day) => emit(withDay(selected, day, earliest))}
          disabled={earliest ? { before: startOfDay(earliest) } : undefined}
          autoFocus
          className="rounded-md bg-background"
          // Baris jam lebih lebar dari kalender; rentangkan agar tidak ada ruang kosong.
          classNames={{ root: "w-full" }}
        />
        <div className="flex items-center gap-2 border-t border-border p-3">
          <span className="text-sm text-content-secondary" aria-hidden="true">
            Jam
          </span>
          <Select
            value={selected ? pad(selected.getHours()) : ""}
            onValueChange={(hour) =>
              selected && emit(withTime(selected, { hour: Number(hour) }, earliest))
            }
            disabled={!selected}
          >
            <SelectTrigger size="sm" className="w-18" aria-label="Jam">
              <SelectValue placeholder="--" />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {HOURS.map((hour) => (
                <SelectItem
                  key={hour}
                  value={pad(hour)}
                  disabled={isPast({ hour, minute: 60 - MINUTE_STEP })}
                >
                  {pad(hour)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-sm text-content-secondary" aria-hidden="true">
            .
          </span>
          <Select
            value={selected ? pad(selected.getMinutes()) : ""}
            onValueChange={(minute) =>
              selected && emit(withTime(selected, { minute: Number(minute) }, earliest))
            }
            disabled={!selected}
          >
            <SelectTrigger size="sm" className="w-18" aria-label="Menit">
              <SelectValue placeholder="--" />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {MINUTES.map((minute) => (
                <SelectItem
                  key={minute}
                  value={pad(minute)}
                  disabled={isPast({ minute })}
                >
                  {pad(minute)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            size="sm"
            className="ml-auto"
            disabled={!selected}
            onClick={() => setOpen(false)}
          >
            Selesai
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
