/**
 * Issue 54 — Status lapangan pada keanggotaan: dialog ubah status
 * (SESUAI/TIDAK_AKTIF) + catatan opsional di "Kelola Anggota Tim".
 *
 * Ditulis sebagai spec terpisah (bukan ditambahkan ke role-matrix.spec.ts):
 * role-matrix.spec.ts memvalidasi satu DeniedCase per role lewat matriks
 * generik (lihat tests/e2e/roles.ts), bukan alur dialog multi-langkah. Spec
 * ini otomatis ikut `bun run test:e2e` (playwright.config.ts: semua
 * `tests/e2e/*.spec.ts` kecuali `visual-baseline.spec.ts` masuk project
 * `chromium`) — TIDAK perlu didaftarkan manual.
 *
 * Selector:
 * - Tombol baris tim: `button[title="Kelola Anggota"]` (visual-baseline.spec.ts).
 * - Dialog anggota: `getByRole('dialog')` — jangan pakai `table tbody tr` di
 *   `page`, itu mengenai tabel daftar tim di belakang overlay (CI timeout).
 * - Menu per-anggota: `button[aria-label="Menu anggota"]`.
 * - Catatan opsional (issue 54): TIDAK_AKTIF tanpa isi catatan, lalu revert
 *   ke SESUAI (dialog boleh mengosongkan catatan).
 */
import { expect, test } from '@playwright/test';
import { storageStatePath } from './roles';

test.describe('dialog status lapangan keanggotaan (issue 54)', () => {
  test.use({ storageState: storageStatePath('ppk') });

  test('PPK mengubah status anggota ke Tidak Aktif tanpa catatan lalu kembali ke Sesuai', async ({ page }) => {
    await page.goto('/tim');
    await page.locator('button[title="Kelola Anggota"]').first().click();

    const membersDialog = page.getByRole('dialog').filter({ hasText: 'Kelola Anggota Tim' });
    await expect(membersDialog).toBeVisible();

    const firstRow = membersDialog.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible();
    await firstRow.getByRole('button', { name: 'Menu anggota' }).click();

    await page.getByRole('menuitem', { name: 'Ubah Status Lapangan' }).click();
    const statusDialog = page.getByRole('dialog').filter({ hasText: 'Ubah Status Lapangan' });
    await expect(statusDialog).toBeVisible();

    await statusDialog.locator('#status-lapangan').click();
    await page.getByRole('option', { name: 'Tidak Aktif' }).click();
    await statusDialog.getByRole('button', { name: 'Simpan Status' }).click();

    await expect(statusDialog).toHaveCount(0);
    await expect(firstRow.getByText('Tidak Aktif')).toBeVisible();

    await firstRow.getByRole('button', { name: 'Menu anggota' }).click();
    await page.getByRole('menuitem', { name: 'Tandai Sesuai' }).click();
    const revertDialog = page.getByRole('dialog').filter({ hasText: 'Ubah Status Lapangan' });
    await expect(revertDialog).toBeVisible();
    await revertDialog.getByRole('button', { name: 'Simpan Status' }).click();
    await expect(firstRow.getByText('Sesuai', { exact: true })).toBeVisible();
  });
});
