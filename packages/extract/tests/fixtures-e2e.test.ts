import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import JSZip from 'jszip';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import { exagage_pdf } from '../src/pdf/index.js';
import { exagage_docx, exagage_pptx } from '../src/office/index.js';

const RIZA_FIXTURES = path.resolve(__dirname, '../../../fixtures');
const GRAMMATOSEIRA = path.join(RIZA_FIXTURES, 'fonts/NotoSans-Regular.ttf');

function diavase_an_yparxei(arxeio: string): Uint8Array | null {
  const plires = path.join(RIZA_FIXTURES, arxeio);
  if (!fs.existsSync(plires)) return null;
  return new Uint8Array(fs.readFileSync(plires));
}

async function parage_synthetiko_pdf(): Promise<Uint8Array> {
  const existing = diavase_an_yparxei('pdf/notosans-tria-selides.pdf');
  if (existing) return existing;

  const eggrafo = await PDFDocument.create();
  eggrafo.registerFontkit(fontkit);
  const grammatoseiraBytes = fs.readFileSync(GRAMMATOSEIRA);
  const grammatoseira = await eggrafo.embedFont(grammatoseiraBytes, { subset: true });

  const selides = [
    [
      'Οι δομές δεδομένων ταξινομούν στοιχεία κατά αύξουσα σειρά.',
      'Ένα παράδειγμα ταξινόμησης εμφανίζεται στο επόμενο κεφάλαιο.',
    ],
    ['', ''],
    [
      'Η αναζήτηση δυαδικού δέντρου χρειάζεται αν ζητηθεί άμεση πρόσβαση.',
      'Το βάθος του δέντρου καθορίζει το πλήθος των συγκρίσεων.',
    ],
  ];

  for (const keimenaSelidas of selides) {
    const selida = eggrafo.addPage([595, 842]);
    let y = 760;
    for (const keimeno of keimenaSelidas) {
      if (keimeno.length > 0) {
        selida.drawText(keimeno, { x: 60, y, size: 11, font: grammatoseira });
        y -= 24;
      }
    }
  }
  return new Uint8Array(await eggrafo.save());
}

async function parage_synthetiko_pptx(): Promise<Uint8Array> {
  const existing = diavase_an_yparxei('office/slides-tessera.pptx');
  if (existing) return existing;

  const slides: (string | null)[] = [
    'Οι δομές δεδομένων ταξινομούν στοιχεία κατά αύξουσα σειρά.',
    'Η στοίβαξη ακολουθεί τη σειρά τελευταίου μέσα πρώτου έξω.',
    null,
    'Η αναζήτηση δυαδικού δέντρου χρειάζεται αν ζητηθεί άμεση πρόσβαση.',
  ];
  const zip = new JSZip();
  slides.forEach((text, index) => {
    const body = text === null ? '' : `<a:t>${text}</a:t>`;
    const xml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" ` +
      `xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
      `<p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r>${body}</a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`;
    zip.file(`ppt/slides/slide${index + 1}.xml`, xml);
  });
  return new Uint8Array(await zip.generateAsync({ type: 'uint8array' }));
}

async function parage_synthetiko_docx(): Promise<Uint8Array> {
  const existing = diavase_an_yparxei('office/enotites-tria.docx');
  if (existing) return existing;

  const eggrafo = new Document({
    sections: [
      {
        children: [
          new Paragraph({ heading: 'Heading1', children: [new TextRun('Άλγεβρα')] }),
          new Paragraph({ children: [new TextRun('Η άλγεβρα Boole μελετά πύλες και λογική.')] }),
          new Paragraph({ heading: 'Heading2', children: [new TextRun('Θεωρία Boolean')] }),
          new Paragraph({ children: [new TextRun('Οι πίνακες αληθείας περιγράφουν συναρτήσεις.')] }),
          new Paragraph({ heading: 'Heading3', children: [new TextRun('Παραδείγματα')] }),
          new Paragraph({ children: [new TextRun('Τα παραδείγματα δείχνουν απλούς υπολογισμούς.')] }),
        ],
      },
    ],
  });
  return new Uint8Array(await Packer.toBuffer(eggrafo));
}

/**
 * End-to-end επαλήθευση πάνω σε αναπαραγώγιμα ΣΥΝΘΕΤΙΚΑ fixtures (D16/D17: 0 skips).
 * Αν τα binary fixtures υπάρχουν στον δίσκο τα διαβάζει· αλλιώς τα παράγει επιτόπου στη μνήμη.
 */
describe('fixtures end-to-end (L05/L06)', () => {
  it('exagage_pdf πάνω στο συνθετικό PDF fixture', async () => {
    const bytes = await parage_synthetiko_pdf();
    const res = await exagage_pdf(bytes, 'fix-pdf');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.timi.map((s) => s.arithmos)).toEqual([1, 2, 3]);
    expect(res.timi[0]?.lekseis).toBeGreaterThanOrEqual(5);
    expect(res.timi[0]?.keimeno).toContain('δομές δεδομένων');
    expect(res.timi[2]?.keimeno).toContain('δυαδικού δέντρου');
    expect(res.timi[1]?.xoris_keimeno).toBe(true);
  });

  it('exagage_pptx πάνω στο συνθετικό PPTX fixture', async () => {
    const bytes = await parage_synthetiko_pptx();
    const res = await exagage_pptx(bytes, 'fix-pptx');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.timi.map((s) => s.arithmos)).toEqual([1, 2, 3, 4]);
    expect(res.timi[0]?.keimeno).toContain('δομές δεδομένων');
    expect(res.timi[2]?.xoris_keimeno).toBe(true);
  });

  it('exagage_docx πάνω στο συνθετικό DOCX fixture (ενότητες ανά επικεφαλίδα)', async () => {
    const bytes = await parage_synthetiko_docx();
    const res = await exagage_docx(bytes, 'fix-docx');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.timi).toHaveLength(3);
    expect(res.timi[0]?.keimeno).toContain('Άλγεβρα');
    expect(res.timi[1]?.keimeno).toContain('πίνακες αληθείας');
    expect(res.timi[2]?.keimeno).toContain('παραδείγματα');
    expect(res.timi[0]?.keimeno).not.toContain('πίνακες');
  });
});
