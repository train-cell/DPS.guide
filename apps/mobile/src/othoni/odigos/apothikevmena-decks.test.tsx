// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { apotyxia, exagwgi_kryptografimenou_paketou, type PaketoKartonPayload } from '@dps/core';
import { MnimiApothiki } from '@dps/core/testing';
import { ftiaxe_periballon_test } from '../../../test-fixtures/ftiaxe-test-periballon.js';
import { ParoxeApothekisis, enimerose_rytheseis, fortose_proodho } from '../../apothiki/index.js';
import { ParoxosPeriballontos } from '../../periballon/provolos.js';
import OdigosMeletis from './odigos.js';
import { ApothikevmenaDecks, diadromi_deck, fortose_decks } from './apothikevmena-decks.js';

const PROFIL = 'p_synthetiko';
const paketo = (id: string, titlos: string): PaketoKartonPayload => ({
  id,
  titlos,
  dimiourgithike: '2026-12-25T10:00:00.000Z',
  kartes: [
    { erwtisi: 'Τι είναι στοίβα;', apantisi: 'Δομή LIFO.', ennoia: 'Στοίβα' },
    { erwtisi: 'Τι είναι ουρά;', apantisi: 'Δομή FIFO.' },
  ],
});

function deixe(apothiki: MnimiApothiki) {
  const periballon = ftiaxe_periballon_test({ apothiki });
  render(
    <ParoxosPeriballontos periballon={periballon}>
      <ParoxeApothekisis kodikosMathimatos="CS101">
        <ApothikevmenaDecks kodikosMathimatos="CS101" profilId={PROFIL} ekdosi={0} />
      </ParoxeApothekisis>
    </ParoxosPeriballontos>,
  );
}

describe('Αποθηκευμένα πακέτα καρτών', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('πακέτο που εισάγεται από τον οδηγό εμφανίζεται αμέσως και υπάρχει και μετά από νέο άνοιγμα', async () => {
    const apothiki = new MnimiApothiki();
    await enimerose_rytheseis(apothiki, { energoProfilId: PROFIL });
    const periballon = ftiaxe_periballon_test({ apothiki });
    const othoni = () => render(
      <ParoxosPeriballontos periballon={periballon}>
        <ParoxeApothekisis kodikosMathimatos="CS101">
          <MemoryRouter initialEntries={['/odigos/en-1']}>
            <Routes><Route path="/odigos/:enotitaId" element={<OdigosMeletis />} /></Routes>
          </MemoryRouter>
        </ParoxeApothekisis>
      </ParoxosPeriballontos>,
    );
    othoni();
    fireEvent.click(await screen.findByTestId('odigos-tool-p2p'));
    expect(await screen.findByText('Δεν έχεις εισαγάγει ακόμη πακέτο καρτών σε αυτό το μάθημα.')).toBeTruthy();

    const payload = await exagwgi_kryptografimenou_paketou(paketo('deck-1', 'Δομές Δεδομένων'), 'koino-kleidi');
    fireEvent.change(screen.getByTestId('antallagi-import-input'), { target: { value: payload } });
    fireEvent.change(screen.getByTestId('antallagi-import-key-input'), { target: { value: 'koino-kleidi' } });
    fireEvent.click(screen.getByTestId('antallagi-import-btn'));

    expect((await screen.findByTestId('odigos-deck')).textContent).toBe('Δομές Δεδομένων · 2 κάρτες');
    expect(await apothiki.yparxei(diadromi_deck('CS101', 'deck-1', PROFIL))).toBe(true);

    cleanup();
    othoni();
    fireEvent.click(await screen.findByTestId('odigos-tool-p2p'));
    expect((await screen.findByTestId('odigos-deck')).textContent).toBe('Δομές Δεδομένων · 2 κάρτες');
  });

  it('η απάντηση σε κάρτα γράφεται στο Leitner του σωστού μαθήματος και προφίλ', async () => {
    const apothiki = new MnimiApothiki();
    await enimerose_rytheseis(apothiki, { energoProfilId: PROFIL });
    await apothiki.grapse_keimeno(diadromi_deck('CS101', 'd', PROFIL), JSON.stringify(paketo('d', 'Δομές')));
    deixe(apothiki);

    fireEvent.click(await screen.findByTestId('odigos-deck'));
    fireEvent.click(screen.getAllByText('Το ήξερα')[0]!);

    expect(await screen.findByText('Κουτί 2')).toBeTruthy();
    const proodhos = await fortose_proodho(apothiki, 'CS101', PROFIL);
    expect(proodhos.katastasiMathisis).toEqual([expect.objectContaining({ ennoia: 'Στοίβα', kouti: 2 })]);
    expect(await apothiki.yparxei('CS101/proodhos.json')).toBe(false);
  });

  it('αποτυχία αποθήκευσης φαίνεται και το κουτί δεν αλλάζει', async () => {
    const apothiki = new MnimiApothiki();
    await apothiki.grapse_keimeno(diadromi_deck('CS101', 'd', PROFIL), JSON.stringify(paketo('d', 'Δομές')));
    deixe(apothiki);
    fireEvent.click(await screen.findByTestId('odigos-deck'));
    vi.spyOn(apothiki, 'grapse_keimeno').mockResolvedValue(apotyxia('AGNOSTO', 'Ο δίσκος είναι γεμάτος.'));

    fireEvent.click(screen.getAllByText('Το ήξερα')[0]!);

    expect((await screen.findByRole('alert')).textContent).toContain('Ο δίσκος είναι γεμάτος.');
    expect(screen.queryByText('Κουτί 2')).toBeNull();
  });

  it('χαλασμένο πακέτο δηλώνεται, δεν διαγράφεται και δεν κρύβει τα υπόλοιπα', async () => {
    const apothiki = new MnimiApothiki();
    await apothiki.grapse_keimeno(diadromi_deck('CS101', 'kalo', PROFIL), JSON.stringify(paketo('kalo', 'Καλό')));
    await apothiki.grapse_keimeno(diadromi_deck('CS101', 'xalasmeno', PROFIL), '{"id":"x"');
    deixe(apothiki);

    expect((await screen.findByRole('alert')).textContent).toContain('1 αποθηκευμένο πακέτο δεν διαβάζεται.');
    expect(screen.getAllByTestId('odigos-deck')).toHaveLength(1);
    expect(await apothiki.yparxei(diadromi_deck('CS101', 'xalasmeno', PROFIL))).toBe(true);
  });

  it('ελληνικά αναγνωριστικά δεν συγκρούονται και πακέτα παλαιότερης ονοματοδοσίας διαβάζονται', async () => {
    expect(diadromi_deck('CS101', 'Δομές')).not.toBe(diadromi_deck('CS101', 'Λογική'));
    const apothiki = new MnimiApothiki();
    await apothiki.grapse_keimeno('CS101/.spoudes/decks/deck-CS101-en.1.json', JSON.stringify(paketo('deck-CS101-en.1', 'Παλιό')));
    await waitFor(async () => expect((await fortose_decks(apothiki, 'CS101')).paketa.map((p) => p.paketo.titlos)).toEqual(['Παλιό']));
  });
});
