/**
 * Skeleton loading untuk halaman Task — Phase 1 performance plan.
 */
import { Skeleton } from "@/presentation/components/registry-ui/skeleton";

export default function TaskLoading() {
  return (
    <div className="flex-1 px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-9 w-48 rounded-lg" />
        <Skeleton className="h-9 w-36 rounded-lg" />
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>
      <div className="rounded-xl border border-warm-200 bg-white overflow-hidden">
        <div className="divide-y divide-warm-100">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-6 py-3.5">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
