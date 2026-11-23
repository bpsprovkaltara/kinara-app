/**
 * Modul: Layout aplikasi
 * Tanggung jawab: Root layout Next.js — provider session & query.
 */

import type { Metadata } from "next";
import { Suspense } from "react";
import { GeistSans } from "geist/font/sans";
// Fraunces: font serif display untuk heading — memberikan kesan elegan pada judul halaman
import { Fraunces } from "next/font/google";
import { QueryProvider } from "@/presentation/providers/query-provider";
import { SessionProvider } from "@/presentation/providers/session-provider";
import { TooltipProvider } from "@/presentation/components/registry-ui/tooltip";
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

async function ApplicationProviders({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSafeSession();

  return (
    <SessionProvider session={session}>
      <QueryProvider>
        <TooltipProvider>{children}</TooltipProvider>
      </QueryProvider>
      <Toaster richColors position="top-right" />
    </SessionProvider>
  );
}

function SessionFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center" role="status">
      <span className="sr-only">Memuat sesi pengguna…</span>
    </div>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${GeistSans.variable} ${fraunces.variable}`}>
      <body className="font-sans antialiased">
        {/* Akses cookie sesi bersifat runtime dan wajib berada di batas Suspense. */}
        <Suspense fallback={<SessionFallback />}>
          <ApplicationProviders>{children}</ApplicationProviders>
        </Suspense>
      </body>
    </html>
  );
}
