// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apotyxia } from '@dps/core';
import { NodeFsApothiki } from '../../../../../packages/adapters-node/src/storage/fs-apothiki.js';
import { ApothikiMystikaPyli, EncryptedMystikaPyli, createVault } from '../../vault/vault.js';
import { ftiaxe_periballon } from '../../periballon/periballon.js';
import { ParoxosPeriballontos } from '../../periballon/provolos.js';
import { ParoxeApothekisis } from '../../apothiki/aperixirto.js';
import { fortose_proodho } from '../../apothiki/apothiki-ypiresies.js';
import { KatagrafiMnimis } from '../../periballon/katagrafi-mnimis.js';
import OdigosMeletis from './odigos.js';
import Mathimata from '../mathimata/mathimata.js';
import Simera from '../simera/simera.js';

const tempDirs: string[] = [];

async function makeIsolatedRuntime(nowIso = '2026-12-25T10:00:00Z') {
  const dir = mkdtempSync(join(tmpdir(), 'dps-d10-'));
  tempDirs.push(dir);
  const rawStorage = new NodeFsApothiki(dir);
  const rawSecrets = new ApothikiMystikaPyli(rawStorage);
  const { session } = await createVault(rawStorage, 'master-pass-d10-test!');
  return ftiaxe_periballon({
    apothiki: session.storage,
    mystika: new EncryptedMystikaPyli(rawSecrets, session.dataKey),
    http: { aitima: async () => apotyxia('DIKTYO', 'offline') },
    llm: {
      montelo: 'local-test',
      parage_json: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
      parage_keimeno: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
    },
    rologi: { tora: () => new Date(nowIso) },
    katagrafi: new KatagrafiMnimis(),
  });
}

afterEach(() => {
  cleanup();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D10 — μηδέν hardcoded εκπαιδευτικά placeholders & πραγματική αποθήκευση προόδου', () => {
  it('ο Οδηγός παράγει ερωτήσεις εξέτασης, μνημονικά και P2P κάρτες ΑΠΟΚΛΕΙΣΤΙΚΑ από τον πραγματικό οδηγό και αποθηκεύει αποτελέσματα στο vault', async () => {
    const periballon = await makeIsolatedRuntime();
    await periballon.apothiki.grapse_keimeno('rythmiseis.json', JSON.stringify({
      baseUrl: 'https://uni.example',
      mathimataSynch: ['BIO101'],
      onomaMontelou: 'llama3.2',
      paroxosLlm: 'ollama',
    }));
    await periballon.apothiki.grapse_keimeno('mathimata.json', JSON.stringify([
      { kodikos: 'BIO101', titlos: 'Κυτταρική Βιολογία', url: 'https://uni.example/BIO101', epilegmeno: true },
    ]));
    await periballon.apothiki.grapse_keimeno('BIO101/.spoudes/xartis.json', JSON.stringify({
      kodikos_mathimatos: 'BIO101',
      ekdosi_prompt: 'v1',
      dimiourgithike: '2026-12-25',
      enotites: [{
        id: 'en-mito',
        titlos: 'Μιτοχόνδρια',
        piges: [{ arxeio_id: 'bio1', apo: 1, eos: 2 }],
        ennoies: ['ΑΤΡ', 'Μιτοχόνδριο', 'Κυτταρική Αναπνοή'],
        proapaitoumenes: [],
        seira: 1,
        lepta_ektimisi: 25,
        apodosi_exetasis: null,
      }],
    }));
    await periballon.apothiki.grapse_keimeno('BIO101/.spoudes/odigoi/en-mito.md', [
      '# Μιτοχόνδρια',
      '## 🎯 Στόχοι', 'Κατανόηση παραγωγής ενέργειας ATP. [[bio1:1]]',
      '## 👶 ELI5', 'Το μιτοχόνδριο είναι το εργοστάσιο ενέργειας του κυττάρου. [[bio1:1]]',
      '## 🔬 Θεωρία', 'Η οξειδωτική φωσφορυλίωση παράγει ATP στην εσωτερική μεμβράνη. [[bio1:2]]',
      '## 🧪 Λυμένο παράδειγμα', 'Από ένα μόριο γλυκόζης παράγονται περίπου 30-32 ATP. [[bio1:2]]',
      '## ⚠️ Παγίδες', 'Μην συγχέεις τη γλυκόλυση (κυτταρόπλασμα) με τον κύκλο του Krebs. [[bio1:2]]',
      '## 🔗 Συνδέσεις', 'Συνδέεται με τον μεταβολισμό υδατανθράκων. [[bio1:1]]',
      '## ✅ Αυτοέλεγχος',
      '1. Πού παράγεται το μεγαλύτερο μέρος του ATP; Απάντηση: «Στα μιτοχόνδρια.» [[bio1:2]]',
      '2. Πού γίνεται η γλυκόλυση; Απάντηση: «Στο κυτταρόπλασμα.» [[bio1:2]]',
      '3. Ποιος κύκλος λαμβάνει χώρα στη μήτρα του μιτοχονδρίου; Απάντηση: «Ο κύκλος του Krebs.» [[bio1:2]]',
    ].join('\n'));

    render(
      <ParoxosPeriballontos periballon={periballon}>
        <ParoxeApothekisis periballon={periballon} kodikosMathimatos="BIO101">
          <MemoryRouter initialEntries={['/odigos/en-mito']}>
            <Routes>
              <Route path="/odigos/:enotitaId" element={<OdigosMeletis />} />
            </Routes>
          </MemoryRouter>
        </ParoxeApothekisis>
      </ParoxosPeriballontos>,
    );

    await waitFor(() => expect(screen.getByText(/Κατανόηση παραγωγής ενέργειας ATP/)).toBeTruthy());

    // 1. Προσομοίωση Εξέτασης: ΠΡΕΠΕΙ να έχει τις πραγματικές ερωτήσεις Βιολογίας, ΟΧΙ CS-101 placeholder!
    fireEvent.click(screen.getByTestId('odigos-tool-exam'));
    expect(screen.queryByText(/CS-101/)).toBeNull();
    fireEvent.click(screen.getByTestId('odigos-start-mock-exam'));
    expect(screen.getAllByText(/Πού παράγεται το μεγαλύτερο μέρος του ATP/).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/Ποιος είναι ο βασικός στόχος της ενότητας/)).toBeNull();

    // Υποβολή εξέτασης: επιλέγουμε 1 σωστή απάντηση και υποβάλλουμε → αποθήκευση στο Leitner / proodhos.json
    const radios = screen.getAllByTestId('exetasi-epilogi');
    const correctRadio = radios.find((r) => (r as HTMLInputElement).value.includes('Στα μιτοχόνδρια'));
    expect(correctRadio).toBeDefined();
    fireEvent.click(correctRadio!);
    fireEvent.click(screen.getByTestId('exetasi-ypovoli'));

    await waitFor(async () => {
      const saved = await fortose_proodho(periballon.apothiki, 'BIO101');
      expect((saved.katastasiMathisis ?? []).length).toBeGreaterThan(0);
    });

    // 2. Μνημονικά: ΠΡΕΠΕΙ να περιέχουν τις πραγματικές έννοιες του χάρτη (ΑΤΡ, Μιτοχόνδριο), ΟΧΙ Ορισμός/Ιδιότητες/Εφαρμογές
    fireEvent.click(screen.getByTestId('odigos-tool-mnemonika'));
    const termsInput = screen.getByTestId('mnemonika-input-oroi') as HTMLTextAreaElement;
    expect(termsInput.value).toContain('ΑΤΡ');
    expect(termsInput.value).not.toContain('Ιδιότητες');

    // 3. P2P Deck: ΠΡΕΠΕΙ να έχει τις 3 πραγματικές κάρτες του οδηγού, ΟΧΙ 1 static placeholder κάρτα
    fireEvent.click(screen.getByTestId('odigos-tool-p2p'));
    expect(screen.getByText('3 κάρτες')).toBeTruthy();
  });

  it('η Φωνητική Εξέταση στα Μαθήματα ΔΕΝ εμφανίζει hardcoded ερώτηση δυαδικής αναζήτησης όταν δεν υπάρχει οδηγός', async () => {
    const periballon = await makeIsolatedRuntime();
    await periballon.apothiki.grapse_keimeno('mathimata.json', JSON.stringify([
      { kodikos: 'HIST101', titlos: 'Νεότερη Ιστορία', url: 'https://uni.example/HIST101', epilegmeno: true },
    ]));

    render(
      <ParoxosPeriballontos periballon={periballon}>
        <ParoxeApothekisis periballon={periballon} kodikosMathimatos="HIST101">
          <MemoryRouter initialEntries={['/mathimata']}>
            <Mathimata />
          </MemoryRouter>
        </ParoxeApothekisis>
      </ParoxosPeriballontos>,
    );

    await waitFor(() => expect(screen.getByText('Νεότερη Ιστορία')).toBeTruthy());
    fireEvent.click(screen.getByTestId('mathimata-toggle-voice-btn'));

    expect(screen.queryByText(/δυαδικής αναζήτησης/i)).toBeNull();
    expect(screen.getByText(/Δεν υπάρχουν ακόμη ερωτήσεις/i)).toBeTruthy();
  });

  it('το Streak Freeze Token στην οθόνη Σήμερα αποθηκεύεται πραγματικά στο proodhos.json και επιβιώνει μετά από reload', async () => {
    const periballon = await makeIsolatedRuntime('2026-12-25T10:00:00Z');
    await periballon.apothiki.grapse_keimeno('mathimata.json', JSON.stringify([
      { kodikos: 'CS101', titlos: 'Εισαγωγή', url: 'https://uni.example/CS101', epilegmeno: true },
    ]));
    await periballon.apothiki.grapse_keimeno('CS101/proodhos.json', JSON.stringify({
      aristeiesEnotiton: [],
      checkins: [{ enotita_id: 'en-1', imerominia: '2026-12-24', pragmatika_lepta: 30, oloklirothike: false }],
    }));

    render(
      <ParoxosPeriballontos periballon={periballon}>
        <ParoxeApothekisis periballon={periballon} kodikosMathimatos="CS101">
          <MemoryRouter initialEntries={['/simera']}>
            <Simera />
          </MemoryRouter>
        </ParoxeApothekisis>
      </ParoxosPeriballontos>,
    );

    await waitFor(() => expect(screen.getByTestId('simera-streak-freeze-btn')).toBeTruthy());
    fireEvent.click(screen.getByTestId('simera-streak-freeze-btn'));
    expect(screen.getByTestId('streak-freeze-tokens-count').textContent).toContain('2');

    fireEvent.click(screen.getByTestId('streak-freeze-use-token'));

    await waitFor(async () => {
      const saved = await fortose_proodho(periballon.apothiki, 'CS101');
      expect((saved.pagomenesImerominies ?? []).length).toBe(1);
    });
  });
});
