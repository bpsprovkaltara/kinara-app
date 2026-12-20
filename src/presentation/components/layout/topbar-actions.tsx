"use client";

/**
 * Modul: Aksi topbar.
 * Tanggung jawab: tombol cari global dan popover notifikasi di slot kanan AppShell.
 */

import { useState } from "react";
import { Search, Bell, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/presentation/components/registry-ui/popover";
import {
  useNotificationsList,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  Notification,
} from "@/presentation/hooks/use-notifications";
import { cn } from "@/shared/utils/cn";

function formatTime(dateStr: string) {
  const date = new Date(dateStr);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes}m lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}j lalu`;
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

/** Komponen: TopbarActions. */
export function TopbarActions({ readOnly = false }: { readOnly?: boolean }) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const router = useRouter();

  const { data: notificationData, isLoading } = useNotificationsList({ limit: 10 });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = (notificationData?.data ?? []) as Notification[];
  const unreadCount =
    notificationData?.unreadCount ??
    notifications.filter((n: Notification) => !n.isRead).length;

  const handleSearchClick = () => {
    window.dispatchEvent(new CustomEvent("open-global-search"));
  };

  const handleNotificationClick = async (notif: Notification) => {
    if (!readOnly && !notif.isRead) {
      await markRead.mutateAsync(notif.id);
    }
    setPopoverOpen(false);
    if (notif.link) {
      router.push(notif.link);
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={handleSearchClick}
        className="sm:hidden"
        aria-label="Cari"
      >
        <Search className="h-5 w-5" />
      </Button>

      <button
        type="button"
        onClick={handleSearchClick}
        className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-lg bg-muted hover:bg-accent text-content-secondary text-sm transition-colors"
      >
        <Search className="h-4 w-4" />
        <span>Cari...</span>
        <kbd className="text-[11px] bg-background px-1.5 py-0.5 rounded border border-border text-content-secondary font-sans">
          /
        </kbd>
      </button>

      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"}
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span
                aria-hidden
                className="absolute top-1 right-1 min-w-[16px] h-4 flex items-center justify-center px-1 rounded-full bg-brand-accent text-brand-accent-fg text-[9px] font-bold border border-background"
              >
                {unreadCount}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0 shadow-lg" align="end">
          <div className="flex items-center justify-between p-4 border-b border-border bg-muted rounded-t-md">
            <span className="font-semibold text-sm text-foreground">Notifikasi</span>
            {!readOnly && unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllRead.mutate()}
                className="text-xs text-content-secondary hover:text-foreground font-medium hover:underline transition-colors"
              >
                Tandai semua dibaca
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-border">
            {isLoading ? (
              <div className="flex items-center justify-center py-8 text-content-secondary text-sm gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Memuat...</span>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-8 text-center text-content-secondary text-sm">
                Tidak ada notifikasi.
              </div>
            ) : (
              notifications.map((notif: Notification) => (
                <button
                  type="button"
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={cn(
                    "w-full text-left p-4 hover:bg-muted focus-visible:bg-muted transition-colors flex gap-2.5 items-start",
                    !notif.isRead && "bg-warning-bg/50"
                  )}
                >
                  <span className="block flex-1 min-w-0">
                    <span className="flex items-start justify-between gap-1">
                      <span className={cn("block text-xs font-semibold text-foreground", !notif.isRead && "font-bold")}>
                        {notif.title}
                      </span>
                      <span className="text-[9px] text-content-secondary shrink-0 mt-0.5">
                        {formatTime(notif.createdAt)}
                      </span>
                    </span>
                    <span className="block text-xs text-content-secondary mt-1 line-clamp-2">
                      {notif.message}
                    </span>
                  </span>
                  {!notif.isRead && (
                    <span className="w-2 h-2 rounded-full bg-brand-accent shrink-0 mt-1.5" />
                  )}
                </button>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
