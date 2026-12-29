/**
 * Modul: Utilitas PWA mobile
 * Tanggung jawab: Logika murni untuk aplikasi mobile `/m` — tanggal lokal,
 * label tenggat, dan deteksi cara pemasangan (Android vs iPhone).
 * Tanpa akses `window` langsung supaya bisa diuji di lane unit.
 */

/** Path dasar aplikasi mobile; sama dengan `scope` manifest dan service worker. */
export const MOBILE_BASE_PATH = "/m";

/** Warna BPS untuk manifest dan `theme-color`: navy-800 (tema) dan warm-50 (latar splash). */
export const PWA_THEME_COLOR = "#182f4e";
export const PWA_BACKGROUND_COLOR = "#faf8f5";

/** Kunci localStorage untuk petunjuk pasang iPhone yang sudah ditutup. */
export const IOS_INSTALL_HINT_DISMISSED_KEY = "kinara:pwa:ios-hint-dismissed";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Tanggal lokal perangkat dalam format `YYYY-MM-DD` (bukan UTC). */
export function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Selisih hari kalender antara tenggat dan hari ini (positif = masih ada waktu).
 * Tenggat disimpan server sebagai tanggal tengah malam UTC (dari input `YYYY-MM-DD`),
 * jadi tanggalnya dibaca dari komponen UTC; hari ini dibaca dari kalender lokal.
 */
export function daysUntil(dueDate: string, today: Date): number | null {
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return null;
  const dueDay = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((dueDay - todayDay) / MS_PER_DAY);
}

export type DueTone = "neutral" | "warning" | "danger";

/** Label tenggat singkat untuk kartu aktivitas; `null` bila tanpa tenggat. */
export function dueLabel(
  dueDate: string | null | undefined,
  today: Date,
): { text: string; tone: DueTone } | null {
  if (!dueDate) return null;
  const days = daysUntil(dueDate, today);
  if (days === null) return null;
  if (days < 0) return { text: `Lewat tenggat ${Math.abs(days)} hari`, tone: "danger" };
  if (days === 0) return { text: "Tenggat hari ini", tone: "warning" };
  if (days === 1) return { text: "Tenggat besok", tone: "warning" };
  return { text: `Tenggat ${days} hari lagi`, tone: "neutral" };
}

/** iPhone/iPad di Safari tidak punya prompt pasang; perlu petunjuk manual. */
export function isIosDevice(userAgent: string, maxTouchPoints = 0): boolean {
  if (/iPad|iPhone|iPod/.test(userAgent)) return true;
  // iPadOS 13+ melapor sebagai Mac; bedakan lewat layar sentuh.
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

/** Petunjuk pasang iPhone hanya tampil di Safari iOS yang belum terpasang dan belum ditutup. */
export function shouldShowIosInstallHint({
  userAgent,
  maxTouchPoints,
  standalone,
  dismissed,
}: {
  userAgent: string;
  maxTouchPoints: number;
  standalone: boolean;
  dismissed: boolean;
}): boolean {
  return !standalone && !dismissed && isIosDevice(userAgent, maxTouchPoints);
}

/**
 * Tujuan ketukan notifikasi di aplikasi mobile. Tautan `/task` (dibuat untuk
 * delegasi) dibuka di Tugas saya; tautan `/m/...` tetap; tautan halaman web lain
 * dibuka sebagai versi web (keluar dari scope PWA). Tanpa tautan: `null`.
 */
export function mobileNotificationHref(link: string | null | undefined): {
  href: string;
  inApp: boolean;
} | null {
  if (!link || !link.startsWith("/") || link.startsWith("//")) return null;
  if (link === "/task" || link.startsWith("/task?")) return { href: `${MOBILE_BASE_PATH}/tugas`, inApp: true };
  if (link === MOBILE_BASE_PATH || link.startsWith(`${MOBILE_BASE_PATH}/`)) return { href: link, inApp: true };
  return { href: link, inApp: false };
}
