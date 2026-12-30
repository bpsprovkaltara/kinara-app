"use client";

/**
 * Modul: Kain tenun di panel kanan halaman login.
 * Tanggung jawab: Membungkus `useWebGL` agar halaman login tetap dapat menjadi Server Component.
 */

import { Cloth } from "@/presentation/components/landing/cloth";
import { useWebGL } from "@/presentation/components/landing/use-webgl";

export function LoginCloth() {
  const webgl = useWebGL();
  return <Cloth still="/landing/tenun-selesai.webp" ready={webgl} eager view="selesai" ground="#0a1c30" />;
}
