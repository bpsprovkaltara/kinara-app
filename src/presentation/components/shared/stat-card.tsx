/**
 * Modul: Komponen: stat-card.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { type LucideIcon } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { Card, CardContent } from "@/presentation/components/registry-ui/card";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  iconColor?: string;
  iconBgColor?: string;
  trend?: {
    value: string;
    positive: boolean;
  };
  className?: string;
}

/** Komponen: StatCard. */
export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = "text-navy-600",
  iconBgColor = "bg-navy-50",
  trend,
  className,
}: StatCardProps) {
  return (
    <Card
      className={cn(
        "border-warm-200 hover:shadow-md transition-shadow",
        className
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-sm text-navy-500 font-medium">{title}</p>
            <p className="text-2xl font-bold text-navy-900">{value}</p>
            {subtitle && (
              <p className="text-xs text-navy-400">{subtitle}</p>
            )}
            {trend && (
              <p
                className={cn(
                  "text-xs font-medium",
                  trend.positive ? "text-emerald-600" : "text-red-500"
                )}
              >
                {trend.positive ? "+" : ""}
                {trend.value}
              </p>
            )}
          </div>
          <div
            className={cn(
              "w-10 h-10 rounded-lg flex items-center justify-center shrink-0",
              iconBgColor
            )}
          >
            <Icon className={cn("h-5 w-5", iconColor)} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
