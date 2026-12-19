/**
 * Kerangka memuat halaman Proyek memakai pola registry `page-skeleton`.
 */
import { PageSkeleton } from "@/presentation/components/patterns/page-skeleton";

export default function ProyekLoading() {
  return <PageSkeleton variant="cards" className="flex-1 px-6 lg:px-8 py-6 lg:py-8" />;
}
