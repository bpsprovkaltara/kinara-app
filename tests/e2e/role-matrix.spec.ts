/**
 * Smoke matriks role (TESTING.md §7): tiap role membuka dashboard-nya, melihat
 * menu miliknya, dan ditolak (403) saat membuka satu halaman/API role lain.
 */
import { expect, test } from '@playwright/test';
import { ROLE_CASES, storageStatePath } from './roles';

for (const role of ROLE_CASES) {
  test.describe(`role ${role.key}`, () => {
    test.use({ storageState: storageStatePath(role.key) });

    test('membuka dashboard dan menu role', async ({ page }) => {
      await page.goto('/dashboard');
      await expect(page.getByText(role.dashboardText).first()).toBeVisible();
      const nav = page.getByRole('navigation').first();
      for (const label of role.nav.visible) {
        await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible();
      }
      for (const label of role.nav.hidden) {
        await expect(nav.getByRole('link', { name: label, exact: true })).toHaveCount(0);
      }
    });

    const denied = role.denied;
    if (!denied) return;
    test(`ditolak: ${denied.label}`, async ({ page }) => {
      if (denied.page) {
        const response = page.waitForResponse(
          (res) => new URL(res.url()).pathname === denied.path && res.request().method() === denied.method,
        );
        await page.goto(denied.page);
        expect((await response).status()).toBe(403);
        return;
      }
      // Body kosong: guard role harus menolak sebelum validasi, jadi tidak ada penulisan.
      const response = await page.request.fetch(denied.path, {
        method: denied.method,
        data: denied.method === 'GET' ? undefined : {},
      });
      expect(response.status()).toBe(403);
    });
  });
}
