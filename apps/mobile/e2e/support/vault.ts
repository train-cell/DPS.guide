import { expect, type Locator, type Page } from '@playwright/test';

const TEST_MASTER_PASSWORD = 'dps-guide-e2e-master-password';

/** Creates a real, ephemeral encrypted vault through the same first-run UI as the user. */
export async function openTestVault(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByLabel('Κύριος κωδικός · τουλάχιστον 12 χαρακτήρες').fill(TEST_MASTER_PASSWORD);
  await page.getByLabel('Επιβεβαίωση κύριου κωδικού').fill(TEST_MASTER_PASSWORD);
  await page.getByRole('button', { name: 'Δημιουργία κρυπτογραφημένου vault' }).click();
  await page.getByRole('button', { name: 'Το αποθήκευσα — άνοιγμα εφαρμογής' }).click();
  await expect(page.getByTestId('proedri-ekran')).toBeVisible();
}

/** Changes routes without reloading the page, which correctly exercises in-app navigation. */
export async function navigateWithinApp(page: Page, route: string): Promise<void> {
  await page.evaluate((destination) => {
    window.history.pushState(null, '', destination);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, route);
}

/** Η οθόνη δεν δείχνει κατάσταση σφάλματος και έχει πραγματικό, ορατό μέγεθος (όχι κενό root). */
export async function elegxe_ygii_othoni(page: Page, othoni: Locator): Promise<void> {
  await expect(page.locator('[data-testid="katastasi-sfalma"]:visible')).toHaveCount(0);
  const parathyro = page.viewportSize();
  if (parathyro === null) throw new Error('Δεν έχει οριστεί viewport.');
  // Σε πλάτος >768px η εφαρμογή ζει σε κεντραρισμένο πλαίσιο κινητού 480px· στο κινητό γεμίζει το παράθυρο.
  const plaisio = Math.min(parathyro.width, parathyro.width > 768 ? 480 : Infinity);
  const app = await page.locator('ion-app').boundingBox();
  if (app === null) throw new Error('Το πλαίσιο της εφαρμογής δεν αποδόθηκε.');
  expect(app.width).toBeCloseTo(plaisio, 0);
  expect(app.x + app.width / 2).toBeCloseTo(parathyro.width / 2, 0);
  const kouti = await othoni.boundingBox();
  expect(kouti?.width ?? 0).toBeGreaterThan(plaisio * 0.8);
  expect(kouti?.height ?? 0).toBeGreaterThan(100);
  expect((await othoni.innerText()).trim().length).toBeGreaterThan(20);
}
