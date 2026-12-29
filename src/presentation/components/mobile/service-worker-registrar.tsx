"use client";

/**
 * Modul: Komponen: service-worker-registrar.tsx
 * Tanggung jawab: Mendaftarkan `/sw.js` (scope `/m`) di build produksi dan
 * menawarkan muat ulang saat versi baru service worker menunggu.
 */

import { useEffect } from "react";
import { toast } from "sonner";
import { MOBILE_BASE_PATH } from "@/shared/utils/pwa";

/** Minta worker yang menunggu untuk aktif; halaman dimuat ulang saat controller berganti. */
function activateWaitingWorker(registration: ServiceWorkerRegistration) {
  registration.waiting?.postMessage({ type: "SKIP_WAITING" });
}

function offerUpdate(registration: ServiceWorkerRegistration) {
  toast("Versi baru Kinara tersedia", {
    id: "kinara-sw-update",
    duration: Infinity,
    action: { label: "Muat ulang", onClick: () => activateWaitingWorker(registration) },
  });
}

/**
 * Komponen tanpa tampilan. Di mode dev service worker tidak didaftarkan supaya
 * cache aset tidak mengganggu hot reload.
 */
export function ServiceWorkerRegistrar({ enabled = process.env.NODE_ENV === "production" }: { enabled?: boolean }) {
  useEffect(() => {
    if (!enabled || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    let reloading = false;
    let controlled = !!navigator.serviceWorker.controller;

    const onControllerChange = () => {
      // Pemasangan pertama (`clients.claim`) bukan pembaruan: muat ulang akan membuang isian pegawai.
      if (!controlled) {
        controlled = true;
        return;
      }
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };

    navigator.serviceWorker
      .register("/sw.js", { scope: MOBILE_BASE_PATH, updateViaCache: "none" })
      .then((registration) => {
        if (cancelled) return;
        // Hanya tawarkan muat ulang bila sudah ada worker lama yang mengendalikan halaman.
        if (registration.waiting && navigator.serviceWorker.controller) offerUpdate(registration);
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          installing?.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              offerUpdate(registration);
            }
          });
        });
      })
      .catch(() => {
        // Gagal daftar (mis. HTTP non-aman) tidak boleh mengganggu aplikasi; tetap jalan online.
      });

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, [enabled]);

  return null;
}
