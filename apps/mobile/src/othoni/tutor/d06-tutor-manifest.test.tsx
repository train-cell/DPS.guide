// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup } from '@testing-library/react';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Enotita, Mathima, Selida } from '@dps/core';
import { apotyxia, ok } from '@dps/core';
import { NodeFsApothiki } from '../../../../../packages/adapters-node/src/storage/fs-apothiki.js';
import { ApothikiMystikaPyli, EncryptedMystikaPyli, createVault } from '../../vault/vault.js';
import { ftiaxe_periballon } from '../../periballon/periballon.js';
import { KatagrafiMnimis } from '../../periballon/katagrafi-mnimis.js';
import {
  apantisi_me_llm_i_topika,
  loadCourseContext,
  pagesForSection,
} from './tutor.js';

const tempDirs: string[] = [];

afterEach(() => {
  cleanup();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D06 — Tutor manifest φιλτράρισμα, ένωση πολλαπλών διαστημάτων και επικύρωση παραπομπών', () => {
  it('η pagesForSection ενώνει ΟΛΑ τα διαστήματα του ίδιου αρχείου (σελ. 1 και σελ. 3)', () => {
    const pages: Selida[] = [
      { arxeio_id: 'f1', arithmos: 1, keimeno: 'Σελίδα 1', lekseis: 2, xoris_keimeno: false },
      { arxeio_id: 'f1', arithmos: 2, keimeno: 'Σελίδα 2', lekseis: 2, xoris_keimeno: false },
      { arxeio_id: 'f1', arithmos: 3, keimeno: 'Σελίδα 3', lekseis: 2, xoris_keimeno: false },
    ];
    const section: Enotita = {
      id: 'en-1',
      titlos: 'Ενότητα 1',
      piges: [
        { arxeio_id: 'f1', apo: 1, eos: 1 },
        { arxeio_id: 'f1', apo: 3, eos: 3 },
      ],
      ennoies: ['A'],
      proapaitoumenes: [],
      seira: 1,
      lepta_ektimisi: 15,
      apodosi_exetasis: null,
    };

    const selected = pagesForSection(pages, section);
    expect(selected.map((p) => p.arithmos)).toEqual([1, 3]);
  });

  it('η loadCourseContext αποκλείει ορφανά keimeno/*.json που δεν ανήκουν στο τρέχον eurethrio-arxeion.json', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d06-tutor-'));
    tempDirs.push(dir);
    const rawStorage = new NodeFsApothiki(dir);
    const rawSecrets = new ApothikiMystikaPyli(rawStorage);
    const { session } = await createVault(rawStorage, 'master-pass-d06-tutor!');
    const periballon = ftiaxe_periballon({
      apothiki: session.storage,
      mystika: new EncryptedMystikaPyli(rawSecrets, session.dataKey),
      http: { aitima: async () => apotyxia('DIKTYO', 'offline') },
      llm: {
        montelo: 'local',
        parage_json: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
        parage_keimeno: async () => ok('Απάντηση [[f-active: σ. 1]] και [[f-orphan: σ. 99]]'),
      },
      rologi: { tora: () => new Date('2026-12-25T12:00:00Z') },
      katagrafi: new KatagrafiMnimis(),
    });

    // Ενεργό ευρετήριο έχει ΜΟΝΟ f-active (όχι f-orphan!)
    await session.storage.grapse_keimeno(
      'MAT/.spoudes/eurethrio-arxeion.json',
      JSON.stringify([{
        id: 'f-active',
        kodikos_mathimatos: 'MAT',
        diadromi: 'active.pdf',
        url: 'https://uni.example/active.pdf',
        megethos: 100,
        imerominia: '2026-12-25',
        etag: null,
        sha256: 'abc',
        diplotypo_tou: null,
      }]),
    );
    await session.storage.grapse_keimeno(
      'MAT/.spoudes/keimeno/f-active.json',
      JSON.stringify([{ arxeio_id: 'f-active', arithmos: 1, keimeno: 'Τρέχουσα έγκυρη ύλη', lekseis: 3, xoris_keimeno: false }]),
    );
    await session.storage.grapse_keimeno(
      'MAT/.spoudes/keimeno/f-orphan.json',
      JSON.stringify([{ arxeio_id: 'f-orphan', arithmos: 1, keimeno: 'ΠΑΛΙΑ ΟΡΦΑΝΗ ΦΡΑΣΗ ΠΟΥ ΔΕΝ ΠΡΕΠΕΙ ΝΑ ΜΠΕΙ', lekseis: 8, xoris_keimeno: false }]),
    );

    const course: Mathima = { kodikos: 'MAT', titlos: 'Μαθηματικά', url: 'https://uni.example/MAT', epilegmeno: true };
    const ctx = await loadCourseContext(periballon, course, '');
    expect(ctx.promptContext).toContain('Τρέχουσα έγκυρη ύλη');
    expect(ctx.promptContext).not.toContain('ΠΑΛΙΑ ΟΡΦΑΝΗ ΦΡΑΣΗ');

    // Επικύρωση παραπομπών απάντησης LLM ως προς τις σελίδες που πράγματι δόθηκαν
    const ans = await apantisi_me_llm_i_topika('Ερώτηση', periballon, 'MAT', null, [], ctx.promptContext);
    expect(ans.keimeno).toContain('[[f-active: σ. 1]]');
    expect(ans.keimeno).not.toContain('[[f-orphan: σ. 99]]');
  });

  it('η epikyrose_parapompes_tutor αφαιρεί πλαστές παραπομπές με κενό, «σελ.» ή εύρος σελίδων (D06)', async () => {
    const { epikyrose_parapompes_tutor } = await import('./tutor.js');
    const ctx = '[[f1: σ. 1]] Κείμενο σελίδας 1.';
    const raw =
      'Έγκυρο [[f1: σ. 1]] αλλά πλαστά [[f1: 999]], [[f1: σελ. 42]] και [[f1: 1-5]].';
    const cleaned = epikyrose_parapompes_tutor(raw, ctx);
    expect(cleaned).toContain('[[f1: σ. 1]]');
    expect(cleaned).not.toContain('999');
    expect(cleaned).not.toContain('σελ. 42');
    expect(cleaned).not.toContain('1-5');
  });
});
