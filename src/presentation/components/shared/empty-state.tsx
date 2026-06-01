/**
 * Modul: Komponen: empty-state.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { type LucideIcon, Inbox } from "lucide-react";
import { cn } from "@/shared/utils/cn";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

/** Komponen: EmptyState. */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-12 text-center",
        className
      )}
    >
      <div className="w-12 h-12 rounded-full bg-warm-100 flex items-center justify-center mb-4">
        <Icon className="h-6 w-6 text-navy-400" />
      </div>
      <h3 className="text-sm font-semibold text-navy-700 mb-1">{title}</h3>
      {description && (
        <p className="text-sm text-navy-400 max-w-sm mb-4">{description}</p>
      )}
      {action}
    </div>
  );
}
