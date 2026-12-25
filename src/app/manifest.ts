/**
 * Modul: Manifest aplikasi web (PWA)
 * Tanggung jawab: Metadata route Next.js yang menyajikan `/manifest.webmanifest`
 * agar Kinara mobile (`/m`) bisa dipasang di layar utama ponsel.
 * Scope dibatasi ke `/m` supaya tautan ke halaman dasbor desktop terbuka di peramban.
 */

import type { MetadataRoute } from "next";
import {
  MOBILE_BASE_PATH,
  PWA_BACKGROUND_COLOR,
  PWA_THEME_COLOR,
} from "@/shared/utils/pwa";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: MOBILE_BASE_PATH,
    name: "Kinara",
    short_name: "Kinara",
    description: "Catat aktivitas harian dan lihat tugas Anda di Kinara.",
    lang: "id",
    start_url: MOBILE_BASE_PATH,
    scope: MOBILE_BASE_PATH,
    display: "standalone",
    orientation: "portrait",
    background_color: PWA_BACKGROUND_COLOR,
    theme_color: PWA_THEME_COLOR,
    icons: [
      { src: "/icons/kinara-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/kinara-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/kinara-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Catat aktivitas",
        url: `${MOBILE_BASE_PATH}?catat=1`,
        icons: [{ src: "/icons/kinara-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Tugas saya",
        url: `${MOBILE_BASE_PATH}/tugas`,
        icons: [{ src: "/icons/kinara-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
