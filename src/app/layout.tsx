/**
 * Modul: Layout aplikasi
 * Tanggung jawab: Root layout Next.js — provider session & query.
 */

import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { QueryProvider } from "@/presentation/providers/query-provider";
import { SessionProvider } from "@/presentation/providers/session-provider";
import { TooltipProvider } from "@/presentation/components/ui/tooltip";
import { getSafeSession } from "@/infrastructure/auth/safe-session";
import "./globals.css";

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
    <html lang="id" className={GeistSans.variable}>
      <body className="font-sans antialiased">
        <SessionProvider session={session}>
          <QueryProvider>
            <TooltipProvider>{children}</TooltipProvider>
          </QueryProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
