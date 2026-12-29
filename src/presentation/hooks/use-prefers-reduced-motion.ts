/**
 * Modul: Hook: use-prefers-reduced-motion.ts
 * Tanggung jawab: Membaca preferensi `prefers-reduced-motion` untuk animasi JS
 * (mis. Web Animations dnd-kit) yang tidak terjangkau aturan CSS global di bps-tokens.css.
 */

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getSnapshot(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(QUERY).matches;
}

/** Hook: true bila pengguna meminta gerak dikurangi; false saat render server. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
