/**
 * Modul: Layout aplikasi
 * Tanggung jawab: Root layout Next.js — provider session & query.
 */

import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
// Fraunces: font serif display untuk heading — memberikan kesan elegan pada judul halaman
import { Fraunces } from "next/font/google";
import { QueryProvider } from "@/presentation/providers/query-provider";
import { SessionProvider } from "@/presentation/providers/session-provider";
import { TooltipProvider } from "@/presentation/components/ui/tooltip";
import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { Toaster } from "sonner";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
  variable: "--font-fraunces",
});

export const metadata: Metadata = {
  title: "Kinara — Sistem Manajemen Kinerja ASN",
  description: "Sistem manajemen kinerja pegawai ASN berbasis web",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSafeSession();

  return (
    <html lang="id" className={`${GeistSans.variable} ${fraunces.variable}`}>
      <body className="font-sans antialiased">
        <SessionProvider session={session}>
          <QueryProvider>
            <TooltipProvider>{children}</TooltipProvider>
          </QueryProvider>
          <Toaster richColors position="top-right" />
        </SessionProvider>
      </body>
    </html>
  );
}
