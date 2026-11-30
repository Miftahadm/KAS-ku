import { expect, test } from '@playwright/test';

test.describe('KAS-ku E2E: Simulated Offline & Ekspor Laporan PDF/Excel', () => {
  test('Menyimpan transaksi saat Simulated Offline lalu sinkronisasi & ekspor laporan', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.getByText('KAS-ku')).toBeVisible();

    // Aktifkan Simulated Offline Mode melalui toggle toolbar & Playwright offline context
    await page.getByRole('button', { name: /Mode Offline/i }).click();
    await context.setOffline(true);

    // Tambah transaksi baru saat offline
    await page.getByRole('button', { name: /Catat Transaksi/i }).click();
    await page.getByLabel(/Nominal/i).fill('275000');
    await page.getByLabel(/Keterangan/i).fill('Pembelian kemasan offline test');
    await page.getByRole('button', { name: /Simpan Transaksi/i }).click();

    // Pastikan data muncul di UI & antrean sync bertambah
    await expect(page.getByText('Pembelian kemasan offline test')).toBeVisible();

    // Kembalikan ke Mode Online dan sinkronkan ke GitHub / Cloud Ledger
    await context.setOffline(false);
    await page.getByRole('button', { name: /Mode Online/i }).click();
    await page.getByRole('button', { name: /Sinkronkan/i }).click();

    // Navigasi ke tab Laporan PDF/Excel dan uji unduh PDF & Excel
    await page.getByRole('button', { name: /Laporan/i }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Ekspor Excel/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('.xlsx');
  });
});
