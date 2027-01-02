"use client";

/**
 * Modul: Komponen: mobile-shell.tsx
 * Tanggung jawab: Kerangka aplikasi mobile `/m` — header ringkas, konten, dan
 * tab bawah (Hari ini, Tugas saya). Sengaja tidak memuat AppShell dasbor
 * (sidebar, pencarian global, jembatan KIPAPP) agar unduhan pertama di ponsel kecil.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, ExternalLink, ListTodo, LogOut } from "lucide-react";
import { KinaraWordmark } from "@/presentation/components/shared/kinara-wordmark";
import { cn } from "@/shared/utils/cn";
import { useGoogleDriveOutcomeToast } from "@/presentation/hooks/use-google-drive";
import { MOBILE_BASE_PATH } from "@/shared/utils/pwa";
import { NotificationBell } from "./notification-bell";
import { ServiceWorkerRegistrar } from "./service-worker-registrar";
import { useRefreshOnForeground } from "./use-refresh-on-foreground";

const TABS = [
  { href: MOBILE_BASE_PATH, label: "Hari ini", icon: CalendarCheck },
  { href: `${MOBILE_BASE_PATH}/tugas`, label: "Tugas saya", icon: ListTodo },
] as const;

/** Tab aktif: `/m` hanya cocok persis; tab lain cocok untuk sub-path-nya juga. */
export function isTabActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === MOBILE_BASE_PATH) return pathname === MOBILE_BASE_PATH;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  useRefreshOnForeground();
  useGoogleDriveOutcomeToast();

  return (
    <div className="flex min-h-dvh flex-col bg-surface-canvas">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border-subtle bg-surface-raised/95 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <KinaraWordmark className="h-[22px] text-content-brand" />
        <div className="flex items-center gap-2">
          <a
            href="/dashboard"
            className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1 text-body-sm text-content-secondary transition-colors duration-fast ease-out hover:text-content-primary"
          >
            <span className="max-[360px]:sr-only">Versi web</span>
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
          <NotificationBell />
          <a
            href="/auth/sso/logout"
            aria-label="Keluar"
            title="Keluar"
            className="inline-flex size-10 items-center justify-center rounded-md text-content-secondary hover:text-content-primary"
          >
            <LogOut className="size-5" aria-hidden="true" />
          </a>
        </div>
      </header>

      <main className="flex-1 px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-4">{children}</main>

      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-border-subtle bg-surface-raised pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid list-none grid-cols-2 ps-0 *:mt-0">
          {TABS.map(({ href, label, icon: Icon }) => {
            const active = isTabActive(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-[color,transform] duration-fast ease-out active:scale-[0.98]",
                    active ? "text-content-brand" : "text-content-secondary",
                  )}
                >
                  <Icon className="size-5" aria-hidden="true" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <ServiceWorkerRegistrar />
    </div>
  );
}
