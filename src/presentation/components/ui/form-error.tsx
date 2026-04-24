import { cn } from "@/shared/utils/cn";

interface FormErrorProps {
  message?: any;
  className?: string;
}

export function FormError({ message, className }: FormErrorProps) {
  if (!message) return null;
  
  return (
    <p className={cn("text-[11px] font-medium text-red-500 mt-1 animate-in fade-in slide-in-from-top-1", className)}>
      {String(message)}
    </p>
  );
}
