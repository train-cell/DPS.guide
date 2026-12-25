// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { exagage_pdf } from '../../../../packages/extract/src/index.js';

function buildMinimalPdf(text: string): Uint8Array {
  const stream = `BT /F1 14 Tf 40 300 Td (${text}) Tj ET`;
  const objs = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 400] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>\nendobj\n',
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];
  const parts = ['%PDF-1.4\n'];
  const offsets = [0];
  let pos = parts[0]!.length;
  for (const obj of objs) {
    offsets.push(pos);
    parts.push(obj);
    pos += obj.length;
  }
  parts.push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i += 1) {
    parts.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  parts.push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`);
  return new TextEncoder().encode(parts.join(''));
}

describe('D05 — εξαγωγή PDF σε browser/DOM περιβάλλον (χωρίς σφάλμα GlobalWorkerOptions.workerSrc)', () => {
  it('εξάγει πραγματικό PDF σε jsdom (window ορισμένο, χωρίς Web Worker) με τοπικό fallback worker', async () => {
    expect(typeof window).toBe('object');
    const pdfBytes = buildMinimalPdf('Browser DOM PDF extraction test content');
    const result = await exagage_pdf(pdfBytes, 'dom-pdf-1');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.timi).toHaveLength(1);
      expect(result.timi[0]!.keimeno).toContain('Browser DOM PDF extraction');
    }
  });
});
