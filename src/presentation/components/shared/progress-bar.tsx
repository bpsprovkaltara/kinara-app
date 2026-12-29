/**
 * Modul: Komponen: progress-bar.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { cn } from "@/shared/utils/cn";

interface ProgressBarProps {
  value: number;
  max?: number;
  showLabel?: boolean;
  size?: "sm" | "md" | "lg";
  color?: string;
  className?: string;
}

/** Komponen: ProgressBar. */
export function ProgressBar({
  value,
  max = 100,
  showLabel = true,
  size = "sm",
  color,
  className,
}: ProgressBarProps) {
  const percentage = Math.min(Math.round((value / max) * 100), 100);

  const getColor = () => {
    if (color) return color;
    if (percentage >= 80) return "bg-success";
    if (percentage >= 50) return "bg-warning";
    return "bg-destructive";
  };

  const heightClass = {
    sm: "h-1.5",
    md: "h-2",
    lg: "h-3",
  }[size];

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className={cn("flex-1 rounded-full bg-muted overflow-hidden", heightClass)}>
        <div
          className={cn("h-full rounded-full transition-[width,background-color] duration-slow ease-out", getColor())}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {showLabel && (
        <span className="text-xs font-medium text-content-secondary tabular-nums w-9 text-right">
          {percentage}%
        </span>
      )}
    </div>
  );
}
