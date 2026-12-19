/**
 * Modul: Komponen: page-header.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { cn } from "@/shared/utils/cn";

interface PageHeaderProps {
  title?: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
}

/** Komponen: PageHeader. */
export function PageHeader({
  title,
  description,
  children,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn("flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4", className)}
    >
      {(title || description) && (
        <div>
          {title && (
            <h2 className="text-lg font-semibold text-content-primary">{title}</h2>
          )}
          {description && (
            <p className="text-sm text-content-secondary mt-0.5">{description}</p>
          )}
        </div>
      )}
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}
