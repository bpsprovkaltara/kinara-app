/**
 * Modul: Komponen: avatar-initials.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { cn } from "@/shared/utils/cn";

// Token chart-1..8 dengan latar tint; teks content-primary agar lolos kontras 4.5:1.
const colors = [
  "bg-chart-1/20 text-content-primary",
  "bg-chart-2/20 text-content-primary",
  "bg-chart-3/20 text-content-primary",
  "bg-chart-4/20 text-content-primary",
  "bg-chart-5/20 text-content-primary",
  "bg-chart-6/20 text-content-primary",
  "bg-chart-7/20 text-content-primary",
  "bg-chart-8/20 text-content-primary",
];

function getColorFromName(name: string): string {
  const safe = name?.trim() || "?";
  let hash = 0;
  for (let i = 0; i < safe.length; i++) {
    hash = safe.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

function getInitials(name: string): string {
  const safe = name?.trim() || "?";
  return safe
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
}

interface AvatarInitialsProps {
  name?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** Komponen: AvatarInitials. */
export function AvatarInitials({
  name = "",
  size = "md",
  className,
}: AvatarInitialsProps) {
  const displayName = name?.trim() || "?";
  const sizeClass = {
    sm: "w-7 h-7 text-[10px]",
    md: "w-8 h-8 text-xs",
    lg: "w-10 h-10 text-sm",
  }[size];

  return (
    <div
      className={cn(
        "rounded-full flex items-center justify-center font-semibold shrink-0",
        sizeClass,
        getColorFromName(displayName),
        className
      )}
      title={displayName}
    >
      {getInitials(displayName)}
    </div>
  );
}
