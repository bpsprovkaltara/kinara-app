/**
 * Issue 54 — Status lapangan pada keanggotaan: dialog ubah status
 * (SESUAI/TIDAK_AKTIF) + catatan opsional di "Kelola Anggota Tim".
 *
 * Menu "Tandai Sesuai" membuka dialog yang sama (default = status baris
 * sekarang). Revert harus memilih opsi "Sesuai" sebelum Simpan — jangan
 * mengira label menu menyimpan SESUAI sendirian.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { storageStatePath } from './roles';

async function openStatusDialog(page: Page, row: Locator) {
  await row.getByRole('button', { name: 'Menu anggota' }).click();
  await page.getByRole('menuitem', { name: /Ubah Status Lapangan|Tandai Sesuai/ }).click();
}

async function saveStatus(page: Page, dialog: Locator, option: 'Tidak Aktif' | 'Sesuai') {
  await dialog.locator('#status-lapangan').click();
  await page.getByRole('option', { name: option }).click();
  await dialog.getByRole('button', { name: 'Simpan Status' }).click();
  await expect(dialog).toHaveCount(0);
}

test.describe('dialog status lapangan keanggotaan (issue 54)', () => {
  test.use({ storageState: storageStatePath('kepala') });

  test('KEPALA mengubah status anggota ke Tidak Aktif tanpa catatan lalu kembali ke Sesuai', async ({ page }) => {
    await page.goto('/tim');
    await page.locator('button[title="Kelola Anggota"]').first().click();

    const membersDialog = page.getByRole('dialog').filter({ hasText: 'Kelola Anggota Tim' });
    await expect(membersDialog).toBeVisible();

    const firstRow = membersDialog.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible();

    await openStatusDialog(page, firstRow);
    const statusDialog = page.getByRole('dialog').filter({ hasText: 'Ubah Status Lapangan' });
    await expect(statusDialog).toBeVisible();
    await saveStatus(page, statusDialog, 'Tidak Aktif');
    await expect(firstRow.getByText('Tidak Aktif')).toBeVisible();

    await openStatusDialog(page, firstRow);
    const revertDialog = page.getByRole('dialog').filter({ hasText: 'Ubah Status Lapangan' });
    await expect(revertDialog).toBeVisible();
    await saveStatus(page, revertDialog, 'Sesuai');
    await expect(firstRow.getByText('Sesuai', { exact: true })).toBeVisible();
  });
});
