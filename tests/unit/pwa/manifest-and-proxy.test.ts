import { describe, expect, it } from 'bun:test';
import { existsSync } from 'node:fs';
import path from 'node:path';
import manifest from '@/app/manifest';
import { config as proxyConfig } from '@/proxy';
import { isTabActive } from '@/presentation/components/mobile/mobile-shell';

const ROOT = path.resolve(import.meta.dir, '../../..');

/** Pola matcher Next.js `/((?!a|b).*)` diuji sebagai regex biasa. */
function proxyRuns(pathname: string): boolean {
  const pattern = proxyConfig.matcher[0];
  return new RegExp(`^${pattern}$`).test(pathname);
}

describe('manifest PWA', () => {
  const m = manifest();

  it('membatasi aplikasi terpasang ke /m dengan start_url di dalam scope', () => {
    expect(m.scope).toBe('/m');
    expect(m.start_url).toBe('/m');
    expect(String(m.start_url).startsWith(String(m.scope))).toBe(true);
    expect(m.display).toBe('standalone');
  });

  it('menyediakan ikon 192 dan 512 serta ikon maskable yang berkasnya ada', () => {
    const icons = m.icons ?? [];
    expect(icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
    for (const icon of icons) {
      expect(existsSync(path.join(ROOT, 'public', icon.src))).toBe(true);
    }
    expect(existsSync(path.join(ROOT, 'public/icons/apple-touch-icon.png'))).toBe(true);
  });

  it('pintasan menunjuk ke halaman di dalam scope', () => {
    for (const shortcut of m.shortcuts ?? []) {
      expect(shortcut.url.startsWith('/m')).toBe(true);
    }
  });
});

describe('matcher proxy untuk berkas PWA', () => {
  it('melewatkan manifest, service worker, halaman offline, dan ikon tanpa gerbang sesi', () => {
    for (const p of ['/manifest.webmanifest', '/sw.js', '/offline.html', '/icons/kinara-192.png', '/favicon.ico']) {
      expect(proxyRuns(p)).toBe(false);
    }
  });

  it('menjalankan proxy untuk halaman aplikasi, bukan API', () => {
    for (const p of ['/m', '/m/tugas', '/dashboard', '/login']) {
      expect(proxyRuns(p)).toBe(true);
    }
    expect(proxyRuns('/api/v1/aktivitas')).toBe(false);
  });
});

describe('tab navigasi mobile', () => {
  it('menandai Hari ini hanya untuk /m persis dan Tugas saya untuk sub-path-nya', () => {
    expect(isTabActive('/m', '/m')).toBe(true);
    expect(isTabActive('/m/tugas', '/m')).toBe(false);
    expect(isTabActive('/m/tugas', '/m/tugas')).toBe(true);
    expect(isTabActive('/m/tugas/abc', '/m/tugas')).toBe(true);
    expect(isTabActive(null, '/m')).toBe(false);
  });
});
