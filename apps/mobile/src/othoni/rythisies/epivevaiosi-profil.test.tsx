// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { apotyxia } from '@dps/core';
import { FakeMystika, MnimiApothiki } from '@dps/core/testing';
import { ftiaxe_periballon_test } from '../../../test-fixtures/ftiaxe-test-periballon.js';
import { ParoxeApothekisis, enimerose_rytheseis } from '../../apothiki/index.js';
import { ParoxosPeriballontos } from '../../periballon/provolos.js';
import { epalitheuse_desmeusi_lms, epivevaiose_energo_profil, metavasi_palaiou_vault_se_profil, pare_energo_profil } from '../../ypiresies/profil.js';
import { EpivevaiosiProfil } from './epivevaiosi-profil.js';

/** Παλιό vault όπως το άφηνε η προηγούμενη έκδοση: μαθήματα στο root, χωρίς `profila.json`. */
async function palio_vault(baseUrl: string): Promise<MnimiApothiki> {
  const apothiki = new MnimiApothiki();
  await apothiki.grapse_keimeno('mathimata.json', JSON.stringify([{ kodikos: 'CS101', titlos: 'Δομές Δεδομένων' }]));
  await enimerose_rytheseis(apothiki, { baseUrl });
  await metavasi_palaiou_vault_se_profil(apothiki, new FakeMystika());
  return apothiki;
}

function deixe(apothiki: MnimiApothiki) {
  render(
    <MemoryRouter>
      <ParoxosPeriballontos periballon={ftiaxe_periballon_test({ apothiki })}>
        <ParoxeApothekisis><EpivevaiosiProfil /></ParoxeApothekisis>
      </ParoxosPeriballontos>
    </MemoryRouter>,
  );
}

describe('Επιβεβαίωση αμφίβολου παλιού προφίλ', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('«Ναι» κρατά το LMS, κλείνει την εκκρεμότητα και δεν πειράζει τα μαθήματα', async () => {
    const apothiki = await palio_vault('https://eclass.example.gr');
    const prin = await apothiki.diavase_keimeno('mathimata.json');
    deixe(apothiki);

    expect(await screen.findByText(/Πιθανότατα ανήκουν στο https:\/\/eclass\.example\.gr/)).toBeTruthy();
    fireEvent.click(screen.getByText('Ναι, είναι από εκεί'));

    await waitFor(() => expect(screen.queryByTestId('epivevaiosi-profil')).toBeNull());
    expect(await pare_energo_profil(apothiki)).toMatchObject({ xreiazetaiEpivevaiosi: false, origin: 'https://eclass.example.gr' });
    expect(await apothiki.diavase_keimeno('mathimata.json')).toEqual(prin);
  });

  it('«Μόνο στη συσκευή» αποσυνδέει το προφίλ από κάθε διεύθυνση', async () => {
    const apothiki = await palio_vault('https://eclass.example.gr');
    deixe(apothiki);

    fireEvent.click(await screen.findByText('Κράτησέ τα μόνο στη συσκευή'));

    await waitFor(async () => expect((await pare_energo_profil(apothiki))?.connector).toBe('offline'));
    const profil = await pare_energo_profil(apothiki);
    expect(profil).toMatchObject({ id: 'legacy-root', baseUrl: '', xreiazetaiEpivevaiosi: false });
    expect(epalitheuse_desmeusi_lms(profil!, 'https://eclass.example.gr').ok).toBe(false);
  });

  it('χωρίς γνωστή διεύθυνση δεν προσφέρεται επιβεβαίωση LMS', async () => {
    deixe(await palio_vault(''));

    expect(await screen.findByTestId('epivevaiosi-profil')).toBeTruthy();
    expect(screen.queryByText('Ναι, είναι από εκεί')).toBeNull();
    expect(screen.getByText('Σύνδεση με το ίδρυμά μου').getAttribute('href')).toBe('/proedri');
  });

  it('χωρίς διεύθυνση, το «ανήκει στο LMS» απορρίπτεται και το προφίλ μένει αμφίβολο', async () => {
    const apothiki = await palio_vault('');
    const prin = await apothiki.diavase_keimeno('profila.json');

    const res = await epivevaiose_energo_profil(apothiki, 'anikei');

    expect(res).toMatchObject({ ok: false, sfalma: { kodikos: 'MI_EGKYRO_SXIMA' } });
    expect(await apothiki.diavase_keimeno('profila.json')).toEqual(prin);
    expect((await pare_energo_profil(apothiki))?.xreiazetaiEpivevaiosi).toBe(true);
  });

  it('αποτυχία εγγραφής φαίνεται και η ερώτηση παραμένει', async () => {
    const apothiki = await palio_vault('https://eclass.example.gr');
    deixe(apothiki);
    const nai = await screen.findByText('Ναι, είναι από εκεί');
    vi.spyOn(apothiki, 'grapse_keimeno').mockResolvedValue(apotyxia('AGNOSTO', 'Ο δίσκος είναι γεμάτος.'));

    fireEvent.click(nai);

    expect((await screen.findByRole('alert')).textContent).toBe('Ο δίσκος είναι γεμάτος.');
    expect(screen.getByTestId('epivevaiosi-profil')).toBeTruthy();
  });

  it('δεν εμφανίζεται σε κανονικό προφίλ', async () => {
    const apothiki = new MnimiApothiki();
    const mystika = new FakeMystika();
    await mystika.vale('eclass_base_url', 'https://eclass.example.gr');
    await mystika.vale('eclass_onoma_xristi', 'synthetikos');
    await metavasi_palaiou_vault_se_profil(apothiki, mystika);
    deixe(apothiki);

    await new Promise((r) => setTimeout(r, 50));
    expect((await pare_energo_profil(apothiki))?.xreiazetaiEpivevaiosi).toBe(false);
    expect(screen.queryByTestId('epivevaiosi-profil')).toBeNull();
  });
});
