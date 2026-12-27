"use client";

/**
 * Modul: Komponen: date-field.tsx
 * Tanggung jawab: Label + DatePicker design system untuk form yang menyimpan
 * tanggal sebagai string `yyyy-MM-dd` ("" = kosong), pengganti `<input type="date">`.
 */

import type { ReactNode } from "react";
import { DatePicker } from "@/presentation/components/registry-ui/date-picker";
import { Label } from "@/presentation/components/registry-ui/label";
import { cn } from "@/shared/utils/cn";
import { formatDateValue, parseDateValue } from "@/shared/utils/date-time-input";

interface DateFieldProps {
  /** Harus unik di halaman; dipakai tombol pemilih dan labelnya. */
  id: string;
  label: ReactNode;
  /** `yyyy-MM-dd`; kosong bila "", null, atau undefined. */
  value: string | null | undefined;
  /** Menerima `yyyy-MM-dd`, atau "" saat tanggal dihapus. */
  onChange: (value: string) => void;
  invalid?: boolean;
  /** Kelas pembungkus (jarak label ke tombol). */
  className?: string;
  /** Kelas tombol pemilih. */
  triggerClassName?: string;
}

export function DateField({
  id,
  label,
  value,
  onChange,
  invalid = false,
  className,
  triggerClassName,
}: DateFieldProps) {
  const labelId = `${id}-label`;
  return (
    <div className={cn("space-y-2", className)}>
      {/* Tanpa htmlFor: label asli tombol akan menggantikan isinya, sehingga tanggal terpilih tidak dibacakan. */}
      <Label id={labelId}>{label}</Label>
      <DatePicker
        id={id}
        aria-labelledby={`${labelId} ${id}`}
        aria-invalid={invalid ? true : undefined}
        date={parseDateValue(value)}
        onChange={(date) => onChange(formatDateValue(date))}
        formatStr="dd MMM yyyy"
        className={triggerClassName}
      />
    </div>
  );
}
