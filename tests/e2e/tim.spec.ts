/**
 * Issue #72 — modul tim memakai pola registry: daftar tim, dialog kelola
 * anggota (aktif + riwayat), dan dialog status lapangan lolos axe pada lebar
 * desktop dan 390px, tanpa meluapkan halaman secara horizontal.
 */
import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousA11yViolations } from './accessibility';
import { storageStatePath } from './roles';

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: '390px', width: 390, height: 844 },
];

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'halaman tidak boleh meluap horizontal').toBeLessThanOrEqual(0);
}

test.describe('modul tim (issue #72)', () => {
  test.use({ storageState: storageStatePath('kepala') });

  for (const viewport of VIEWPORTS) {
    test(`daftar tim, kelola anggota, riwayat, dan dialog status — ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto('/tim');
      // Kompilasi dev pertama untuk /tim bisa lebih dari 5 detik di mesin yang sibuk.
      await expect(page.locator('button[title="Kelola Anggota"]').first()).toBeVisible({ timeout: 30_000 });
      await expectNoSeriousA11yViolations(page);
      await expectNoHorizontalOverflow(page);

      await page.locator('button[title="Kelola Anggota"]').first().click();
      const membersDialog = page.getByRole('dialog').filter({ hasText: 'Kelola Anggota Tim' });
      await expect(membersDialog).toBeVisible();
      const firstRow = membersDialog.locator('table tbody tr').first();
      await expect(firstRow).toBeVisible({ timeout: 25_000 });
      await expectNoSeriousA11yViolations(page);

      await membersDialog.getByRole('tab', { name: /Riwayat/ }).click();
      await expect(membersDialog.getByRole('heading', { name: 'Riwayat Anggota' })).toBeVisible();
      await expect(membersDialog.getByText('Memuat riwayat anggota...')).toHaveCount(0);
      await expectNoSeriousA11yViolations(page);
      await membersDialog.getByRole('tab', { name: /Aktif/ }).click();

      await firstRow.getByRole('button', { name: 'Menu anggota' }).click();
      await page.getByRole('menuitem', { name: /Ubah Status Lapangan|Tandai Sesuai/ }).click();
      const statusDialog = page.getByRole('dialog').filter({ hasText: 'Ubah Status Lapangan' });
      await expect(statusDialog).toBeVisible();
      // Menu masih memudar keluar saat dialog terbuka; axe menghitung kontras warna setengah pudar.
      await expect(page.locator('[role="menu"]')).toHaveCount(0);
      await expectNoSeriousA11yViolations(page);
    });
  }
});
