"use client";

/**
 * Panel drawer kanan untuk form dengan banyak field (lebih nyaman daripada modal).
 */

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/presentation/components/registry-ui/sheet";
import { cn } from "@/shared/utils/cn";

interface FormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function FormSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: FormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn(
          "flex w-full flex-col gap-0 p-0 sm:max-w-lg [&>button]:top-5",
          className,
        )}
      >
        <SheetHeader className="shrink-0 space-y-1 border-b border-border px-6 py-5 text-left">
          <SheetTitle className="text-content-primary">{title}</SheetTitle>
          {description ? (
            <SheetDescription className="text-content-secondary">{description}</SheetDescription>
          ) : null}
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>
        {footer ? (
          <SheetFooter className="shrink-0 border-t border-border px-6 py-4 sm:justify-end">
            {footer}
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
