/**
 * SEMENTARA: pengukuran performa halaman depan (`/`) untuk PR efisiensi gerak.
 * Bukan uji regresi: angka runner CI berbeda dari perangkat nyata, jadi hanya
 * dibandingkan antar-commit pada runner yang sama. Hasil dicetak ke log sebagai
 * baris `PERF {...}`.
 */
import type { CDPSession, Page } from '@playwright/test';

interface Catatan {
  longtasks: { start: number; duration: number }[];
  cls: number;
  lcp: number;
  contexts: number;
}
declare global {
  interface Window {
    __perf: Catatan;
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Dipasang sebelum skrip halaman: tugas panjang, CLS, LCP, dan jumlah konteks WebGL yang dibuat. */
function pasang() {
  const perf: Catatan = { longtasks: [], cls: 0, lcp: 0, contexts: 0 };
  window.__perf = perf;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) perf.longtasks.push({ start: entry.startTime, duration: entry.duration });
  }).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
      if (!entry.hadRecentInput) perf.cls += entry.value;
    }
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((list) => {
    const entries = list.getEntries();
    perf.lcp = entries[entries.length - 1].startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
    if (type.startsWith('webgl')) perf.contexts += 1;
    return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
  } as unknown as typeof original;
}

/** Gulir dari atas ke bawah dengan kecepatan tetap; kembalikan selang antarbingkai (ms). */
function gulir(duration: number) {
  return new Promise<number[]>((resolve) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const gaps: number[] = [];
    let start = -1;
    let last = 0;
    const step = (now: number) => {
      if (start < 0) start = now;
      else gaps.push(now - last);
      last = now;
      const done = Math.min(1, (now - start) / duration);
      window.scrollTo({ top: max * done, behavior: 'instant' });
      if (done < 1) requestAnimationFrame(step);
      else resolve(gaps);
    };
    requestAnimationFrame(step);
  });
}

const metrik = async (cdp: CDPSession) =>
  Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value])) as Record<string, number>;

const selisih = (a: Record<string, number>, b: Record<string, number>) => ({
  tugasMs: Math.round((b.TaskDuration - a.TaskDuration) * 1000),
  skripMs: Math.round((b.ScriptDuration - a.ScriptDuration) * 1000),
  gayaMs: Math.round((b.RecalcStyleDuration - a.RecalcStyleDuration) * 1000),
  tataLetakMs: Math.round((b.LayoutDuration - a.LayoutDuration) * 1000),
  tataLetak: b.LayoutCount - a.LayoutCount,
  hitungGaya: b.RecalcStyleCount - a.RecalcStyleCount,
});

const bingkai = (gaps: number[]) => {
  const sorted = [...gaps].sort((a, b) => a - b);
  const at = (q: number) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] * 10) / 10;
  return {
    jumlah: gaps.length,
    rataMs: Math.round((gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length) * 10) / 10,
    p95Ms: at(0.95),
    maksMs: Math.round(sorted[sorted.length - 1]),
    tersendatPersen: Math.round((gaps.filter((gap) => gap > 34).length / gaps.length) * 1000) / 10,
  };
};

const blokir = (tasks: { start: number; duration: number }[], from: number, to: number) => {
  const inside = tasks.filter(({ start }) => start >= from && start < to);
  return { jumlah: inside.length, tbtMs: Math.round(inside.reduce((sum, { duration }) => sum + Math.max(0, duration - 50), 0)) };
};

/** Satu pengukuran: muat, diam 3 detik di hero, lalu gulir seluruh halaman dalam 9 detik. */
export async function ukur(page: Page, skenario: string, cpu: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const scripts: Promise<number>[] = [];
  page.on('response', (response) => {
    if (response.request().resourceType() === 'script') {
      scripts.push(
        response
          .request()
          .sizes()
          .then(({ responseBodySize }) => responseBodySize)
          .catch(() => 0),
      );
    }
  });
  await page.addInitScript(pasang);
  await page.goto('/', { waitUntil: 'load' });
  await wait(4_000);
  const loaded = await page.evaluate(() => performance.now());

  const idle0 = await metrik(cdp);
  await wait(3_000);
  const idle1 = await metrik(cdp);
  const idleEnd = await page.evaluate(() => performance.now());

  const scroll0 = await metrik(cdp);
  const gaps = await page.evaluate(gulir, 9_000);
  const scroll1 = await metrik(cdp);
  const scrollEnd = await page.evaluate(() => performance.now());
  await wait(1_500);

  const akhir = await page.evaluate(() => ({
    perf: window.__perf,
    willChange: [...document.querySelectorAll('*')].filter((node) => getComputedStyle(node).willChange !== 'auto').length,
    animasiBerjalan: document.getAnimations().filter((animation) => animation.playState === 'running').length,
  }));
  const bytes = (await Promise.all(scripts)).reduce((sum, size) => sum + size, 0);

  const hasil = {
    skenario,
    cpu,
    muat: {
      lcpMs: Math.round(akhir.perf.lcp),
      cls: Math.round(akhir.perf.cls * 1000) / 1000,
      jsKB: Math.round(bytes / 1024),
      konteksWebGL: akhir.perf.contexts,
      ...blokir(akhir.perf.longtasks, 0, loaded),
    },
    diam3Detik: { ...selisih(idle0, idle1), ...blokir(akhir.perf.longtasks, loaded, idleEnd) },
    gulir: { ...bingkai(gaps), ...selisih(scroll0, scroll1), ...blokir(akhir.perf.longtasks, idleEnd, scrollEnd) },
    setelahGulir: { willChange: akhir.willChange, animasiBerjalan: akhir.animasiBerjalan, heapMB: Math.round(scroll1.JSHeapUsedSize / 1048576) },
  };
  console.log(`PERF ${JSON.stringify(hasil)}`);
  return hasil;
}
