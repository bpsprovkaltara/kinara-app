/**
 * Modul: Komponen: empty-state.tsx
 * Tanggung jawab: Keadaan kosong/galat Kinara di atas pola registry `empty-state`.
 */

import { type LucideIcon, Inbox } from "lucide-react";
import { EmptyState as RegistryEmptyState } from "@/presentation/components/patterns/empty-state";
import { cn } from "@/shared/utils/cn";
import { FADE_IN } from "@/presentation/components/shared/motion";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Komponen: EmptyState.
 * `action` tetap ReactNode karena pola registry hanya menerima `{label, onClick}`
 * tanpa `disabled`, ikon, atau grup tombol yang dipakai pemanggil Kinara.
 */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn(FADE_IN, className)}>
      <RegistryEmptyState
        compact
        illustration={
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-content-tertiary">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </span>
        }
        title={title}
        description={description}
        className={cn(action && "pb-3")}
      />
      {action && <div className="flex justify-center px-4 pb-8">{action}</div>}
    </div>
  );
}
