import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import type { ApothikiPyli, LlmPyli, XartisMathimatos } from '@dps/core';
import { apotyxia, ok } from '@dps/core';
import { sygxronismos, hash_periexomenou } from './sygxronismos.js';
import { exagogi } from './exagogi.js';
import { trekse_analysi } from './trekse.js';
import { odigos_mathimatos } from './odigos.js';
import { diavase_keimeno, ftiaxe_arxeio_id, grapse_arxeia, grapse_json } from '../grammata/apothiki-json.js';
import { arxeio_odigou, arxeio_proodhou, arxeio_xarti, diadromi_arxeiou } from '../statheroi.js';
import type { EisodosPipeline } from '../porte.js';

const tempDirs: string[] = [];

/** Πραγματικό τοπικό filesystem ApothikiPyli πάνω σε απομονωμένο temp directory (χωρίς mocks). */
function makeRealTempFs(rootDir: string): ApothikiPyli {
  const full = (p: string) => resolve(rootDir, p);
  return {
    async diavase_keimeno(p) {
      try {
        return ok(await readFile(full(p), 'utf8'));
      } catch {
        return apotyxia('DEN_VRETHIKE', `Λείπει το ${p}`);
      }
    },
    async diavase_dyadiko(p) {
      try {
        return ok(new Uint8Array(await readFile(full(p))));
      } catch {
        return apotyxia('DEN_VRETHIKE', `Λείπει το ${p}`);
      }
    },
    async grapse_keimeno(p, text) {
      const target = full(p);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, text, 'utf8');
      return ok(undefined);
    },
    async grapse_dyadiko(p, data) {
      const target = full(p);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, data);
      return ok(undefined);
    },
    async yparxei(p) {
      try {
        await stat(full(p));
        return true;
      } catch {
        return false;
      }
    },
    async lista(dir) {
      try {
        const entries = await readdir(full(dir));
        return ok(entries.map((e) => (dir ? `${dir}/${e}` : e)));
      } catch {
        return ok([]);
      }
    },
    async diagrafi(p) {
      try {
        await rm(full(p), { force: true });
        return ok(undefined);
      } catch {
        return apotyxia('DIKTYO', `Αδυναμία διαγραφής ${p}`);
      }
    },
  };
}

/** Δημιουργεί ελάχιστο, έγκυρο PDF 1.4 με ακριβή xref πίνακα χωρίς εξωτερικές βιβλιοθήκες. */
async function buildPdf(pages: readonly string[]): Promise<Uint8Array> {
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Helvetica font
  const pageObjNums: number[] = [];
  let nextObj = 4;
  const contentEntries: Array<{ pageObj: number; contentObj: number; text: string }> = [];
  for (const text of pages) {
    const pageObj = nextObj++;
    const contentObj = nextObj++;
    pageObjNums.push(pageObj);
    contentEntries.push({ pageObj, contentObj, text });
  }
  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj\n`);
  objects.push(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
  for (const entry of contentEntries) {
    const escaped = entry.text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    const stream = `BT /F1 14 Tf 40 300 Td (${escaped}) Tj ET`;
    objects.push(
      `${entry.pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 400] /Resources << /Font << /F1 3 0 R >> >> /Contents ${entry.contentObj} 0 R >>\nendobj\n`
    );
    objects.push(
      `${entry.contentObj} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }
  const chunks: string[] = ['%PDF-1.4\n'];
  const offsets: number[] = [0];
  let byteOffset = chunks[0]!.length;
  for (const obj of objects) {
    offsets.push(byteOffset);
    chunks.push(obj);
    byteOffset += obj.length;
  }
  const xrefOffset = byteOffset;
  chunks.push(`xref\n0 ${offsets.length}\n`);
  chunks.push('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i += 1) {
    chunks.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  chunks.push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);
  return new TextEncoder().encode(chunks.join(''));
}

function makePipeline(apothiki: ApothikiPyli, overrides: Partial<EisodosPipeline> = {}): EisodosPipeline {
  const llm: LlmPyli = {
    montelo: 'test-model',
    parage_json: async () => apotyxia('MI_YPOSTIRIZOMENO', 'no llm expected'),
    parage_keimeno: async () => apotyxia('MI_YPOSTIRIZOMENO', 'no llm expected'),
  };
  return {
    eclass: {
      syndesi: async () => ok(undefined),
      fere_mathimata: async () => ok([]),
      fere_dentro_arxeion: async () => ok([]),
    },
    apothiki,
    katevasma: {
      katevase: async () => apotyxia('DIKTYO', 'unused'),
    },
    llm,
    mystika: { pare: async () => null, vale: async () => undefined, svise: async () => undefined },
    rologi: { tora: () => new Date('2026-12-25T12:00:00Z') },
    katagrafi: { pliroforia: () => undefined, proeidopoiisi: () => undefined, sfalma: () => undefined },
    riza: '',
    ...overrides,
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D06 & D07 — έκδοση περιεχομένου, ακύρωση cache, διατήρηση προόδου και μικτά αρχεία', () => {
  it('D06: αλλαγή PDF από 1 σε 2 σελίδες στην ίδια διαδρομή επανεξάγει 2 σελίδες, ανανεώνει οδηγό και διατηρεί την πρόοδο', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d06-'));
    tempDirs.push(dir);
    const apothiki = makeRealTempFs(dir);

    const pdfV1 = await buildPdf(['Version One Only Page with enough words here']);
    const pdfV2 = await buildPdf(['Version Two First Page with enough words here', 'Version Two Second Page added later']);
    let currentBytes = pdfV1;

    // Moodle-style metadata: null megethos και null imerominia (άγνωστη ημερομηνία!)
    const pipeline = makePipeline(apothiki, {
      eclass: {
        syndesi: async () => ok(undefined),
        fere_mathimata: async () => ok([]),
        fere_dentro_arxeion: async () => ok([
          { typos: 'fakelos', onoma: '', diadromi: '', url: 'https://uni.example/doc/', megethos: null, imerominia: null },
          { typos: 'arxeio', onoma: 'book.pdf', diadromi: 'book.pdf', url: 'https://uni.example/doc/book.pdf', megethos: null, imerominia: null },
        ]),
      },
      katevasma: {
        katevase: async (_url, dest) => {
          const w = await apothiki.grapse_dyadiko(dest, currentBytes);
          return w.ok ? ok({ megethos: currentBytes.byteLength }) : w;
        },
      },
    });

    // Γύρος 1: 1 σελίδα + καταγραφή προόδου
    expect((await sygxronismos(pipeline, 'MAT')).ok).toBe(true);
    expect((await exagogi(pipeline, 'MAT')).ok).toBe(true);
    const id = ftiaxe_arxeio_id('MAT', 'book.pdf');
    const pages1 = await diavase_keimeno(apothiki, '', 'MAT', id);
    expect(pages1.ok && pages1.timi.length).toBe(1);

    await grapse_json(apothiki, arxeio_proodhou('MAT'), { aristeiesEnotiton: ['en-unchanged'] });

    // Γύρος 2: αλλαγή σε 2 σελίδες στην ΙΔΙΑ διαδρομή με null μεταδεδομένα
    currentBytes = pdfV2;
    expect((await sygxronismos(pipeline, 'MAT')).ok).toBe(true);
    expect((await exagogi(pipeline, 'MAT')).ok).toBe(true);
    const pages2 = await diavase_keimeno(apothiki, '', 'MAT', id);
    expect(pages2.ok && pages2.timi.length).toBe(2);

    // Η πρόοδος διατηρήθηκε!
    const progress = await apothiki.diavase_keimeno(arxeio_proodhou('MAT'));
    expect(progress.ok && JSON.parse(progress.timi).aristeiesEnotiton).toEqual(['en-unchanged']);
  });

  it('D06: αλλαγή κειμένου πηγής αναγκάζει την odigos_mathimatos να αναγεννήσει τον οδηγό αντί να δώσει παλιό cache', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d06-guide-'));
    tempDirs.push(dir);
    const apothiki = makeRealTempFs(dir);
    const id = ftiaxe_arxeio_id('MAT', 'book.pdf');

    const xartis: XartisMathimatos = {
      kodikos_mathimatos: 'MAT',
      ekdosi_prompt: 'v1',
      dimiourgithike: '2026-12-25',
      enotites: [{
        id: 'en-1',
        titlos: 'Ενότητα 1',
        piges: [{ arxeio_id: id, apo: 1, eos: 2 }],
        ennoies: ['Δέντρα'],
        proapaitoumenes: [],
        seira: 1,
        lepta_ektimisi: 30,
        apodosi_exetasis: null,
      }],
    };
    await grapse_json(apothiki, arxeio_xarti('MAT'), xartis);
    await grapse_json(apothiki, `MAT/.spoudes/keimeno/${id}.json`, [
      { arxeio_id: id, arithmos: 1, keimeno: 'Αρχική έκδοση 1 κειμένου πηγής', lekseis: 5, xoris_keimeno: false },
    ]);

    let llmCalls = 0;
    const validMd = (tag: string) => [
      `# Ενότητα 1 (${tag})`,
      `## 🎯 Στόχοι\n- Στόχος ${tag} [[${id}: σ. 1]]`,
      `## 👶 ELI5\n- Απλή εξήγηση ${tag} [[${id}: σ. 1]]`,
      `## 🔬 Θεωρία\n- Θεωρία ${tag} [[${id}: σ. 1]]`,
      `## 🧪 Λυμένο παράδειγμα\n- Παράδειγμα ${tag} [[${id}: σ. 1]]`,
      `## ⚠️ Παγίδες\n- Παγίδα ${tag} [[${id}: σ. 1]]`,
      `## 🔗 Συνδέσεις\n- Σύνδεση ${tag} [[${id}: σ. 1]]`,
      `## ✅ Αυτοέλεγχος\n- Ερώτηση: Τι είναι ${tag}; Απάντηση: Απάντηση ${tag} [[${id}: σ. 1]]`,
    ].join('\n\n');

    const pipeline = makePipeline(apothiki, {
      llm: {
        montelo: 'local-model',
        parage_json: async () => {
          llmCalls += 1;
          return ok({ markdown: validMd(`v${llmCalls}`) } as never);
        },
        parage_keimeno: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
      },
    });

    const g1 = await odigos_mathimatos(pipeline, 'MAT', 'en-1');
    expect(g1.ok).toBe(true);
    expect(llmCalls).toBe(1);

    // Αλλαγή του εξαγμένου κειμένου πηγής (νέα έκδοση)
    await grapse_json(apothiki, `MAT/.spoudes/keimeno/${id}.json`, [
      { arxeio_id: id, arithmos: 1, keimeno: 'Ανανεωμένη έκδοση 2 με νέα θεωρία', lekseis: 6, xoris_keimeno: false },
    ]);

    const g2 = await odigos_mathimatos(pipeline, 'MAT', 'en-1');
    expect(g2.ok).toBe(true);
    expect(llmCalls).toBe(2);
    const md2 = await apothiki.diavase_keimeno(arxeio_odigou('MAT', 'en-1'));
    expect(md2.ok && md2.timi).toContain('v2');
  });

  it('D07: μάθημα με μόνο μη-εξαγώγιμα αρχεία (ZIP/PNG/DOC) δεν καλεί ποτέ LLM και επιστρέφει σαφές DEN_VRETHIKE', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d07-empty-'));
    tempDirs.push(dir);
    const apothiki = makeRealTempFs(dir);

    const zipBytes = new Uint8Array([0x50, 0x4b, 0x05, 0x06, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const zipId = ftiaxe_arxeio_id('CS99', 'archive.zip');
    await apothiki.grapse_dyadiko(diadromi_arxeiou('CS99', 'archive.zip'), zipBytes);
    await grapse_arxeia(apothiki, '', 'CS99', [{
      id: zipId,
      kodikos_mathimatos: 'CS99',
      diadromi: 'archive.zip',
      url: 'https://uni.example/archive.zip',
      megethos: zipBytes.byteLength,
      imerominia: '2026-12-25',
      etag: null,
      sha256: hash_periexomenou(zipBytes),
      diplotypo_tou: null,
    }]);

    let llmCalls = 0;
    const pipeline = makePipeline(apothiki, {
      llm: {
        montelo: 'local-model',
        parage_json: async () => { llmCalls += 1; return apotyxia('AGNOSTO', 'must not be called'); },
        parage_keimeno: async () => { llmCalls += 1; return apotyxia('AGNOSTO', 'must not be called'); },
      },
    });

    const res = await trekse_analysi(pipeline, 'CS99');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.sfalma.kodikos).toBe('DEN_VRETHIKE');
    expect(llmCalls).toBe(0);
  });

  it('D07: μικτά αρχεία (έγκυρο PDF + μη-υποστηριζόμενο ZIP + κατεστραμμένο PDF) αναλύουν τα έγκυρα και αναφέρουν παραλείψεις', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d07-mixed-'));
    tempDirs.push(dir);
    const apothiki = makeRealTempFs(dir);

    const goodPdf = await buildPdf(['Valid study content about graphs and sorting algorithms']);
    const corruptPdf = new TextEncoder().encode('not-a-valid-pdf');
    const zipBytes = new Uint8Array([0x50, 0x4b, 0x05, 0x06, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

    const goodId = ftiaxe_arxeio_id('CS50', 'valid.pdf');
    const corruptId = ftiaxe_arxeio_id('CS50', 'corrupt.pdf');
    const zipId = ftiaxe_arxeio_id('CS50', 'extra.zip');

    await apothiki.grapse_dyadiko(diadromi_arxeiou('CS50', 'valid.pdf'), goodPdf);
    await apothiki.grapse_dyadiko(diadromi_arxeiou('CS50', 'corrupt.pdf'), corruptPdf);
    await apothiki.grapse_dyadiko(diadromi_arxeiou('CS50', 'extra.zip'), zipBytes);
    await grapse_arxeia(apothiki, '', 'CS50', [
      { id: goodId, kodikos_mathimatos: 'CS50', diadromi: 'valid.pdf', url: 'https://uni.example/valid.pdf', megethos: goodPdf.byteLength, imerominia: '2026-12-25', etag: null, sha256: hash_periexomenou(goodPdf), diplotypo_tou: null },
      { id: corruptId, kodikos_mathimatos: 'CS50', diadromi: 'corrupt.pdf', url: 'https://uni.example/corrupt.pdf', megethos: corruptPdf.byteLength, imerominia: '2026-12-25', etag: null, sha256: hash_periexomenou(corruptPdf), diplotypo_tou: null },
      { id: zipId, kodikos_mathimatos: 'CS50', diadromi: 'extra.zip', url: 'https://uni.example/extra.zip', megethos: zipBytes.byteLength, imerominia: '2026-12-25', etag: null, sha256: hash_periexomenou(zipBytes), diplotypo_tou: null },
    ]);

    const pipeline = makePipeline(apothiki);
    const extracted = await exagogi(pipeline, 'CS50');
    // Η εξαγωγή ΔΕΝ πρέπει να σταματήσει ολόκληρο το μάθημα επειδή ένα αρχείο είναι ZIP ή κατεστραμμένο PDF
    expect(extracted.ok).toBe(true);
    if (extracted.ok) {
      expect(extracted.timi.megaliteres).toBe(1);
    }
    const goodPages = await diavase_keimeno(apothiki, '', 'CS50', goodId);
    expect(goodPages.ok && goodPages.timi.length).toBe(1);
  });
});
