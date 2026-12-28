"use client";

/**
 * Modul: Halaman: /m/notifikasi
 * Tanggung jawab: Daftar notifikasi pegawai di aplikasi mobile — termasuk
 * penugasan baru dari delegasi ketua tim. Ketuk untuk menandai dibaca dan membuka tujuannya.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { CheckCheck, Loader2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { cn } from "@/shared/utils/cn";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsList,
  type Notification,
} from "@/presentation/hooks/use-notifications";
import { mobileNotificationHref } from "@/shared/utils/pwa";

const LIST_LIMIT = 30;

export default function MobileNotifikasiPage() {
  const router = useRouter();
  const query = useNotificationsList({ limit: LIST_LIMIT });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  // Waktu relatif dihitung setelah hidrasi agar tidak beda dengan render server.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const items = query.data?.data ?? [];
  const unread = query.data?.unreadCount ?? 0;

  async function open(notification: Notification) {
    if (!notification.isRead) {
      // Gagal menandai dibaca tidak boleh menghalangi pegawai membuka tugasnya.
      await markRead.mutateAsync(notification.id).catch(() => undefined);
    }
    const target = mobileNotificationHref(notification.link);
    if (!target) return;
    if (target.inApp) router.push(target.href);
    else window.location.assign(target.href);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-content-primary">Notifikasi</h1>
        {unread > 0 ? (
          <Button
            variant="outline"
            size="sm"
            disabled={markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            <CheckCheck className="size-4" aria-hidden="true" />
            Tandai semua dibaca
          </Button>
        ) : null}
      </div>

      {query.isLoading ? (
        <div role="status" className="flex items-center gap-2 py-4 text-sm text-content-secondary">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Memuat…
        </div>
      ) : query.isError ? (
        <div role="alert" className="flex items-center justify-between gap-2 py-2 text-sm text-content-secondary">
          <span>Gagal memuat. Periksa koneksi Anda.</span>
          <Button size="sm" variant="outline" onClick={() => query.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="py-2 text-sm text-content-secondary">Belum ada notifikasi.</p>
      ) : (
        <ul className="flex list-none flex-col gap-2 ps-0 *:mt-0">
          {items.map((notification) => (
            <li key={notification.id}>
              <button
                type="button"
                onClick={() => open(notification)}
                className="block w-full text-left"
                aria-label={`${notification.isRead ? "" : "Belum dibaca: "}${notification.title}`}
              >
                <Card
                  className={cn(
                    "flex gap-3 p-4",
                    !notification.isRead && "border-brand-primary/30 bg-brand-primary/5",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      notification.isRead ? "bg-transparent" : "bg-brand-accent",
                    )}
                  />
                  <span className="flex flex-col gap-1">
                    <span className="font-medium text-content-primary">{notification.title}</span>
                    <span className="text-sm text-content-secondary">{notification.message}</span>
                    {hydrated ? (
                      <span className="text-xs text-content-secondary">
                        {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true, locale: localeId })}
                      </span>
                    ) : null}
                  </span>
                </Card>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
