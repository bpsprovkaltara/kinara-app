import { lazy, Suspense, type ComponentProps } from 'react';

const Weave = lazy(() => import('./weave'));

/** Menandai gambar diam yang sudah terunduh, supaya `.still` di `landing.css` memudarkannya masuk. */
function markLoaded(image: HTMLImageElement | null) {
  // Gambar dari HTML awal bisa selesai terunduh sebelum React terpasang, jadi `onLoad` saja tidak cukup.
  if (image?.complete) image.dataset.loaded = '';
}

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
        <img
          ref={markLoaded}
          src={still}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          onLoad={(event) => {
            event.currentTarget.dataset.loaded = '';
          }}
          className="still absolute inset-0 size-full object-cover"
        />
      </picture>
      <Suspense>{ready && <Weave {...scene} />}</Suspense>
    </>
  );
}
