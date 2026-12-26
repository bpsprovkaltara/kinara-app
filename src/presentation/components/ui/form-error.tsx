/**
 * Modul: UI primitif: form-error.tsx
 * Tanggung jawab: Komponen dasar shadcn/ui (Radix + Tailwind).
 */

import { cn } from "@/shared/utils/cn";

interface FormErrorProps {
  message?: any;
  className?: string;
}

/** Komponen: FormError. */
export function FormError({ message, className }: FormErrorProps) {
  if (!message) return null;
  
  return (
    <p className={cn("text-[11px] font-medium text-feedback-danger mt-1 animate-in fade-in-0 slide-in-from-top-1 duration-150 ease-out", className)}>
      {String(message)}
    </p>
  );
}
