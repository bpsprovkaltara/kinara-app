"use client";


/**
 * Modul: Provider: session-provider.tsx
 * Tanggung jawab: React context provider aplikasi.
 */

import { SessionProvider as NextAuthSessionProvider } from "next-auth/react";
import type { Session } from "next-auth";

export function SessionProvider({ 
  children, 
  session 
}: { 
  children: React.ReactNode; 
  session?: Session | null;
}) {
  return (
    <NextAuthSessionProvider session={session}>
      {children}
    </NextAuthSessionProvider>
  );
}
