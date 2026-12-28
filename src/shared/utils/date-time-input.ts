/**
 * Modul: Util: date-time-input.ts
 * Tanggung jawab: Konversi nilai string form (`yyyy-MM-dd` dan `yyyy-MM-ddTHH:mm`)
 * dari/ke `Date` untuk pemilih tanggal design system.
 *
 * Semua konversi memakai jam lokal perangkat. `new Date("2026-12-28")` dibaca
 * sebagai UTC dan `toISOString()` menulis UTC; keduanya bisa menggeser hari.
 */

import { addMinutes, format, isValid, setHours, setMinutes, startOfMinute } from "date-fns";

/** Jarak pilihan menit pada DateTimePicker. */
export const MINUTE_STEP = 5;

/** Jam awal saat pengguna baru memilih tanggal. */
const DEFAULT_HOUR = 8;

/** `yyyy-MM-dd` (atau ISO date-time, bagian tanggalnya) → tengah malam lokal; kosong/tidak valid → null. */
export function parseDateValue(value: string | null | undefined): Date | null {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value ?? "");
  if (!match) return null;
  const date = new Date(`${match[1]}T00:00:00`);
  return isValid(date) ? date : null;
}

/** Tanggal lokal → `yyyy-MM-dd`; kosong → "". */
export function formatDateValue(date: Date | null | undefined): string {
  return date ? format(date, "yyyy-MM-dd") : "";
}

/** `yyyy-MM-ddTHH:mm` (format `datetime-local`) → waktu lokal; kosong/tidak valid → null. */
export function parseDateTimeValue(value: string | null | undefined): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value ?? "")) return null;
  const date = new Date(value as string);
  return isValid(date) ? date : null;
}

/** Waktu lokal → `yyyy-MM-ddTHH:mm`. */
export function formatDateTimeValue(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

/** Pilihan waktu paling awal yang tidak lebih awal dari `min`, dibulatkan ke atas ke MINUTE_STEP. */
export function firstSelectableTime(min: Date): Date {
  const minute = startOfMinute(min);
  const base = minute < min ? addMinutes(minute, 1) : minute;
  const sisa = base.getMinutes() % MINUTE_STEP;
  return sisa === 0 ? base : addMinutes(base, MINUTE_STEP - sisa);
}

/**
 * Gabungkan tanggal terpilih dengan jam yang sudah ada (atau 08.00), lalu naikkan
 * ke `earliest` bila hasilnya sudah lewat.
 */
export function withDay(current: Date | null, day: Date, earliest?: Date): Date {
  const next = setMinutes(
    setHours(day, current?.getHours() ?? DEFAULT_HOUR),
    current?.getMinutes() ?? 0,
  );
  return earliest && next < earliest ? earliest : next;
}

/** Ganti jam/menit pada tanggal yang sama, dinaikkan ke `earliest` bila sudah lewat. */
export function withTime(
  current: Date,
  time: { hour?: number; minute?: number },
  earliest?: Date,
): Date {
  const next = setMinutes(
    setHours(current, time.hour ?? current.getHours()),
    time.minute ?? current.getMinutes(),
  );
  return earliest && next < earliest ? earliest : next;
}
