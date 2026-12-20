import {
  PageSkeleton as RegistryPageSkeleton,
  type PageSkeletonProps,
} from '@/presentation/components/patterns/page-skeleton';

/** Satu pengumuman untuk placeholder halaman yang bersifat dekoratif. */
export function PageSkeleton(props: PageSkeletonProps) {
  return (
    <>
      <span role="status" className="sr-only">Memuat halaman…</span>
      <div aria-hidden="true" className="contents">
        <RegistryPageSkeleton {...props} />
      </div>
    </>
  );
}
