"use client";


/**
 * Modul: Komponen: header.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState } from "react";
import { Search, Bell, Menu, Loader2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { useRouter } from "next/navigation";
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

interface HeaderProps {
  title: string;
  description?: string;
  onMenuClick?: () => void;
}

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

/** Komponen: Header. */
export function Header({ title, description, onMenuClick }: HeaderProps) {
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
    if (!notif.isRead) {
      await markRead.mutateAsync(notif.id);
    }
    setPopoverOpen(false);
    if (notif.link) {
      router.push(notif.link);
    }
  };

  return (
    <header className="sticky top-0 z-20 bg-warm-50/80 backdrop-blur-md border-b border-warm-200">
      <div className="flex items-center justify-between px-6 lg:px-8 h-16">
        <div className="flex items-center gap-4">
          {/* Mobile menu button */}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden -ml-2"
            onClick={onMenuClick}
            aria-label="Buka menu navigasi"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold text-navy-900">{title}</h1>
            {description && (
              <p className="text-sm text-navy-500 hidden sm:block">
                {description}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Search Button for Mobile (icon only) */}
          <Button
            variant="ghost"
            size="icon"
            onClick={handleSearchClick}
            className="sm:hidden text-navy-700 hover:bg-warm-100"
            aria-label="Cari"
          >
            <Search className="h-5 w-5" />
          </Button>

          {/* Search Button for Desktop (full text & shortcut indicator) */}
          <button
            onClick={handleSearchClick}
            className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-lg bg-warm-100 hover:bg-warm-200 text-navy-500 text-sm transition-colors"
          >
            <Search className="h-4 w-4" />
            <span>Cari...</span>
            <kbd className="text-[11px] bg-warm-50 px-1.5 py-0.5 rounded border border-warm-200 text-navy-400 font-sans">
              /
            </kbd>
          </button>
          
          {/* Notification */}
          <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative"
                aria-label="Notifikasi"
              >
                <Bell className="h-5 w-5 text-navy-700" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 flex items-center justify-center px-1 rounded-full bg-amber-500 text-white text-[9px] font-bold border border-warm-50">
                    {unreadCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0 shadow-lg border border-warm-200 bg-white" align="end">
              <div className="flex items-center justify-between p-4 border-b border-warm-100 bg-warm-50 rounded-t-md">
                <span className="font-semibold text-sm text-navy-900">Notifikasi</span>
                {unreadCount > 0 && (
                  <button
                    onClick={() => markAllRead.mutate()}
                    className="text-xs text-navy-600 hover:text-navy-800 font-medium hover:underline transition-colors"
                  >
                    Tandai semua dibaca
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-warm-100">
                {isLoading ? (
                  <div className="flex items-center justify-center py-8 text-navy-500 text-sm gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Memuat...</span>
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="py-8 text-center text-navy-400 text-sm">
                    Tidak ada notifikasi.
                  </div>
                ) : (
                  notifications.map((notif: Notification) => (
                    <div
                      key={notif.id}
                      onClick={() => handleNotificationClick(notif)}
                      className={cn(
                        "p-4 cursor-pointer hover:bg-warm-50 transition-colors flex gap-2.5 items-start",
                        !notif.isRead && "bg-amber-50/30"
                      )}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-1">
                          <p className={cn("text-xs font-semibold text-navy-950", !notif.isRead && "font-bold")}>
                            {notif.title}
                          </p>
                          <span className="text-[9px] text-navy-400 shrink-0 mt-0.5">
                            {formatTime(notif.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-navy-600 mt-1 line-clamp-2">
                          {notif.message}
                        </p>
                      </div>
                      {!notif.isRead && (
                        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                      )}
                    </div>
                  ))
                )}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </header>
  );
}
