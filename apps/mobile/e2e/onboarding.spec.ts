import { test, expect } from '@playwright/test';
import { openTestVault } from './support/vault.js';

test('το onboarding αποτρέπει ψευδή ολοκλήρωση χωρίς login και ανοίγει την εφαρμογή με ρητή offline επιλογή', async ({ page }) => {
  await openTestVault(page);

  const next = page.getByTestId('onboarding-epomeno-koumpi');
  await next.click();
  await expect(page.getByText('Βήμα 2 από 4 • Επιλογή Ιδρύματος')).toBeVisible();
  await next.click();
  await expect(page.getByText('Βήμα 3 από 4 • Σύνδεση & Διαπιστευτήρια')).toBeVisible();

  // D04: Χωρίς σύνδεση LMS, το κουμπί «Επόμενο» ΔΕΝ προχωρά στο Βήμα 4
  await next.click();
  await expect(page.getByText('Βήμα 3 από 4 • Σύνδεση & Διαπιστευτήρια')).toBeVisible();
  await expect(page.getByText('Βήμα 4 από 4 • Ολοκλήρωση & Επισκόπηση')).toBeHidden();

  // Επιστροφή στο Βήμα 1 και ρητή επιλογή Offline λειτουργίας
  await page.getByLabel('Προηγούμενο βήμα').click();
  await page.getByLabel('Προηγούμενο βήμα').click();
  await expect(page.getByTestId('proedri-offline-epilogi')).toBeVisible();
  await page.getByTestId('proedri-offline-epilogi').click();

  await expect(page).toHaveURL(/\/simera$/);
  await expect(page.getByTestId('simera-ekran')).toBeVisible();
});
