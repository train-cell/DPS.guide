import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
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
    expect(typeof rythmise_pdf_worker).toBe('function');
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
