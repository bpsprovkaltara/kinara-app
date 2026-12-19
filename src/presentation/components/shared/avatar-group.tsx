/**
 * Modul: Komponen: avatar-group.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { cn } from "@/shared/utils/cn";
import { AvatarInitials } from "./avatar-initials";

interface AvatarGroupProps {
  names: string[];
  max?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** Komponen: AvatarGroup. */
export function AvatarGroup({
  names,
  max = 4,
  size = "sm",
  className,
}: AvatarGroupProps) {
  const visible = names.slice(0, max);
  const remaining = names.length - max;

  const overlapClass = {
    sm: "-ml-2",
    md: "-ml-2.5",
    lg: "-ml-3",
  }[size];

  const counterSize = {
    sm: "w-7 h-7 text-[10px]",
    md: "w-8 h-8 text-xs",
    lg: "w-10 h-10 text-sm",
  }[size];

  return (
    <div className={cn("flex items-center", className)}>
      {visible.map((name, i) => (
        <div
          key={name + i}
          className={cn(
            "ring-2 ring-white rounded-full",
            i > 0 && overlapClass
          )}
        >
          <AvatarInitials name={name} size={size} />
        </div>
      ))}
      {remaining > 0 && (
        <div
          className={cn(
            "rounded-full flex items-center justify-center font-medium bg-muted text-content-secondary ring-2 ring-card",
            overlapClass,
            counterSize
          )}
        >
          +{remaining}
        </div>
      )}
    </div>
  );
}
