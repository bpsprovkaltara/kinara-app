/**
 * Skeleton loading untuk halaman Proyek — Phase 1 performance plan.
 */
import { Skeleton } from "@/presentation/components/registry-ui/skeleton";

export default function ProyekLoading() {
  return (
    <div className="flex-1 px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-60" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-warm-200 bg-white p-5 space-y-3">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
