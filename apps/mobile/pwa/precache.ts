import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/** Ό,τι χρειάζεται ο service worker για πλήρη offline λειτουργία από την πρώτη επίσκεψη. */
export interface Precache {
  /** Αλλάζει με κάθε build που αλλάζει περιεχόμενο· έτσι ο browser εντοπίζει τη νέα έκδοση. */
  readonly id: string;
  /** Όλα τα JS/CSS/γραμματοσειρές, μαζί με τα lazy chunks: απαραίτητα, κατεβαίνουν όλα ή κανένα. */
  readonly vasika: readonly string[];
  /** Ξεχωριστή ταυτότητα ώστε μια νέα έκδοση κώδικα να μην ξανακατεβάζει τα 13 MB του OCR/PDF. */
  readonly variaId: string;
  readonly varia: readonly string[];
}

const SIMADI = /\/\*__DPS_PRECACHE__\*\/[\s\S]*?\/\*__TELOS__\*\//;
const STATHERA = ['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

function arxeia_fakelou(riza: string, fakelos: string): string[] {
  return readdirSync(join(riza, fakelos), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.endsWith('.map'))
    .map((e) => join(e.parentPath, e.name).slice(riza.length + 1).replaceAll('\\', '/'))
    .sort();
}

function apotypoma(riza: string, arxeia: readonly string[]): string {
  const hash = createHash('sha256');
  for (const arxeio of arxeia) hash.update(arxeio).update('\0').update(readFileSync(join(riza, arxeio)));
  return hash.digest('hex').slice(0, 16);
}

export function ypologise_precache(dist: string): Precache {
  const vasika = [...arxeia_fakelou(dist, 'assets'), ...STATHERA];
  const varia = [...arxeia_fakelou(dist, 'ocr'), ...arxeia_fakelou(dist, 'pdf')];
  return {
    id: apotypoma(dist, ['index.html', ...vasika]),
    vasika: vasika.map((a) => `/${a}`),
    variaId: apotypoma(dist, varia),
    varia: varia.map((a) => `/${a}`),
  };
}

/** Γράφει την πραγματική λίστα στο `dist/sw.js`· αν λείπει το σημάδι, το build σταματά αντί να βγει χωρίς offline. */
export function grapse_precache(dist: string): Precache {
  const diadromi = join(dist, 'sw.js');
  const kodikas = readFileSync(diadromi, 'utf8');
  if (!SIMADI.test(kodikas)) throw new Error('Το sw.js δεν έχει το σημάδι __DPS_PRECACHE__.');
  const precache = ypologise_precache(dist);
  writeFileSync(diadromi, kodikas.replace(SIMADI, () => JSON.stringify(precache)));
  return precache;
}

export function precachePlugin(dist: string): Plugin {
  return { name: 'dps-precache', apply: 'build', closeBundle: () => { grapse_precache(dist); } };
}
