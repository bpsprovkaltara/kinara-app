/**
 * Smoke aksesibilitas (TESTING.md §5): axe dengan tag WCAG 2.0/2.1/2.2 A dan
 * AA; pelanggaran berdampak serious atau critical menggagalkan test. Aturan
 * yang dikenal gagal hanya boleh dimatikan per aturan, dengan tautan issue.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

// Hapus entri saat issue-nya selesai.
const DISABLED_RULES: string[] = [];

export async function expectNoSeriousA11yViolations(page: Page): Promise<void> {
  // Warna di tengah animasi masuk/transisi belum final dan terbaca sebagai kontras rendah.
  // Animasi tanpa akhir (spinner) dan yang mengikuti gulir (selalu berjalan) tidak ditunggu.
  await page.waitForFunction(() => document.getAnimations().every(
    (a) => !(a.timeline instanceof DocumentTimeline) || a.playState !== 'running' || a.effect?.getComputedTiming().endTime === Infinity,
  ));
  const result = await new AxeBuilder({ page }).withTags(WCAG_TAGS).disableRules(DISABLED_RULES).analyze();
  const serious = result.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(serious, `pelanggaran axe di ${page.url()}`).toEqual([]);
}
