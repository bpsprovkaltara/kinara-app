/**
 * Modul: Deteksi kapabilitas peramban jembatan KIPAPP.
 * Tanggung jawab: Membedakan peramban Chromium desktop (Chrome/Edge) dari perangkat mobile
 * atau peramban non-Chromium (Firefox/Safari) agar UI tidak menawarkan pemasangan ekstensi
 * pada perangkat yang tidak didukung.
 */

export type UnsupportedBrowserReason = 'MOBILE_DEVICE' | 'NON_CHROMIUM_BROWSER';

export type BrowserSupportResult =
  | { supported: true }
  | { supported: false; reason: UnsupportedBrowserReason };

export interface BrowserEnvironment {
  userAgent?: string;
  maxTouchPoints?: number;
}

const MOBILE_UA_PATTERN = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i;
const CHROMIUM_UA_PATTERN = /(Chrome|Chromium|Edg|OPR|Brave|Vivaldi)\/\d+/i;
const NON_CHROMIUM_MOBILE_OR_DESKTOP_PATTERN = /(Firefox|FxiOS|CriOS|EdgiOS)\/\d+/i;

/** Deteksi apakah peramban mendukung ekstensi Chromium desktop. */
export function detectBrowserSupport(env?: BrowserEnvironment): BrowserSupportResult {
  const userAgent =
    env?.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const maxTouchPoints =
    env?.maxTouchPoints ?? (typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0);

  if (MOBILE_UA_PATTERN.test(userAgent)) {
    return { supported: false, reason: 'MOBILE_DEVICE' };
  }

  // iPadOS Safari sering menyamar sebagai Macintosh desktop namun memiliki multi-touch.
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) {
    return { supported: false, reason: 'MOBILE_DEVICE' };
  }

  if (NON_CHROMIUM_MOBILE_OR_DESKTOP_PATTERN.test(userAgent)) {
    return { supported: false, reason: 'NON_CHROMIUM_BROWSER' };
  }

  if (CHROMIUM_UA_PATTERN.test(userAgent)) {
    return { supported: true };
  }

  return { supported: false, reason: 'NON_CHROMIUM_BROWSER' };
}
