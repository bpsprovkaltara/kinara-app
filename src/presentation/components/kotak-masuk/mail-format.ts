/**
 * Modul: Format tampilan Kotak Masuk.
 * Tanggung jawab: Waktu surel (WITA), nama pengirim, dan ukuran berkas dalam bahasa Indonesia.
 */

import { DEFAULT_UNIT_KERJA_TIMEZONE } from "@/shared/utils/timezone";
import type { MailAddressView } from "@/presentation/hooks/use-kotak-masuk";

const TZ = DEFAULT_UNIT_KERJA_TIMEZONE;

function dayKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Waktu ringkas untuk daftar: jam bila hari ini, "Kemarin", tanggal bulan, atau dengan tahun. */
export function formatMailTime(iso: string | null, now: Date = new Date()): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  if (dayKey(date) === dayKey(now)) {
    return new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(date);
  }
  if (dayKey(date) === dayKey(new Date(now.getTime() - 86_400_000))) return "Kemarin";
  const sameYear = dayKey(date).slice(0, 4) === dayKey(now).slice(0, 4);
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}

/** Waktu lengkap untuk pembaca surel, mis. "Jum, 25 Des 2026 09.14 WITA". */
export function formatMailDateLong(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const text = new Intl.DateTimeFormat("id-ID", {
    timeZone: TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  return `${text} WITA`;
}

/** Nama tampilan pengirim/penerima; alamat bila nama kosong. */
export function displayAddress(address: MailAddressView | null): string {
  if (!address) return "(tanpa pengirim)";
  return address.name || address.address || "(tanpa pengirim)";
}

/** Inisial untuk avatar pengirim. */
export function addressInitials(address: MailAddressView | null): string {
  const words = displayAddress(address).replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  return (words.slice(0, 2).map((w) => w[0]).join("") || "?").toUpperCase();
}

/** Ukuran berkas ringkas (B, KB, MB). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
