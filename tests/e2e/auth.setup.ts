/** Login sekali per role lewat form, simpan storageState ke `.auth/<role>.json`. */
import { expect, test as setup } from '@playwright/test';
import { ROLE_CASES, storageStatePath, submitLogin, TEST_PASSWORD } from './roles';

for (const role of ROLE_CASES) {
  setup(`login ${role.key}`, async ({ page }) => {
    await submitLogin(page, role.email, TEST_PASSWORD);
    await page.waitForURL((url) => url.pathname === role.landingPath);
    // Teks khas tiap role ada di Ringkasan; buka langsung karena pegawai mendarat di /task.
    await page.goto('/dashboard');
    await expect(page.getByText(role.dashboardText).first()).toBeVisible();
    await page.context().storageState({ path: storageStatePath(role.key) });
  });
}
