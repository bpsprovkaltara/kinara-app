/**
 * Kerangka memuat grup dasbor (tampil saat segmen anak mana pun dimuat), memakai pola registry `page-skeleton`.
 */
import { PageSkeleton } from "@/presentation/components/patterns/page-skeleton";

export default function DashboardGroupLoading() {
  return <PageSkeleton variant="table" rows={8} cols={5} className="flex-1 px-6 lg:px-8 py-6 lg:py-8" />;
}
