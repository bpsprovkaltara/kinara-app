"use client";

/**
 * Template grup dasbor: isi halaman masuk dengan fade + naik 8px (token DS
 * `animate-page-in`, 200ms ease-out) setiap perpindahan rute. Sidebar dan topbar
 * ada di layout, jadi tidak ikut beranimasi; tidak ada animasi keluar.
 *
 * Next.js hanya memasang ulang template bila segmen anak langsung berubah, sehingga
 * daftar → detail (`/proyek` → `/proyek/[id]`) tidak akan beranimasi. Kunci `pathname`
 * menutup celah itu; perubahan query (`?tab=`) tidak memasang ulang halaman.
 */
import { usePathname } from "next/navigation";

export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="animate-page-in">
      {children}
    </div>
  );
}
