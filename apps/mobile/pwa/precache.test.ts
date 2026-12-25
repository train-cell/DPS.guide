import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { grapse_precache, ypologise_precache } from './precache.js';

let dist = '';
const grapse = (onoma: string, keimeno: string): void => {
  mkdirSync(dirname(join(dist, onoma)), { recursive: true });
  writeFileSync(join(dist, onoma), keimeno);
};

describe('precache του service worker', () => {
  beforeEach(() => {
    dist = mkdtempSync(join(tmpdir(), 'dps-precache-'));
    for (const a of ['index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) grapse(a, a);
    grapse('assets/main-a1.js', 'main');
    grapse('assets/lazy-b2.js', 'lazy');
    grapse('assets/main-a1.js.map', 'map');
    grapse('ocr/lang/ell.traineddata', 'ocr');
    grapse('pdf/worker.mjs', 'pdf');
    // Το πραγματικό sw.js: αν αλλάξει το σημάδι του, το test πρέπει να αποτύχει.
    grapse('sw.js', readFileSync(join(import.meta.dirname, '../public/sw.js'), 'utf8'));
  });
  afterEach(() => rmSync(dist, { recursive: true, force: true }));

  it('περιέχει όλα τα lazy chunks και τα αρχεία OCR/PDF, χωρίς source maps', () => {
    const p = ypologise_precache(dist);
    expect(p.vasika).toEqual([
      '/assets/lazy-b2.js', '/assets/main-a1.js', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png',
    ]);
    expect(p.varia).toEqual(['/ocr/lang/ell.traineddata', '/pdf/worker.mjs']);
  });

  it('νέος κώδικας αλλάζει μόνο την ταυτότητα της εφαρμογής, όχι των 13 MB του OCR', () => {
    const prin = ypologise_precache(dist);
    grapse('assets/lazy-b2.js', 'lazy v2');
    const meta = ypologise_precache(dist);
    expect(meta.id).not.toBe(prin.id);
    expect(meta.variaId).toBe(prin.variaId);
    grapse('ocr/lang/ell.traineddata', 'ocr v2');
    expect(ypologise_precache(dist).variaId).not.toBe(prin.variaId);
  });

  it('γράφει την πραγματική λίστα στο sw.js και αρνείται sw.js χωρίς το σημάδι', () => {
    const p = grapse_precache(dist);
    const sw = readFileSync(join(dist, 'sw.js'), 'utf8');
    expect(sw).toContain(JSON.stringify(p));
    expect(sw).not.toContain('__DPS_PRECACHE__');
    expect(() => grapse_precache(dist)).toThrow('__DPS_PRECACHE__');
  });
});
