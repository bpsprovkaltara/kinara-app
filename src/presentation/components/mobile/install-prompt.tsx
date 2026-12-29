"use client";

/**
 * Modul: Komponen: install-prompt.tsx
 * Tanggung jawab: Ajakan memasang Kinara di layar utama.
 * Android/Chrome: tombol "Pasang Kinara" dari event `beforeinstallprompt`.
 * iPhone/iPad: petunjuk Bagikan → Tambah ke Layar Utama (iOS tidak punya prompt).
 * Tidak tampil sama sekali bila aplikasi sudah berjalan terpasang.
 */

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import {
  IOS_INSTALL_HINT_DISMISSED_KEY,
  shouldShowIosInstallHint,
} from "@/shared/utils/pwa";
import { cn } from "@/shared/utils/cn";
import { FADE_IN_UP } from "@/presentation/components/shared/motion";

/** Event non-standar Chromium; belum ada di lib DOM TypeScript. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandalone(): boolean {
  const navigatorStandalone = (navigator as Navigator & { standalone?: boolean }).standalone;
  return window.matchMedia?.("(display-mode: standalone)").matches === true || navigatorStandalone === true;
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(IOS_INSTALL_HINT_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    setShowIosHint(
      shouldShowIosInstallHint({
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints ?? 0,
        standalone: false,
        dismissed: readDismissed(),
      }),
    );

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallEvent(null);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice.catch(() => undefined);
    // Event hanya bisa dipakai sekali.
    setInstallEvent(null);
  }

  function dismissIosHint() {
    try {
      window.localStorage.setItem(IOS_INSTALL_HINT_DISMISSED_KEY, "1");
    } catch {
      // Penyimpanan diblokir (mode privat): cukup sembunyikan untuk sesi ini.
    }
    setShowIosHint(false);
  }

  if (installEvent) {
    return (
      <Card className={cn("flex items-center justify-between gap-3 p-4", FADE_IN_UP)}>
        <p className="text-sm text-content-secondary">Pasang Kinara di layar utama agar lebih cepat dibuka.</p>
        <Button size="sm" onClick={install}>
          <Download className="size-4" aria-hidden="true" />
          Pasang Kinara
        </Button>
      </Card>
    );
  }

  if (showIosHint) {
    return (
      <Card className={cn("relative p-4 pr-10", FADE_IN_UP)} role="note" aria-label="Cara memasang Kinara di iPhone">
        <p className="text-sm text-content-secondary">
          Pasang Kinara di iPhone: ketuk{" "}
          <Share className="inline size-4 align-text-bottom" aria-label="Bagikan" /> lalu pilih{" "}
          <strong>Tambah ke Layar Utama</strong>.
        </p>
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-1 top-1"
          onClick={dismissIosHint}
          aria-label="Tutup petunjuk pemasangan"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </Card>
    );
  }

  return null;
}
