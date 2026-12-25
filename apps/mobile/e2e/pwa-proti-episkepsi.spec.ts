import { expect, test } from '@playwright/test';
import { openTestVault } from './support/vault.js';

test('πρώτη επίσκεψη και αμέσως offline: ανοίγουν οθόνες που δεν φορτώθηκαν ποτέ και το OCR είναι ήδη στη συσκευή', async ({ page, context }) => {
  await openTestVault(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });

  const precache = await page.evaluate(async () => {
    const kodikas = await (await fetch('/sw.js', { cache: 'no-store' })).text();
    const lista = JSON.parse(/const PRECACHE = (\{.*?\});/.exec(kodikas)?.[1] ?? 'null') as { vasika: string[]; varia: string[] } | null;
    const leipoun: string[] = [];
    for (const url of [...(lista?.vasika ?? []), ...(lista?.varia ?? [])]) {
      if (!(await caches.match(url, { ignoreVary: true }))) leipoun.push(url);
    }
    return { vasika: lista?.vasika.length ?? 0, varia: lista?.varia ?? [], leipoun };
  });
  expect(precache.vasika).toBeGreaterThan(40);
  expect(precache.varia).toEqual(expect.arrayContaining([
    '/ocr/worker.min.js',
    '/ocr/core/tesseract-core-lstm.wasm.js',
    '/ocr/lang/ell.traineddata.gz',
    '/ocr/lang/eng.traineddata.gz',
    '/pdf/pdf-extract.worker.mjs',
  ]));
  expect(precache.leipoun).toEqual([]);

  await context.setOffline(true);
  await page.goto('/eidopoiiseis');
  await page.getByLabel('Κύριος κωδικός ή recovery key').fill('dps-guide-e2e-master-password');
  await page.getByRole('button', { name: 'Ξεκλείδωμα' }).click();
  await expect(page.getByTestId('eidopoiseis-ekran')).toBeVisible();
  const ocr = await page.evaluate(async () => (await fetch('/ocr/lang/ell.traineddata.gz')).status);
  expect(ocr).toBe(200);
});
