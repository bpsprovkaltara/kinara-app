/**
 * Modul: Komponen: task-empty-state.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { ListTodo, Plus, X } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { cn } from "@/shared/utils/cn";

interface TaskEmptyStateProps {
  title?: string;
  description?: string;
  onCreateClick?: () => void;
  onReset?: () => void;
  className?: string;
}

/** Komponen: TaskEmptyState. */
export function TaskEmptyState({
  title = "Belum ada task",
  description = "Mulai kelola pekerjaan Anda dengan menambahkan task baru.",
  onCreateClick,
  className,
}: TaskEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-16 px-4 text-center bg-white rounded-xl border border-dashed border-warm-300",
        className
      )}
    >
      <div className="w-16 h-16 rounded-full bg-navy-50 flex items-center justify-center mb-4">
        <ListTodo className="h-8 w-8 text-navy-400" />
      </div>
      <h3 className="text-lg font-semibold text-navy-900 mb-1">{title}</h3>
      <p className="text-sm text-navy-500 max-w-xs mx-auto mb-6">
        {description}
      </p>
      {onCreateClick && (
        <Button
          onClick={onCreateClick}
          className="bg-navy-800 hover:bg-navy-700 text-white gap-2"
        >
          <Plus className="h-4 w-4" />
          Tambah Task Baru
        </Button>
      )}
    </div>
  );
}
