import { afterEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { exagage_pdf, exagage_txt, rythmise_pdf_worker } from '../src/index.js';

async function buildSyntheticPdf(pageTexts: readonly string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of pageTexts) {
    const page = doc.addPage([400, 400]);
    page.drawText(text, { x: 40, y: 300, size: 14, font });
  }
  return doc.save();
}

describe('D05 & D07 — PDF worker υποδομή, διάκριση σφαλμάτων και εξαγωγή TXT', () => {
  it('διακρίνει μη έγκυρο/κατεστραμμένο PDF (MI_EGKYRO_SXIMA) από σφάλμα υποδομής PDF worker', async () => {
    const notAPdf = new TextEncoder().encode('plain garbage not a pdf');
    const bad = await exagage_pdf(notAPdf, 'bad-1');
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
      expect(bad.sfalma.minima).toMatch(/PDF|κατεστραμμένο|επικεφαλίδα/i);
    }

    // Εγκυρο PDF εξάγει ακριβή αριθμό σελίδων και αναζητήσιμο κείμενο
    const pdfBytes = await buildSyntheticPdf(['Algorithms Lecture One complexity', 'Dynamic Programming Memoization']);
    const extracted = await exagage_pdf(pdfBytes, 'lec-1');
    expect(extracted.ok).toBe(true);
    if (extracted.ok) {
      expect(extracted.timi).toHaveLength(2);
      expect(extracted.timi[0]!.keimeno).toContain('Algorithms');
      expect(extracted.timi[1]!.keimeno).toContain('Dynamic Programming');
    }
  });

  describe('rythmise_pdf_worker: μόνο τοπικό asset', () => {
    const arxiko = GlobalWorkerOptions.workerSrc;
    afterEach(() => {
      GlobalWorkerOptions.workerSrc = arxiko;
    });

    it.each([
      'https://cdn.example/pdf.worker.mjs',
      'http://cdn.example/pdf.worker.mjs',
      '  HTTPS://CDN.example/pdf.worker.mjs ',
      '//cdn.example/pdf.worker.mjs',
      '/\\cdn.example/pdf.worker.mjs',
    ])('απορρίπτει το εξωτερικό «%s» και δεν αλλάζει τη ρύθμιση', (url) => {
      rythmise_pdf_worker('/pdf/topikos.worker.mjs');
      expect(() => rythmise_pdf_worker(url)).toThrow('Δεν επιτρέπεται εξωτερικός PDF worker URL');
      expect(GlobalWorkerOptions.workerSrc).toBe('/pdf/topikos.worker.mjs');
    });

    it('δέχεται τοπικό path και αγνοεί κενή τιμή', () => {
      rythmise_pdf_worker(' /pdf/pdf-extract.worker.mjs ');
      expect(GlobalWorkerOptions.workerSrc).toBe('/pdf/pdf-extract.worker.mjs');
      rythmise_pdf_worker('   ');
      expect(GlobalWorkerOptions.workerSrc).toBe('/pdf/pdf-extract.worker.mjs');
    });
  });

  describe('ταξινόμηση σφαλμάτων του pdf.js', () => {
    afterEach(() => {
      vi.doUnmock('pdfjs-dist/legacy/build/pdf.mjs');
      vi.resetModules();
    });

    /** Φορτώνει το πραγματικό module μας με `getDocument` που αποτυγχάνει τις πρώτες `fores` φορές. */
    async function me_apotyxia(minima: string, fores: number) {
      vi.resetModules();
      let kliseis = 0;
      vi.doMock('pdfjs-dist/legacy/build/pdf.mjs', async (importOriginal) => {
        const pragmatiko = await importOriginal<typeof import('pdfjs-dist/legacy/build/pdf.mjs')>();
        return {
          ...pragmatiko,
          getDocument: (...orismata: Parameters<typeof pragmatiko.getDocument>) => {
            kliseis += 1;
            if (kliseis <= fores) return { promise: Promise.reject(new Error(minima)) };
            return pragmatiko.getDocument(...orismata);
          },
        };
      });
      const { exagage_pdf: exagage } = await import('../src/pdf/index.js');
      const apotelesma = await exagage(await buildSyntheticPdf(['Worker classification page']), 'w-1');
      return { apotelesma, kliseis: () => kliseis };
    }

    it.each([
      'Setting up fake worker failed: "Cannot load script"',
      'No "GlobalWorkerOptions.workerSrc" specified.',
      'Failed to fetch dynamically imported module: /pdf/pdf-extract.worker.mjs',
    ])('σφάλμα υποδομής «%s» → MI_YPOSTIRIZOMENO, όχι «κατεστραμμένο αρχείο»', async (minima) => {
      const { apotelesma, kliseis } = await me_apotyxia(minima, Infinity);
      expect(apotelesma.ok).toBe(false);
      if (apotelesma.ok) throw new Error('έπρεπε να αποτύχει');
      expect(apotelesma.sfalma.kodikos).toBe('MI_YPOSTIRIZOMENO');
      expect(apotelesma.sfalma.minima).not.toContain('κατεστραμμένο');
      expect(kliseis()).toBe(2);
    });

    it('παροδικό σφάλμα worker: η δεύτερη προσπάθεια εξάγει κανονικά το κείμενο', async () => {
      const { apotelesma } = await me_apotyxia('Setting up fake worker failed', 1);
      if (!apotelesma.ok) throw new Error(apotelesma.sfalma.minima);
      expect(apotelesma.timi[0]?.keimeno).toContain('Worker classification page');
    });

    it('σφάλμα δομής PDF → MI_EGKYRO_SXIMA χωρίς δεύτερη προσπάθεια', async () => {
      const { apotelesma, kliseis } = await me_apotyxia('Invalid PDF structure.', Infinity);
      expect(apotelesma.ok).toBe(false);
      if (apotelesma.ok) throw new Error('έπρεπε να αποτύχει');
      expect(apotelesma.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
      expect(kliseis()).toBe(1);
    });
  });

  describe('exagage_txt: κατάτμηση κειμένου άνω των 3000 χαρακτήρων', () => {
    async function selides(keimeno: string): Promise<string[]> {
      const apotelesma = await exagage_txt(new TextEncoder().encode(keimeno), 'txt-megalo');
      if (!apotelesma.ok) throw new Error(apotelesma.sfalma.minima);
      expect(apotelesma.timi.map((s) => s.arithmos)).toEqual(apotelesma.timi.map((_, i) => i + 1));
      return apotelesma.timi.map((s) => s.keimeno);
    }

    it('χωρίς αλλαγές γραμμής: σπάει μόνο σε κενό, δεν χάνεται και δεν κόβεται καμία λέξη', async () => {
      const lekseis = Array.from({ length: 1200 }, (_, i) => `λέξη${i}`);
      const apotelesma = await selides(lekseis.join(' '));

      expect(apotelesma.length).toBeGreaterThan(2);
      for (const selida of apotelesma) expect(selida.length).toBeLessThanOrEqual(3001);
      expect(apotelesma.flatMap((selida) => selida.split(/\s+/))).toEqual(lekseis);
    });

    it('με αλλαγές γραμμής: προτιμά το όριο γραμμής από το κενό', async () => {
      const grammes = Array.from({ length: 80 }, (_, i) => `Γραμμή ${i} ${'κείμενο '.repeat(10).trim()}`);
      const apotelesma = await selides(grammes.join('\r\n'));

      expect(apotelesma.length).toBeGreaterThan(1);
      for (const selida of apotelesma) {
        expect(selida.startsWith('Γραμμή ')).toBe(true);
        expect(selida.endsWith('κείμενο')).toBe(true);
      }
      expect(apotelesma.join(' ').match(/Γραμμή \d+/g)).toEqual(grammes.map((_, i) => `Γραμμή ${i}`));
    });

    it('ακριβώς 3000 χαρακτήρες μένουν σε μία σελίδα', async () => {
      expect(await selides('α'.repeat(3000))).toHaveLength(1);
      expect(await selides('α'.repeat(3001))).toHaveLength(2);
    });
  });

  it('η exagage_txt εξάγει έγκυρο UTF-8 κείμενο και απορρίπτει κενά αρχεία', async () => {
    const valid = await exagage_txt(new TextEncoder().encode('Σημειώσεις Δομών Δεδομένων\nΔυαδικά δέντρα αναζήτησης'), 'txt-1');
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.timi).toHaveLength(1);
      expect(valid.timi[0]!.keimeno).toContain('Δυαδικά δέντρα');
      expect(valid.timi[0]!.xoris_keimeno).toBe(false);
    }

    const empty = await exagage_txt(new Uint8Array(0), 'txt-empty');
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
  });
});
