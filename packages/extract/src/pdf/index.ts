import type { Apotelesma, Selida } from '@dps/core';
import { apotyxia, ok } from '@dps/core';
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { ftiaxe_selida, katharise_keimeno } from '../koines.js';

export { ftiaxe_selida, katharise_keimeno };

/** Ανώτατο πλήθος σελίδων που εξάγονται από ένα PDF (φρουρά μνήμης). */
export const MEGISTES_SELIDES_PDF = 5000;

/** Η μαγική επικεφαλίδα κάθε έγκυρου PDF: "%PDF". */
const MAGIKI_PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46]);

/** Μέγιστο μέγεθος σελίδας κατά την κατάτμηση απλών αρχείων .txt. */
const XARAKTIRES_ANA_SELIDA_TXT = 3000;

/** Μοτίβο σφαλμάτων υποδομής PDF worker (όχι κατεστραμμένου αρχείου). */
const REGEX_SFALMA_WORKER =
  /GlobalWorkerOptions|workerSrc|Setting up fake worker|pdf\.worker|Failed to fetch dynamically imported module|importScripts|Worker is not defined/i;

let rythmismenosWorkerSrc: string | null = null;
let fortwthikeTopikosWorker = false;

/**
 * Ρυθμίζει το τοπικό path του worker της `pdfjs-dist` (π.χ. `/pdf/pdf-extract.worker.mjs`
 * σε browser/PWA/WebView). Δεν επιτρέπει εξωτερικά URLs.
 */
export function rythmise_pdf_worker(workerSrc: string): void {
  const katharo = workerSrc.trim();
  if (!katharo) return;
  // Και οι μορφές χωρίς πρωτόκολλο (`//host`, `/\host`) οδηγούν τον browser σε άλλον server.
  if (/^(?:https?:|[\\/]{2})/i.test(katharo)) {
    throw new Error('Δεν επιτρέπεται εξωτερικός PDF worker URL. Χρησιμοποίησε τοπικό asset.');
  }
  rythmismenosWorkerSrc = katharo;
  GlobalWorkerOptions.workerSrc = katharo;
}

function einai_node_periballon(): boolean {
  return (
    typeof process !== 'undefined' &&
    typeof process.versions === 'object' &&
    process.versions !== null &&
    typeof process.versions.node === 'string' &&
    typeof window === 'undefined'
  );
}

/**
 * Εξασφαλίζει ότι το `pdfjs-dist` διαθέτει έγκυρο τοπικό worker τόσο σε Node όσο και
 * σε browser/WebView/production bundles (χωρίς δίκτυο ή CDN).
 */
async function eksasfalise_pdf_worker(anagkastikaInProcess = false): Promise<void> {
  if (einai_node_periballon() && !anagkastikaInProcess) {
    return;
  }
  if (!anagkastikaInProcess && typeof Worker === 'function') {
    if (!GlobalWorkerOptions.workerSrc) {
      GlobalWorkerOptions.workerSrc = rythmismenosWorkerSrc ?? '/pdf/pdf-extract.worker.mjs';
    }
    return;
  }
  // Περιβάλλον χωρίς Web Worker (π.χ. VM bundle, jsdom, restricted WebView) ή fallback:
  // φόρτωση του ιδίου-version worker module τοπικά στο globalThis.pdfjsWorker.
  if (!fortwthikeTopikosWorker) {
    const g = globalThis as Record<string, unknown>;
    if (!g.pdfjsWorker) {
      const workerMod = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
      g.pdfjsWorker = workerMod;
    }
    fortwthikeTopikosWorker = true;
  }
  if (!GlobalWorkerOptions.workerSrc) {
    GlobalWorkerOptions.workerSrc = rythmismenosWorkerSrc ?? 'local-in-process-pdf-worker';
  }
}

function einai_egkyri_epikefalida_pdf(dedomena: Uint8Array): boolean {
  if (dedomena.length < MAGIKI_PDF.length) {
    return false;
  }
  // Το πρότυπο PDF επιτρέπει το "%PDF-" μέσα στα πρώτα 1024 bytes.
  const orio = Math.min(dedomena.length - MAGIKI_PDF.length, 1024);
  for (let i = 0; i <= orio; i += 1) {
    if (
      dedomena[i] === MAGIKI_PDF[0] &&
      dedomena[i + 1] === MAGIKI_PDF[1] &&
      dedomena[i + 2] === MAGIKI_PDF[2] &&
      dedomena[i + 3] === MAGIKI_PDF[3]
    ) {
      return true;
    }
  }
  return false;
}

function einai_sfalma_ypodomis_worker(aitia: unknown): boolean {
  const keimeno = aitia instanceof Error ? `${aitia.name}: ${aitia.message}` : String(aitia);
  return REGEX_SFALMA_WORKER.test(keimeno);
}

/** Ευθύνη: ενώνει τα τμήματα κειμένου της σελίδας με σεβασμό στα τέλη γραμμής. */
function enose_kommatia(kommatia: readonly string[]): string {
  return kommatia.join('');
}

interface TmimaKeimenou {
  readonly str?: unknown;
  readonly hasEOL?: unknown;
}

function einai_tmima_keimenou(item: unknown): item is { str: string; hasEOL: boolean } {
  if (typeof item !== 'object' || item === null) {
    return false;
  }
  const tmima = item as TmimaKeimenou;
  return typeof tmima.str === 'string';
}

/**
 * Εξάγει τις σελίδες ενός PDF σε `Selida[]` (L05).
 *
 * Χρησιμοποιεί το `pdfjs-dist` (legacy build) με τοπικό worker (ή τοπικό in-process
 * fallback όταν δεν υπάρχει `Worker`) πάνω από τα bytes του αρχείου: καμία προσπέλαση
 * δικτύου, καμία εγγραφή στο δίσκο. Διακρίνει ρητά κατεστραμμένα PDF (`MI_EGKYRO_SXIMA`)
 * από σφάλματα υποδομής worker (`MI_YPOSTIRIZOMENO`).
 */
export async function exagage_pdf(
  dedomena: Uint8Array,
  arxeio_id: string
): Promise<Apotelesma<Selida[]>> {
  if (!einai_egkyri_epikefalida_pdf(dedomena)) {
    return apotyxia(
      'MI_EGKYRO_SXIMA',
      'Το αρχείο δεν έχει έγκυρη επικεφαλίδα %PDF· πιθανόν κατεστραμμένο ή μη-PDF αρχείο'
    );
  }

  let fortosi;
  try {
    await eksasfalise_pdf_worker(false);
    fortosi = await getDocument({
      data: new Uint8Array(dedomena),
      isEvalSupported: false,
      useSystemFonts: true,
      disableFontFace: true,
    }).promise;
  } catch (aitia) {
    if (einai_sfalma_ypodomis_worker(aitia)) {
      // Μία δεύτερη προσπάθεια με τοπικό in-process worker module πριν αναφερθεί σφάλμα υποδομής.
      try {
        await eksasfalise_pdf_worker(true);
        fortosi = await getDocument({
          data: new Uint8Array(dedomena),
          isEvalSupported: false,
          useSystemFonts: true,
          disableFontFace: true,
        }).promise;
      } catch (aitiaFallback) {
        return apotyxia(
          'MI_YPOSTIRIZOMENO',
          'Η υποδομή εξαγωγής PDF (worker) δεν μπόρεσε να αρχικοποιηθεί τοπικά.',
          aitiaFallback
        );
      }
    } else {
      return apotyxia(
        'MI_EGKYRO_SXIMA',
        'Το PDF δεν μπόρεσε να ανοιχτεί· πιθανόν κατεστραμμένο ή μη έγκυρο αρχείο',
        aitia
      );
    }
  }

  try {
    if (fortosi.numPages > MEGISTES_SELIDES_PDF) {
      return apotyxia(
        'MI_YPOSTIRIZOMENO',
        `Το PDF έχει ${fortosi.numPages} σελίδες· το όριο είναι ${MEGISTES_SELIDES_PDF}`
      );
    }

    const selides: Selida[] = [];
    for (let arithmos = 1; arithmos <= fortosi.numPages; arithmos += 1) {
      const selida = await fortosi.getPage(arithmos);
      const periexomeno = await selida.getTextContent();
      const kommatia: string[] = [];
      for (const item of periexomeno.items) {
        if (!einai_tmima_keimenou(item)) {
          continue;
        }
        kommatia.push(item.str + (item.hasEOL ? '\n' : ' '));
      }
      const keimeno = katharise_keimeno(enose_kommatia(kommatia));
      selides.push(ftiaxe_selida(arxeio_id, arithmos, keimeno));
      selida.cleanup();
    }
    return ok(selides);
  } catch (aitia) {
    if (einai_sfalma_ypodomis_worker(aitia)) {
      return apotyxia(
        'MI_YPOSTIRIZOMENO',
        'Η υποδομή εξαγωγής PDF (worker) απέτυχε κατά την ανάγνωση σελίδας.',
        aitia
      );
    }
    return apotyxia(
      'MI_EGKYRO_SXIMA',
      'Η εξαγωγή κειμένου από το PDF απέτυχε· πιθανόν κατεστραμμένη δομή',
      aitia
    );
  } finally {
    await fortosi.destroy();
  }
}

/**
 * Εξάγει καθαρό UTF-8 κείμενο από αρχείο `.txt` σε `Selida[]`.
 * Απορρίπτει κενά ή δυαδικά (με NUL bytes) αρχεία με `MI_EGKYRO_SXIMA`.
 */
export async function exagage_txt(
  dedomena: Uint8Array,
  arxeio_id: string
): Promise<Apotelesma<Selida[]>> {
  if (dedomena.byteLength === 0) {
    return apotyxia('MI_EGKYRO_SXIMA', 'Το αρχείο κειμένου (.txt) είναι κενό.');
  }
  for (let i = 0; i < Math.min(dedomena.byteLength, 8192); i += 1) {
    if (dedomena[i] === 0x00) {
      return apotyxia('MI_EGKYRO_SXIMA', 'Το αρχείο .txt περιέχει δυαδικά δεδομένα αντί για κείμενο.');
    }
  }
  let apokodikopoiimeno: string;
  try {
    apokodikopoiimeno = new TextDecoder('utf-8', { fatal: true }).decode(dedomena);
  } catch {
    // Fallback σε αντικατάσταση μη-UTF8 χαρακτήρων αν το παλιό αρχείο έχει διαφορετική κωδικοποίηση.
    apokodikopoiimeno = new TextDecoder('utf-8', { fatal: false }).decode(dedomena);
  }
  const xorisBom = apokodikopoiimeno.replace(/^\uFEFF/, '');
  // Διατηρούμε τα line breaks πριν το chunking ώστε οι μεγάλες σελίδες να σπάνε σε όριο γραμμής/λέξης.
  const meGrammes = xorisBom
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((grammi) => katharise_keimeno(grammi))
    .join('\n')
    .trim();
  if (meGrammes.length === 0) {
    return apotyxia('MI_EGKYRO_SXIMA', 'Το αρχείο κειμένου (.txt) δεν περιέχει αναγνώσιμο κείμενο.');
  }

  const selides: Selida[] = [];
  if (meGrammes.length <= XARAKTIRES_ANA_SELIDA_TXT) {
    selides.push(ftiaxe_selida(arxeio_id, 1, katharise_keimeno(meGrammes)));
  } else {
    let thesi = 0;
    let arithmos = 1;
    while (thesi < meGrammes.length) {
      let telos = Math.min(meGrammes.length, thesi + XARAKTIRES_ANA_SELIDA_TXT);
      if (telos < meGrammes.length) {
        const teleftaioNewline = meGrammes.lastIndexOf('\n', telos);
        if (teleftaioNewline > thesi + 500) {
          telos = teleftaioNewline + 1;
        } else {
          const teleftaioKeno = meGrammes.lastIndexOf(' ', telos);
          if (teleftaioKeno > thesi + 500) {
            telos = teleftaioKeno + 1;
          }
        }
      }
      const kommati = katharise_keimeno(meGrammes.slice(thesi, telos));
      if (kommati.length > 0) {
        selides.push(ftiaxe_selida(arxeio_id, arithmos, kommati));
        arithmos += 1;
      }
      thesi = telos;
    }
  }
  return ok(selides);
}
