import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

describe('τοπικός PDF worker του @dps/extract', () => {
  it('το Vite config τον βάζει στο public/pdf, ίδιο με του pdfjs-dist που χρησιμοποιεί το @dps/extract', async () => {
    // Το αρχείο είναι gitignored και παράγεται μόλις φορτωθεί το config: το test περνά και χωρίς προηγούμενο build.
    await import('../vite.config.js');

    const extract = createRequire(new URL('../../../packages/extract/package.json', import.meta.url));
    const pigi = readFileSync(extract.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs'));
    const asset = readFileSync(fileURLToPath(new URL('../public/pdf/pdf-extract.worker.mjs', import.meta.url)));
    expect(asset.byteLength).toBeGreaterThan(0);
    expect(asset.equals(pigi)).toBe(true);
  });
});
