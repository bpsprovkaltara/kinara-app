import { lazy, Suspense, type ComponentProps } from 'react';

const Weave = lazy(() => import('./weave'));

/** Kain bergerak di atas gambar diamnya, sehingga peramban tanpa WebGL tetap menampilkan tenunan. */
export function Cloth({
  still,
  upright,
  ready,
  eager,
  ...scene
}: { still: string; upright?: string; ready: boolean; eager?: boolean } & ComponentProps<typeof Weave>) {
  return (
    <>
      <picture>
        {upright && <source media="(max-aspect-ratio: 4/5)" srcSet={upright} />}
        <img src={still} alt="" loading={eager ? 'eager' : 'lazy'} className="absolute inset-0 size-full object-cover" />
      </picture>
      <Suspense>{ready && <Weave {...scene} />}</Suspense>
    </>
  );
}
