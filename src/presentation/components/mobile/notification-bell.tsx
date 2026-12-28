"use client";

/**
 * Modul: Komponen: notification-bell.tsx
 * Tanggung jawab: Tombol lonceng di header mobile dengan jumlah notifikasi belum dibaca.
 */

import Link from "next/link";
import { Bell } from "lucide-react";
import { useNotificationsList } from "@/presentation/hooks/use-notifications";
import { MOBILE_BASE_PATH } from "@/shared/utils/pwa";

export function NotificationBell() {
  // limit 1 cukup: yang dibutuhkan hanya unreadCount dari server.
  const { data } = useNotificationsList({ limit: 1 });
  const unread = data?.unreadCount ?? 0;
  const label = unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi";

  return (
    <Link
      href={`${MOBILE_BASE_PATH}/notifikasi`}
      aria-label={label}
      className="relative inline-flex size-9 items-center justify-center rounded-full text-content-secondary transition-colors duration-fast ease-out hover:bg-surface-sunken hover:text-content-primary"
    >
      <Bell className="size-5" aria-hidden="true" />
      {unread > 0 ? (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-brand-accent px-1 text-center text-[11px] font-semibold leading-5 text-brand-accent-fg"
        >
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
