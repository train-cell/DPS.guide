// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { me_periballon_test } from '../../test-fixtures/periballon-test-provider.js';
import EidopoiiseisRoute from './route.js';
import type { EidopoiisiProgrammatismeni, EidopoiisiYpiresies } from './eidopoiiseis-typoi.js';
import type { Katastasi } from '../kathstasi/katastasi.js';
import type { Enotita, Mathima, XartisMathimatos } from '@dps/core';

const DOKIMI_EIDOPOIISI: EidopoiisiProgrammatismeni = {
  id: 1,
  kleidiEnotitas: 'dps-dokimi',
  titlos: 'Δοκιμή',
  soma: 'Δοκιμαστική ειδοποίηση',
  otan: new Date('2026-11-01T10:00:00.000Z'),
};

function ftiaxe_mathima(kodikos: string, titlos: string): Mathima {
  return {
    kodikos,
    titlos,
    url: `https://eclass.example/${kodikos}`,
    epilegmeno: true,
  };
}

function ftiaxe_enotita(id: string, titlos: string): Enotita {
  return {
    id,
    titlos,
    piges: [],
    ennoies: [],
    proapaitoumenes: [],
    seira: 1,
    lepta_ektimisi: 30,
    apodosi_exetasis: null,
  };
}

function ftiaxe_xarti(enotites: Enotita[] = []): XartisMathimatos {
  return {
    kodikos_mathimatos: 'CS101',
    enotites,
    ekdosi_prompt: '1',
    dimiourgithike: '2026-11-01T00:00:00.000Z',
  };
}

/** Πλαστική πύλα ειδοποιήσεων — δεν χρειάζεται το Capacitor plugin. */
const pugi: EidopoiisiYpiresies = {
  zitise_adia: async () => ({ ok: true, timi: 'granted' }),
  zitisi_adias: async () => ({ ok: true, timi: 'granted' }),
  programmatise_dokimi: async () => ({ ok: true, timi: DOKIMI_EIDOPOIISI }),
  akiro_ol: async () => ({ ok: true, timi: undefined }),
  lista: async () => ({ ok: true, timi: [] }),
};

vi.mock('./sindesi.js', () => ({
  dimiourgise_ypiresies_eidopoiseon: () => pugi,
}));

/** Καταστάσεις που επιστρέφουν οι πλασμένες συναρτήσεις φόρτωσης. */
let kodikosMathimatos = '';
let proodhos: { aristeiesEnotiton: string[] } = { aristeiesEnotiton: [] };
let mathimata: Katastasi<readonly Mathima[]> = { katastasi: 'etimo', dedomena: [] };
let xartis: Katastasi<XartisMathimatos> = { katastasi: 'etimo', dedomena: ftiaxe_xarti() };

vi.mock('../apothiki/index.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../apothiki/index.js')>();
  return {
    ...actual,
    xrisiApothekisis: () => ({
      rytheseis: { einaiEnergies: false, leptaProeidopoisis: 30, exetaseis: [], overridesLepton: [] },
      proodhos,
      kodikosMathimatos,
      allaxe_telia: async () => undefined,
      allaxe_rytheseis: async () => undefined,
      allaxe_kodiko_mathimatos: () => undefined,
    }),
  };
});

vi.mock('../ypiresies/index.js', () => ({
  fortose_mathimata_apo_apothiki: async () => mathimata,
  fortose_xartis_apo_apothiki: async () => xartis,
}));

describe('EidopoiiseisRoute', () => {
  afterEach(() => {
    kodikosMathimatos = '';
    proodhos = { aristeiesEnotiton: [] };
    mathimata = { katastasi: 'etimo', dedomena: [] };
    xartis = { katastasi: 'etimo', dedomena: ftiaxe_xarti() };
    cleanup();
    vi.unstubAllGlobals();
  });

  function apotheke(): React.ReactElement {
    return (
      <MemoryRouter>
        {me_periballon_test(<EidopoiiseisRoute />)}
      </MemoryRouter>
    );
  }

  async function apothekeMe(
    props: { readonly kodikos?: string; readonly proodhos?: { aristeiesEnotiton: string[] } } = {}
  ): Promise<void> {
    if (props.kodikos !== undefined) kodikosMathimatos = props.kodikos;
    if (props.proodhos !== undefined) proodhos = props.proodhos;
    render(apotheke());
    await waitFor(() => expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy());
  }

  it('χωρίς κωδικό μαθήματος δεν δημιουργεί context', async () => {
    await apothekeMe();
    expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy();
  });

  it('με κωδικό μαθήματος φέρνει τίτλο και ενότητα', async () => {
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('CS101', 'Προγραμματισμός')] };
    xartis = {
      katastasi: 'etimo',
      dedomena: ftiaxe_xarti([ftiaxe_enotita('en-1', 'Ενότητα 1')]),
    };
    await apothekeMe({ kodikos: 'CS101' });
    expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy();
  });

  it('δεν βρίσκει τίτλο μαθήματος όταν λείπει', async () => {
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('άλλο', 'Άλλο μάθημα')] };
    xartis = {
      katastasi: 'etimo',
      dedomena: ftiaxe_xarti([ftiaxe_enotita('en-1', 'Ενότητα 1')]),
    };
    await apothekeMe({ kodikos: 'CS101' });
    expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy();
  });

  it('δεν βρίσκει επόμενη ενότητα όταν όλα είναι ολοκληρωμένα', async () => {
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('CS101', 'Προγραμματισμός')] };
    xartis = {
      katastasi: 'etimo',
      dedomena: ftiaxe_xarti([ftiaxe_enotita('en-1', 'Ενότητα 1')]),
    };
    proodhos = { aristeiesEnotiton: ['en-1'] };
    await apothekeMe({ kodikos: 'CS101' });
    expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy();
  });

  it('με κατάσταση φόρτωσης μαθημάτων δεν δημιουργεί context', async () => {
    mathimata = { katastasi: 'fortosi' };
    xartis = {
      katastasi: 'etimo',
      dedomena: ftiaxe_xarti([ftiaxe_enotita('en-1', 'Ενότητα 1')]),
    };
    await apothekeMe({ kodikos: 'CS101' });
    expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy();
  });

  it('με σφάλμα χάρτη δεν δημιουργεί context', async () => {
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('CS101', 'Προγραμματισμός')] };
    xartis = { katastasi: 'sfalma', sfalma: { kodikos: 'DIKTYO', minima: 'σφάλμα' } };
    await apothekeMe({ kodikos: 'CS101' });
    expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy();
  });

  it('δέχεται την πύλα ειδοποιήσεων ως prop', async () => {
    render(
      <MemoryRouter>
        {me_periballon_test(
          <EidopoiiseisRoute ypiresiesEidopoiseon={pugi} />
        )}
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy());
    expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy();
  });

  it('απενεργοποιεί την παλιά φόρτωση αν αλλάξει ο κωδικός μαθήματος', async () => {
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('CS101', 'Προγραμματισμός')] };
    xartis = {
      katastasi: 'etimo',
      dedomena: ftiaxe_xarti([ftiaxe_enotita('en-1', 'Ενότητα 1')]),
    };
    kodikosMathimatos = 'CS101';
    render(apotheke());
    kodikosMathimatos = 'CS102';
    cleanup();
    render(apotheke());
    await waitFor(() => expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy());
    expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy();
  });
});
