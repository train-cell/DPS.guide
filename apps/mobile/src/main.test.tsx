// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { waitFor } from '@testing-library/react';

/** Πλαστικό `Capacitor`: ο browser δεν είναι native πλατφόρμα. */
const capacitor = vi.hoisted(() => ({ isNativePlatform: () => false }));
vi.mock('@capacitor/core', () => ({ Capacitor: capacitor }));

/** Το `main.tsx` δεν επιστρέφει το React root· το κρατάμε ώστε κάθε test να αποσυνδέει την εφαρμογή που άνοιξε. */
const rizes = vi.hoisted((): { unmount(): void }[] => []);
vi.mock('react-dom/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-dom/client')>();
  return {
    ...actual,
    createRoot: (...orismata: Parameters<typeof actual.createRoot>) => {
      const riza = actual.createRoot(...orismata);
      rizes.push(riza);
      return riza;
    },
  };
});

/** Διορθώνει τον `navigator.serviceWorker` — το jsdom δεν το υποστηρίζει. Επιστρέφει τη `register` για έλεγχο. */
function stiliServiceWorker(): ReturnType<typeof vi.fn> {
  const register = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { register },
    configurable: true,
    writable: true,
  });
  return register;
}

/**
 * Το `pdfjs-dist` του `@dps/extract` (όχι της εφαρμογής): εκεί ρυθμίζει το `rythmise_pdf_worker` τον worker.
 * Η εφαρμογή έχει δική της εξάρτηση `pdfjs-dist` και ρυθμίζει τον worker της στο provoli-pdf.
 */
async function pdfjs_tou_extract(): Promise<{ readonly GlobalWorkerOptions: { workerSrc: string } }> {
  const extractPackage = resolve(dirname(fileURLToPath(import.meta.url)), '../../../packages/extract/package.json');
  const diadromi = createRequire(extractPackage).resolve('pdfjs-dist/legacy/build/pdf.mjs');
  return (await import(pathToFileURL(diadromi).href)) as { readonly GlobalWorkerOptions: { workerSrc: string } };
}

describe('main.tsx — είσοδος εφαρμογής', () => {
  afterEach(async () => {
    for (const riza of rizes.splice(0)) riza.unmount();
    // Ο scheduler του React τελειώνει την αποσύνδεση πριν κλείσει το jsdom.
    await new Promise((r) => setTimeout(r, 20));
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('renderάρει την πύλη του vault στο #root και δεν εγγράφει service worker στο dev', async () => {
    const register = stiliServiceWorker();
    document.body.innerHTML = '<div id="root"></div>';
    await import('./main.js');
    const root = document.getElementById('root');
    // Η πρώτη οθόνη είναι η πύλη του vault (VaultGate): ο τίτλος της εμφανίζεται μέσα στο #root.
    await waitFor(() => {
      expect(root?.querySelector('h1')?.textContent).toBe('DPS.guide · τοπικό vault');
    }, { timeout: 2000 });
    // Το service worker εγγράφεται μόνο σε production.
    expect(register).not.toHaveBeenCalled();
  });

  it('πετάει όταν λείπει το #root (production) και καταχωρίζει το service worker στο load', async () => {
    const register = stiliServiceWorker();
    vi.stubEnv('NODE_ENV', 'production');
    document.body.innerHTML = '';
    let error: Error | null = null;
    try {
      await import('./main.js');
    } catch (e) {
      error = e as Error;
    }
    // Το callback του `load` είναι ήδη καταχωρισμένο πριν πετάξει.
    window.dispatchEvent(new Event('load'));
    expect(error).toBeInstanceOf(Error);
    expect(error?.message).toBe('Root element #root not found in index.html');
    expect(register).toHaveBeenCalledWith('/sw.js');
  });

  it('ρυθμίζει τον PDF worker του @dps/extract από το τοπικό asset /pdf/pdf-extract.worker.mjs', async () => {
    stiliServiceWorker();
    document.body.innerHTML = '<div id="root"></div>';
    const pdfjs = await pdfjs_tou_extract();
    pdfjs.GlobalWorkerOptions.workerSrc = '';
    await import('./main.js');
    expect(pdfjs.GlobalWorkerOptions.workerSrc).toBe('/pdf/pdf-extract.worker.mjs');
    // Το asset πρέπει να υπάρχει στο public/ ώστε ο browser να το φορτώσει από τον ίδιο server.
    expect(existsSync(resolve(dirname(fileURLToPath(import.meta.url)), '../public/pdf/pdf-extract.worker.mjs'))).toBe(true);
  });
});
