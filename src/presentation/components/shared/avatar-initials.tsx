/**
 * Modul: Komponen: avatar-initials.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { cn } from "@/shared/utils/cn";

const colors = [
  "bg-blue-100 text-blue-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
  "bg-purple-100 text-purple-700",
  "bg-rose-100 text-rose-700",
  "bg-cyan-100 text-cyan-700",
  "bg-orange-100 text-orange-700",
  "bg-indigo-100 text-indigo-700",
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
