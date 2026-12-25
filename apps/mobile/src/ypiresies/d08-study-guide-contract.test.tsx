// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Enotita, Selida, XartisMathimatos } from '@dps/core';
import { apotyxia, epikyrose_odigo, ok } from '@dps/core';
import { prompt_odigou } from '@dps/ai';
import { odigos_mathimatos } from '@dps/pipeline';
import { NodeFsApothiki } from '../../../../packages/adapters-node/src/storage/fs-apothiki.js';
import { ApothikiMystikaPyli, EncryptedMystikaPyli, createVault } from '../vault/vault.js';
import { ftiaxe_periballon } from '../periballon/periballon.js';
import { ParoxosPeriballontos } from '../periballon/provolos.js';
import { ParoxeApothekisis } from '../apothiki/aperixirto.js';
import { KatagrafiMnimis } from '../periballon/katagrafi-mnimis.js';
import { analise_odigo_md, fortose_odigo_apo_apothiki } from './odigos.js';
import { analise_parapompi, diadromi_provolis } from '../provoli-pdf/parapompi.js';
import ProvoliPdf from '../provoli-pdf/provoli-pdf.js';

const tempDirs: string[] = [];

afterEach(() => {
  cleanup();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D08 — ενιαίο συμβόλαιο οδηγού μελέτης, παραπομπών και προβολής πηγής', () => {
  it('οδηγός που ακολουθεί ΑΚΡΙΒΩΣ το prompt_odigou (παράγραφοι με [[id:2]]) περνά epikyrose_odigo, analise_odigo_md ΚΑΙ analise_parapompi', () => {
    const arxeioId = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4';
    const enotita: Enotita = {
      id: 'en-1',
      titlos: 'Δυαδικά Δέντρα',
      piges: [{ arxeio_id: arxeioId, apo: 1, eos: 3 }],
      ennoies: ['Δέντρο', 'Ρίζα'],
      proapaitoumenes: [],
      seira: 1,
      lepta_ektimisi: 25,
      apodosi_exetasis: null,
    };
    const selides: Selida[] = [
      { arxeio_id: arxeioId, arithmos: 1, keimeno: 'Ορισμός δυαδικού δέντρου', lekseis: 3, xoris_keimeno: false },
      { arxeio_id: arxeioId, arithmos: 2, keimeno: 'Διάσχιση ενδοδιατεταγμένη και μεταδιατεταγμένη', lekseis: 4, xoris_keimeno: false },
    ];
    const prompt = prompt_odigou({ enotita, selides });
    expect(prompt.sistima).toContain('[[arxeio_id:');

    // Ακριβώς η μορφή που ζητάει το prompt_odigou (παράγραφοι με inline [[id:σελίδα]])
    const realLlmOutput = [
      '## 🎯 Στόχοι',
      `Να κατανοήσεις τη δομή των δυαδικών δέντρων και τις διασχίσεις τους. [[${arxeioId}:1]]`,
      '',
      '## 👶 ELI5',
      `Φαντάσου ένα δέντρο όπου κάθε κόμβος έχει το πολύ δύο κλαδιά. [[${arxeioId}:1]]`,
      '',
      '## 🔬 Θεωρία',
      `Κάθε κόμβος έχει αριστερό και δεξί υποδέντρο με αναδρομικό ορισμό. [[${arxeioId}:2]]`,
      '',
      '## 🧪 Λυμένο παράδειγμα',
      `Ενδοδιατεταγμένη διάσχιση του δέντρου (1, 2, 3) δίνει 1, 2, 3. [[${arxeioId}:2]]`,
      '',
      '## ⚠️ Παγίδες',
      `Μην συγχέεις τη σειρά προδιατεταγμένης και ενδοδιατεταγμένης διάσχισης. [[${arxeioId}:2]]`,
      '',
      '## 🔗 Συνδέσεις',
      `Συνδέεται με την αναδρομή και τους αλγορίθμους ταξινόμησης. [[${arxeioId}:1]]`,
      '',
      '## ✅ Αυτοέλεγχος',
      `1. Πόσα παιδιά έχει το πολύ ένας κόμβος δυαδικού δέντρου; Απάντηση: «Δύο (αριστερό και δεξί).» [[${arxeioId}:1]]`,
      `2. Ποια διάσχιση επισκέπτεται πρώτα το αριστερό υποδέντρο; Απάντηση: «Η ενδοδιατεταγμένη.» [[${arxeioId}:2]]`,
      `3. Τι είναι η ρίζα; Απάντηση: «Ο κορυφαίος κόμβος του δέντρου.» [[${arxeioId}:1]]`,
    ].join('\n');

    // 1. Core validator
    const validated = epikyrose_odigo(realLlmOutput, enotita.piges);
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.timi.parapompes.length).toBeGreaterThanOrEqual(7);
    }

    // 2. Mobile UI parser
    const parsed = analise_odigo_md('en-1', realLlmOutput);
    expect(parsed).not.toBeNull();
    expect(parsed!.tmimata.theoria.keimena.length).toBeGreaterThan(0);
    expect(parsed!.tmimata.autoelegchos.keimena).toHaveLength(3);

    // 3. Citation parser & route builder (ΠΡΕΠΕΙ να ανοίγει το PDF στη σελίδα 2!)
    const cit = analise_parapompi(parsed!.tmimata.theoria.parapompi);
    expect(cit).not.toBeNull();
    expect(cit!.arxeio_id).toBe(arxeioId);
    expect(cit!.apo).toBe(2);
    expect(diadromi_provolis(cit!)).toBe(`/provoli/${arxeioId}/2`);

    // 4. Συμβατότητα προς τα πίσω με παλιό format [[id: σ. 2]] και [[id: σελ. 1–2]]
    const legacy = analise_parapompi(`[[${arxeioId}: σ. 2]]`);
    expect(legacy).toEqual({ arxeio_id: arxeioId, apo: 2, eos: 2 });
    const legacyRange = analise_parapompi(`[[${arxeioId}: σελ. 1–2]]`);
    expect(legacyRange).toEqual({ arxeio_id: arxeioId, apo: 1, eos: 2 });
  });

  it('η epikyrose_odigo ΑΠΟΡΡΙΠΤΕΙ οδηγό με 0 παραπομπές (χωρίς τεκμηρίωση)', () => {
    const arxeioId = 'a1b2c3d4';
    const noCitationsMd = [
      '## 🎯 Στόχοι\nΣτόχος χωρίς παραπομπή.',
      '## 👶 ELI5\nΑπλή εξήγηση.',
      '## 🔬 Θεωρία\nΘεωρία.',
      '## 🧪 Λυμένο παράδειγμα\nΔεν υπάρχει λυμένο παράδειγμα στο υλικό.',
      '## ⚠️ Παγίδες\nΠαγίδα.',
      '## 🔗 Συνδέσεις\nΣύνδεση.',
      '## ✅ Αυτοέλεγχος\nΕρώτηση 1; Απάντηση: «Κάτι.»',
    ].join('\n\n');

    const res = epikyrose_odigo(noCitationsMd, [{ arxeio_id: arxeioId, apo: 1, eos: 3 }]);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
    }
  });

  it('οδηγός σε profile-scoped vault και μη-PDF πηγή (.txt/.pptx) ανοίγει στο ProvoliPdf με καθαρή προβολή εξαγμένης σελίδας', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d08-viewer-'));
    tempDirs.push(dir);
    const rawStorage = new NodeFsApothiki(dir);
    const rawSecrets = new ApothikiMystikaPyli(rawStorage);
    const { session } = await createVault(rawStorage, 'master-pass-d08-test!');
    const periballon = ftiaxe_periballon({
      apothiki: session.storage,
      mystika: new EncryptedMystikaPyli(rawSecrets, session.dataKey),
      http: { aitima: async () => apotyxia('DIKTYO', 'offline') },
      llm: {
        montelo: 'local-test',
        parage_json: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
        parage_keimeno: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
      },
      rologi: { tora: () => new Date('2026-12-25T12:00:00Z') },
      katagrafi: new KatagrafiMnimis(),
    });

    const profilId = 'prof-d08';
    const fileId = 'slides-id-1';
    await session.storage.grapse_keimeno('rythmiseis.json', JSON.stringify({
      energoProfilId: profilId,
      baseUrl: 'https://uni.example',
      mathimataSynch: ['ALG101'],
    }));
    await session.storage.grapse_keimeno(`profila/${profilId}/mathimata.json`, JSON.stringify([
      { kodikos: 'ALG101', titlos: 'Αλγόριθμοι', url: 'https://uni.example/ALG101', epilegmeno: true },
    ]));
    await session.storage.grapse_keimeno(`profila/${profilId}/ALG101/.spoudes/eurethrio-arxeion.json`, JSON.stringify([
      {
        id: fileId,
        kodikos_mathimatos: 'ALG101',
        diadromi: 'dialexi1.txt',
        url: 'https://uni.example/dialexi1.txt',
        megethos: 50,
        imerominia: '2026-12-25',
        etag: null,
        sha256: 'abc',
        diplotypo_tou: null,
      },
    ]));
    await session.storage.grapse_dyadiko(
      `profila/${profilId}/ALG101/arxeia/dialexi1.txt`,
      new TextEncoder().encode('Περιεχόμενο σημειώσεων διαλέξεων.'),
    );
    await session.storage.grapse_keimeno(`profila/${profilId}/ALG101/.spoudes/keimeno/${fileId}.json`, JSON.stringify([
      { arxeio_id: fileId, arithmos: 1, keimeno: 'Διαφάνεια 1: Εισαγωγή στην Πολυπλοκότητα', lekseis: 5, xoris_keimeno: false },
      { arxeio_id: fileId, arithmos: 2, keimeno: 'Διαφάνεια 2: Ασυμπτωτικός Συμβολισμός Big-O', lekseis: 5, xoris_keimeno: false },
    ]));

    render(
      <ParoxosPeriballontos periballon={periballon}>
        <ParoxeApothekisis periballon={periballon} kodikosMathimatos="ALG101">
          <MemoryRouter initialEntries={[`/provoli/${fileId}/2`]}>
            <Routes>
              <Route path="/provoli/:arxeioId/:selida" element={<ProvoliPdf />} />
            </Routes>
          </MemoryRouter>
        </ParoxeApothekisis>
      </ParoxosPeriballontos>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Ασυμπτωτικός Συμβολισμός Big-O/)).toBeTruthy();
    });
    expect(screen.getByTestId('provoli-selida').textContent).toContain('2 από 2');
  });

  it('κατεστραμμένος/μη έγκυρος cached οδηγός δεν παγιδεύει την odigos_mathimatos — αναγεννάται καθαρά', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d08-regen-'));
    tempDirs.push(dir);
    const rawStorage = new NodeFsApothiki(dir);
    const id = 'doc-1';
    const xartis: XartisMathimatos = {
      kodikos_mathimatos: 'M1',
      ekdosi_prompt: 'v1',
      dimiourgithike: '2026-12-25',
      enotites: [{
        id: 'en-1',
        titlos: 'Ενότητα 1',
        piges: [{ arxeio_id: id, apo: 1, eos: 2 }],
        ennoies: ['Κόμβος'],
        proapaitoumenes: [],
        seira: 1,
        lepta_ektimisi: 20,
        apodosi_exetasis: null,
      }],
    };
    await rawStorage.grapse_keimeno('M1/.spoudes/xartis.json', JSON.stringify(xartis));
    const selides: Selida[] = [
      { arxeio_id: id, arithmos: 1, keimeno: 'Κείμενο σελίδας 1 με ορισμό κόμβου', lekseis: 6, xoris_keimeno: false },
    ];
    await rawStorage.grapse_keimeno(`M1/.spoudes/keimeno/${id}.json`, JSON.stringify(selides));
    // Γράφουμε ένα παλιό/χαλασμένο .md χωρίς τις 7 ενότητες αλλά με .meta.json που ταιριάζει το hash!
    await rawStorage.grapse_keimeno('M1/.spoudes/odigoi/en-1.md', 'Μόνο μισός οδηγός χωρίς ενότητες');
    const prompt = prompt_odigou({ enotita: xartis.enotites[0]!, selides });
    await rawStorage.grapse_keimeno('M1/.spoudes/odigoi/en-1.meta.json', JSON.stringify({
      enotita_id: 'en-1',
      parapompes: [],
      montelo: 'local-test',
      ekdosi_prompt: prompt.ekdosi_prompt,
      hash_eisodou: `${JSON.stringify(selides.map((s) => ({ arxeio_id: s.arxeio_id, arithmos: s.arithmos, keimeno: s.keimeno })), null, 2)}\n`,
      proeidopoiiseis: [],
    }));

    const validMd = [
      '## 🎯 Στόχοι', `Στόχος [[${id}:1]]`,
      '## 👶 ELI5', `Απλή εξήγηση [[${id}:1]]`,
      '## 🔬 Θεωρία', `Θεωρία [[${id}:1]]`,
      '## 🧪 Λυμένο παράδειγμα', `Παράδειγμα [[${id}:1]]`,
      '## ⚠️ Παγίδες', `Παγίδα [[${id}:1]]`,
      '## 🔗 Συνδέσεις', `Σύνδεση [[${id}:1]]`,
      '## ✅ Αυτοέλεγχος', `1. Τι είναι κόμβος; Απάντηση: «Βασικό στοιχείο.» [[${id}:1]]`,
    ].join('\n');

    let calls = 0;
    const res = await odigos_mathimatos({
      eclass: { syndesi: async () => ok(undefined), fere_mathimata: async () => ok([]), fere_dentro_arxeion: async () => ok([]) },
      apothiki: rawStorage,
      katevasma: { katevase: async () => apotyxia('DIKTYO', 'unused') },
      llm: {
        montelo: 'local-test',
        parage_json: async () => { calls += 1; return ok({ markdown: validMd, parapompes: [] } as never); },
        parage_keimeno: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
      },
      mystika: { pare: async () => null, vale: async () => undefined, svise: async () => undefined },
      rologi: { tora: () => new Date('2026-12-25T12:00:00Z') },
      katagrafi: new KatagrafiMnimis(),
      riza: '',
    }, 'M1', 'en-1');

    expect(res.ok).toBe(true);
    expect(calls).toBe(1);
    const loaded = await fortose_odigo_apo_apothiki(rawStorage, 'M1', 'en-1');
    expect(loaded.katastasi).toBe('etimo');
  });

  it('απορρίπτει οδηγό που αφήνει έστω μία από τις 7 ενότητες χωρίς παραπομπή (ενοποιημένο συμβόλαιο core/mobile - D08)', () => {
    const partialCitedMd = [
      '# Οδηγός',
      '## 🎯 Στόχοι',
      'Στόχος με παραπομπή [[f1:1]].',
      '## 👶 ELI5',
      'Απλή εξήγηση ΧΩΡΙΣ παραπομπή.',
      '## 🔬 Θεωρία',
      'Θεωρία [[f1:1]].',
      '## 🧪 Λυμένο παράδειγμα',
      'Παράδειγμα [[f1:1]].',
      '## ⚠️ Παγίδες',
      'Παγίδες [[f1:1]].',
      '## 🔗 Συνδέσεις',
      'Συνδέσεις [[f1:1]].',
      '## ✅ Αυτοέλεγχος',
      '- Ερώτηση: Τι; Απάντηση: «Αυτό» [[f1:1]].',
    ].join('\n');

    const coreValidation = epikyrose_odigo(partialCitedMd, [{ arxeio_id: 'f1', apo: 1, eos: 2 }]);
    expect(coreValidation.ok).toBe(false);
    expect(analise_odigo_md('en-1', partialCitedMd)).toBeNull();
  });
});
