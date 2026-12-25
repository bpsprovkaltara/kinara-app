/**
 * Modul: Layout aplikasi mobile `/m` (PWA)
 * Tanggung jawab: Gerbang sesi server-side dan kerangka mobile ringan.
 * Tidak memuat AppShell dasbor; provider sesi dan query datang dari root layout.
 */

import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { MobileShell } from "@/presentation/components/mobile/mobile-shell";
import { PWA_THEME_COLOR } from "@/shared/utils/pwa";

export const metadata: Metadata = {
  title: "Kinara",
  appleWebApp: { capable: true, title: "Kinara", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: PWA_THEME_COLOR,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function MobileLayout({ children }: { children: React.ReactNode }) {
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  return <MobileShell>{children}</MobileShell>;
}
