"use client";

/**
 * Modul: Hook: use-refresh-on-foreground.ts
 * Tanggung jawab: Memuat ulang data tugas dan notifikasi saat aplikasi mobile
 * kembali ke depan atau tersambung lagi. Default React Query aplikasi mematikan
 * refetch saat fokus, padahal PWA terpasang sering dibuka-tutup sepanjang hari.
 */

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

/** Kunci query yang disegarkan; sama dengan kunci di use-aktivitas dan use-notifications. */
export const FOREGROUND_REFRESH_KEYS = [["aktivitas"], ["notifications"]] as const;

export function useRefreshOnForeground() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const refresh = () => {
      for (const queryKey of FOREGROUND_REFRESH_KEYS) {
        queryClient.invalidateQueries({ queryKey: [...queryKey] });
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", refresh);
    };
  }, [queryClient]);
}
