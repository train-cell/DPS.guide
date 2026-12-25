// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { me_periballon_test } from '../../test-fixtures/periballon-test-provider.js';
import { ftiaxe_periballon_test } from '../../test-fixtures/ftiaxe-test-periballon.js';
import EidopoiiseisRoute from './route.js';
import type { EidopoiisiProgrammatismeni, EidopoiisiYpiresies } from './eidopoiiseis-typoi.js';
import type { Katastasi } from '../kathstasi/katastasi.js';
import type { Enotita, Mathima, XartisMathimatos } from '@dps/core';
import type { PylesPeriballontos } from '../periballon/periballon.js';

const DOKIMI_EIDOPOIISI: EidopoiisiProgrammatismeni = {
  id: 1,
  kleidiEnotitas: 'dps-dokimi',
  titlos: 'Δοκιμή',
  soma: 'Δοκιμαστική ειδοποίηση',
  otan: new Date('2026-11-01T10:00:00.000Z'),
};

/** Κείμενο της οθόνης όταν δεν υπάρχει context μαθήματος. */
const KEIMENO_GENIKO = 'Ενεργοποίηση των τοπικών ειδοποιήσεων.';
/** Κείμενο της οθόνης όταν υπάρχει context: τίτλος μαθήματος και επόμενη ενότητα. */
const KEIMENO_MATHIMATOS = 'Ενεργοποίηση για «Προγραμματισμός · Ενότητα 1».';
/** Μήνυμα όταν το πλάνο δεν έχει μελλοντικές συνεδρίες. */
const KEIMENO_KENO_PLANOU = 'Δεν υπάρχουν μελλοντικές συνεδρίες στο πρόγραμμα για υπενθύμιση.';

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

/**
 * Πύλη με spies: καταγράφει τι ζητά η οθόνη από την πλατφόρμα ειδοποιήσεων
 * και τι της απαντά η πλατφόρμα.
 */
function ftiaxe_pili_me_spy() {
  const zitise_adia = vi.fn<EidopoiisiYpiresies['zitise_adia']>(async () => ({ ok: true, timi: 'granted' }));
  const zitisi_adias = vi.fn<EidopoiisiYpiresies['zitisi_adias']>(async () => ({ ok: true, timi: 'granted' }));
  const programmatise_dokimi = vi.fn<EidopoiisiYpiresies['programmatise_dokimi']>(async () => ({ ok: true, timi: DOKIMI_EIDOPOIISI }));
  const programmatise_planou = vi.fn<NonNullable<EidopoiisiYpiresies['programmatise_planou']>>(async () => ({ ok: true, timi: [] }));
  const akiro_ol = vi.fn<EidopoiisiYpiresies['akiro_ol']>(async () => ({ ok: true, timi: undefined }));
  const lista = vi.fn<EidopoiisiYpiresies['lista']>(async () => ({ ok: true, timi: [] }));
  return {
    pili: { zitise_adia, zitisi_adias, programmatise_dokimi, programmatise_planou, akiro_ol, lista },
    zitise_adia,
    zitisi_adias,
    programmatise_dokimi,
    programmatise_planou,
  };
}

/** Καταστάσεις που επιστρέφουν οι πλασμένες συναρτήσεις φόρτωσης. */
let kodikosMathimatos = '';
let proodhos: { aristeiesEnotiton: string[] } = { aristeiesEnotiton: [] };
let mathimata: Katastasi<readonly Mathima[]> = { katastasi: 'etimo', dedomena: [] };
let xartis: Katastasi<XartisMathimatos> = { katastasi: 'etimo', dedomena: ftiaxe_xarti() };

/** Ρυθμίσεις σταθερής ταυτότητας: η οθόνη ξαναδιαβάζει τα ίδια αντικείμενα σε κάθε render. */
const rytheseisDokimis = { einaiEnergies: false, leptaProeidopoisis: 30, exetaseis: [], overridesLepton: [] };

const fortose = vi.hoisted(() => ({ mathimata: vi.fn(), xartis: vi.fn() }));

vi.mock('./sindesi.js', () => ({
  dimiourgise_ypiresies_eidopoiseon: () => pugi,
}));

vi.mock('../apothiki/index.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../apothiki/index.js')>();
  return {
    ...actual,
    xrisiApothekisis: () => ({
      rytheseis: rytheseisDokimis,
      proodhos,
      kodikosMathimatos,
      allaxe_telia: async () => undefined,
      allaxe_rytheseis: async () => undefined,
      allaxe_kodiko_mathimatos: () => undefined,
    }),
  };
});

vi.mock('../ypiresies/index.js', () => ({
  fortose_mathimata_apo_apothiki: fortose.mathimata,
  fortose_xartis_apo_apothiki: fortose.xartis,
}));

/** Αφήνει να τρέξει η ασύγχρονη φόρτωση του route (φόρτωση μαθημάτων, χάρτη, πλάνου). */
async function aposiopise(): Promise<void> {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

describe('EidopoiiseisRoute', () => {
  beforeEach(() => {
    fortose.mathimata.mockImplementation(async () => mathimata);
    fortose.xartis.mockImplementation(async () => xartis);
  });

  afterEach(() => {
    kodikosMathimatos = '';
    proodhos = { aristeiesEnotiton: [] };
    mathimata = { katastasi: 'etimo', dedomena: [] };
    xartis = { katastasi: 'etimo', dedomena: ftiaxe_xarti() };
    fortose.mathimata.mockClear();
    fortose.xartis.mockClear();
    cleanup();
    vi.unstubAllGlobals();
  });

  function apotheke(ypiresies?: EidopoiisiYpiresies, periballon?: Parameters<typeof me_periballon_test>[1]): React.ReactElement {
    return (
      <MemoryRouter>
        {me_periballon_test(<EidopoiiseisRoute ypiresiesEidopoiseon={ypiresies} />, periballon)}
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
    // Χωρίς κωδικό δεν φορτώνεται χάρτης μαθήματος, ούτε context.
    await aposiopise();
    expect(fortose.xartis).not.toHaveBeenCalled();
    expect(screen.getByText(KEIMENO_GENIKO)).toBeTruthy();
    expect(screen.queryByText(/Ενεργοποίηση για «/)).toBeNull();
  });

  it('με κωδικό μαθήματος φέρνει τίτλο και ενότητα', async () => {
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('CS101', 'Προγραμματισμός')] };
    xartis = {
      katastasi: 'etimo',
      dedomena: ftiaxe_xarti([ftiaxe_enotita('en-1', 'Ενότητα 1')]),
    };
    await apothekeMe({ kodikos: 'CS101' });
    await waitFor(() => expect(screen.getByText(KEIMENO_MATHIMATOS)).toBeTruthy());
    expect(fortose.xartis).toHaveBeenCalledWith(expect.anything(), 'CS101', undefined);
  });

  it('δεν βρίσκει τίτλο μαθήματος όταν λείπει', async () => {
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('άλλο', 'Άλλο μάθημα')] };
    xartis = {
      katastasi: 'etimo',
      dedomena: ftiaxe_xarti([ftiaxe_enotita('en-1', 'Ενότητα 1')]),
    };
    await apothekeMe({ kodikos: 'CS101' });
    // Η χαρτογράφηση του CS101 ολοκληρώνεται (ο χάρτης φορτώθηκε), αλλά δεν υπάρχει τίτλος.
    await waitFor(() => expect(fortose.xartis).toHaveBeenCalledWith(expect.anything(), 'CS101', undefined));
    await aposiopise();
    expect(screen.getByText(KEIMENO_GENIKO)).toBeTruthy();
    expect(screen.queryByText(/Ενεργοποίηση για «/)).toBeNull();
  });

  it('δεν βρίσκει επόμενη ενότητα όταν όλα είναι ολοκληρωμένα', async () => {
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('CS101', 'Προγραμματισμός')] };
    xartis = {
      katastasi: 'etimo',
      dedomena: ftiaxe_xarti([ftiaxe_enotita('en-1', 'Ενότητα 1')]),
    };
    proodhos = { aristeiesEnotiton: ['en-1'] };
    await apothekeMe({ kodikos: 'CS101' });
    await waitFor(() => expect(fortose.xartis).toHaveBeenCalledWith(expect.anything(), 'CS101', undefined));
    await aposiopise();
    expect(screen.getByText(KEIMENO_GENIKO)).toBeTruthy();
    expect(screen.queryByText(/Ενεργοποίηση για «/)).toBeNull();
  });

  it('με κατάσταση φόρτωσης μαθημάτων δεν δημιουργεί context', async () => {
    mathimata = { katastasi: 'fortosi' };
    xartis = {
      katastasi: 'etimo',
      dedomena: ftiaxe_xarti([ftiaxe_enotita('en-1', 'Ενότητα 1')]),
    };
    await apothekeMe({ kodikos: 'CS101' });
    await waitFor(() => expect(fortose.xartis).toHaveBeenCalledWith(expect.anything(), 'CS101', undefined));
    await aposiopise();
    // Τα μαθήματα ακόμη φορτώνουν: ο τίτλος δεν είναι διαθέσιμος, άρα δεν υπάρχει context.
    expect(screen.getByText(KEIMENO_GENIKO)).toBeTruthy();
    expect(screen.queryByText(/Ενεργοποίηση για «/)).toBeNull();
  });

  it('με σφάλμα χάρτη δεν δημιουργεί context', async () => {
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('CS101', 'Προγραμματισμός')] };
    xartis = { katastasi: 'sfalma', sfalma: { kodikos: 'DIKTYO', minima: 'σφάλμα' } };
    await apothekeMe({ kodikos: 'CS101' });
    await waitFor(() => expect(fortose.xartis).toHaveBeenCalledWith(expect.anything(), 'CS101', undefined));
    await aposiopise();
    // Ο τίτλος του μαθήματος υπάρχει, αλλά χωρίς χάρτη δεν υπάρχει επόμενη ενότητα.
    expect(screen.getByText(KEIMENO_GENIKO)).toBeTruthy();
    expect(screen.queryByText(/Ενεργοποίηση για «/)).toBeNull();
  });

  it('δέχεται την πύλα ειδοποιήσεων ως prop', async () => {
    const spy = ftiaxe_pili_me_spy();
    render(apotheke(spy.pili));
    // Η πύλα του prop χρησιμοποιείται: το αίτημα άδειας της εκκίνησης φτάνει στο spy του prop.
    await waitFor(() => expect(spy.zitise_adia).toHaveBeenCalledOnce());
    expect(spy.zitisi_adias).not.toHaveBeenCalled();
    expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy();
  });

  it('το κουμπί ενεργοποίησης ζητά άδεια από την πύλα και ενημερώνει τον διακόπτη', async () => {
    const spy = ftiaxe_pili_me_spy();
    // Στην εκκίνηση η άδεια είναι 'denied': ο διακόπτης ξεκινά ανενεργός.
    spy.zitise_adia.mockResolvedValueOnce({ ok: true, timi: 'denied' });
    spy.zitisi_adias.mockResolvedValueOnce({ ok: true, timi: 'granted' });
    render(apotheke(spy.pili));
    await waitFor(() => expect(spy.zitise_adia).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByTestId('eidopoiseis-enaktopoieseis').getAttribute('aria-checked')).toBe('false'));
    fireEvent.click(screen.getByTestId('eidopoiseis-enaktopoieseis'));
    await waitFor(() => expect(spy.zitisi_adias).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByTestId('eidopoiseis-enaktopoieseis').getAttribute('aria-checked')).toBe('true'));
  });

  it('η δοκιμαστική ειδοποίηση παίρνει το context του μαθήματος από τη φόρτωση', async () => {
    const spy = ftiaxe_pili_me_spy();
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('CS101', 'Προγραμματισμός')] };
    xartis = {
      katastasi: 'etimo',
      dedomena: ftiaxe_xarti([ftiaxe_enotita('en-1', 'Ενότητα 1')]),
    };
    kodikosMathimatos = 'CS101';
    render(apotheke(spy.pili));
    await waitFor(() => expect(screen.getByText(KEIMENO_MATHIMATOS)).toBeTruthy());
    await waitFor(() => expect((screen.getByTestId('eidopoiseis-dokimi') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('eidopoiseis-dokimi'));
    await waitFor(() => expect(spy.programmatise_dokimi).toHaveBeenCalledOnce());
    expect(spy.programmatise_dokimi.mock.calls[0]?.[2]).toEqual({ courseTitle: 'Προγραμματισμός', sectionTitle: 'Ενότητα 1' });
    await waitFor(() => expect(screen.getByText('Η δοκιμαστική ειδοποίηση μπήκε σε αναμονή.')).toBeTruthy());
  });

  it('χωρίς μελλοντικές συνεδρίες στο πλάνο δεν προγραμματίζεται καμία υπενθύμιση', async () => {
    const spy = ftiaxe_pili_me_spy();
    render(apotheke(spy.pili));
    await waitFor(() => expect((screen.getByTestId('eidopoiseis-sync-planou') as HTMLButtonElement).disabled).toBe(false));
    await aposiopise();
    fireEvent.click(screen.getByTestId('eidopoiseis-sync-planou'));
    await waitFor(() => expect(screen.getByText(KEIMENO_KENO_PLANOU)).toBeTruthy());
    expect(spy.programmatise_planou).not.toHaveBeenCalled();
  });

  it('απενεργοποιεί την παλιά φόρτωση αν αλλάξει ο κωδικός μαθήματος', async () => {
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('CS101', 'Προγραμματισμός')] };
    xartis = {
      katastasi: 'etimo',
      dedomena: ftiaxe_xarti([ftiaxe_enotita('en-1', 'Ενότητα 1')]),
    };
    kodikosMathimatos = 'CS101';
    const utils = render(apotheke());
    await waitFor(() => expect(screen.getByText(KEIMENO_MATHIMATOS)).toBeTruthy());
    // Αλλαγή μαθήματος: το context του CS101 δεν μένει στην οθόνη· το CS102 δεν έχει τίτλο στη λίστα.
    kodikosMathimatos = 'CS102';
    utils.rerender(apotheke());
    await waitFor(() => expect(screen.queryByText(KEIMENO_MATHIMATOS)).toBeNull());
    expect(screen.getByText(KEIMENO_GENIKO)).toBeTruthy();
    expect(fortose.xartis).toHaveBeenCalledWith(expect.anything(), 'CS102', undefined);
  });

  it('όταν ο κοινός planner πετάει, η οθόνη δείχνει σφάλμα αντί να μένει σιωπηλή', async () => {
    // Το ρολόι που πετάει σπάει τον κοινό planner (ypologise_koino_programma) πριν από κάθε υπολογισμό.
    const rologiPouPetaei = {
      tora: (): Date => {
        throw new Error('Το ρολόι δεν διαβάζεται.');
      },
    } as unknown as PylesPeriballontos['rologi'];
    const periballon = ftiaxe_periballon_test({ rologi: rologiPouPetaei });
    mathimata = { katastasi: 'etimo', dedomena: [ftiaxe_mathima('CS101', 'Προγραμματισμός')] };
    kodikosMathimatos = 'CS101';
    render(apotheke(pugi, periballon));
    await waitFor(() => expect(screen.getByTestId('eidopoiseis-ekran')).toBeTruthy());
    await aposiopise();
    // Χωρίς πλάνο δεν υπάρχει context· η οθόνη μένει ανοιχτή.
    expect(screen.getByText(KEIMENO_GENIKO)).toBeTruthy();
    // Σωστή συμπεριφορά: ο χρήστης βλέπει ότι η υπολογισμός απέτυχε (κείμενο ή alert).
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
