// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FakeMystika, MnimiApothiki } from '@dps/core/testing';
import { ParoxeApothekisis } from '../apothiki/index.js';
import { SyngrouseisMetaforas } from '../othoni/rythisies/syngrouseis-metaforas.js';
import { FAKELOS_SYNGROUSEON, anaktise_syngrouseis, lista_syngrouseon } from './syngrouseis.js';
import { createVault, unlockVault } from './vault.js';
import { VaultGate } from './vault-gate.js';

const PALIOS = 'palios-synthetikos-kodikos';
const NEOS = 'neos-synthetikos-kodikos';

async function vault(kodikos: string, arxeia: Readonly<Record<string, string>>): Promise<MnimiApothiki> {
  const syskevi = new MnimiApothiki();
  const { session } = await createVault(syskevi, kodikos);
  for (const [d, k] of Object.entries(arxeia)) await session.storage.grapse_keimeno(d, k);
  return syskevi;
}

async function ola(syskevi: MnimiApothiki, fakelos: string): Promise<Map<string, string>> {
  const lista = await syskevi.lista(fakelos);
  if (!lista.ok) throw new Error('lista');
  const out = new Map<string, string>();
  for (const d of lista.timi) {
    const b = await syskevi.diavase_dyadiko(d);
    if (b.ok) out.set(d, Array.from(b.timi).join());
  }
  return out;
}

/** Ό,τι αφήνει η πραγματική μεταφορά iOS: ίδια αρχεία μία φορά, διαφορετικά στον φάκελο συγκρούσεων. */
async function meta_ti_metafora(): Promise<MnimiApothiki> {
  const palio = await vault(PALIOS, {
    'mathimata.json': JSON.stringify([{ kodikos: 'CS101', titlos: 'Παλιός τίτλος' }, { kodikos: 'CS202', titlos: 'Λειτουργικά' }]),
    'CS202/simeioseis.txt': 'μόνο στο παλιό vault',
    'CS101/proodhos.json': '{"aristeiesEnotiton":["palio"]}',
    'koino.txt': 'ίδιο',
  });
  const neo = await vault(NEOS, {
    'mathimata.json': JSON.stringify([{ kodikos: 'CS101', titlos: 'Νέος τίτλος' }]),
    'CS101/proodhos.json': '{"aristeiesEnotiton":["neo"]}',
    'koino.txt': 'ίδιο',
  });
  const lista = await palio.lista('.dps-vault');
  if (!lista.ok) throw new Error('lista');
  for (const d of lista.timi) {
    const bytes = await palio.diavase_dyadiko(d);
    if (bytes.ok) await neo.grapse_dyadiko((await neo.yparxei(d)) ? `${FAKELOS_SYNGROUSEON}/${d}` : d, bytes.timi);
  }
  return neo;
}

const keimeno = async (syskevi: MnimiApothiki, d: string): Promise<string | null> => {
  const r = await (await unlockVault(syskevi, NEOS)).storage.diavase_keimeno(d);
  return r.ok ? r.timi : null;
};

describe('Ανάκτηση παλαιότερου vault μετά τη μεταφορά iOS', () => {
  afterEach(cleanup);

  it('φέρνει ό,τι λείπει, ενώνει τη λίστα μαθημάτων και δεν αντικαθιστά τίποτα τρέχον', async () => {
    const syskevi = await meta_ti_metafora();
    expect((await lista_syngrouseon(syskevi)).length).toBeGreaterThan(0);
    const sygkrouseisPrin = await ola(syskevi, FAKELOS_SYNGROUSEON);

    const r = await anaktise_syngrouseis(syskevi, (await unlockVault(syskevi, NEOS)).storage, PALIOS);

    expect(r).toEqual({ prostethikan: 2, idia: 1, diaforetika: ['CS101/proodhos.json'], mi_anagnosima: 0 });
    expect(await keimeno(syskevi, 'CS202/simeioseis.txt')).toBe('μόνο στο παλιό vault');
    expect(await keimeno(syskevi, 'CS101/proodhos.json')).toBe('{"aristeiesEnotiton":["neo"]}');
    expect(JSON.parse((await keimeno(syskevi, 'mathimata.json'))!)).toEqual([
      { kodikos: 'CS101', titlos: 'Νέος τίτλος' },
      { kodikos: 'CS202', titlos: 'Λειτουργικά' },
    ]);
    expect(await ola(syskevi, FAKELOS_SYNGROUSEON)).toEqual(sygkrouseisPrin);

    const deyteri = await anaktise_syngrouseis(syskevi, (await unlockVault(syskevi, NEOS)).storage, PALIOS);
    expect(deyteri.diaforetika).toEqual(['CS101/proodhos.json']);
    expect(JSON.parse((await keimeno(syskevi, 'mathimata.json'))!)).toHaveLength(2);
  });

  it('λάθος κωδικός δεν αλλάζει κανένα byte στη συσκευή', async () => {
    const syskevi = await meta_ti_metafora();
    const trexon = (await unlockVault(syskevi, NEOS)).storage;
    const prin = [await ola(syskevi, '.dps-vault'), await ola(syskevi, FAKELOS_SYNGROUSEON)];

    await expect(anaktise_syngrouseis(syskevi, trexon, 'lathos-kodikos-123')).rejects.toThrow();

    expect([await ola(syskevi, '.dps-vault'), await ola(syskevi, FAKELOS_SYNGROUSEON)]).toEqual(prin);
  });

  async function anoixe(syskevi: MnimiApothiki) {
    render(
      <VaultGate deviceStorage={{ apothiki: syskevi, mystika: new FakeMystika(), native: false }}>
        <ParoxeApothekisis><SyngrouseisMetaforas /><p>μέσα στην εφαρμογή</p></ParoxeApothekisis>
      </VaultGate>,
    );
    fireEvent.change(await screen.findByLabelText('Κύριος κωδικός ή recovery key'), { target: { value: NEOS } });
    fireEvent.click(screen.getByRole('button', { name: 'Ξεκλείδωμα' }));
    await screen.findByText('μέσα στην εφαρμογή', {}, { timeout: 10_000 });
  }

  it('η κάρτα ανακτά με τον παλιό κωδικό και δεν ξαναεμφανίζεται στο επόμενο άνοιγμα', async () => {
    const syskevi = await meta_ti_metafora();
    await anoixe(syskevi);

    const pedio = await screen.findByLabelText('Κύριος κωδικός ή recovery key του παλιού vault');
    fireEvent.change(pedio, { target: { value: 'lathos-kodikos-123' } });
    fireEvent.click(screen.getByText('Ανάκτηση όσων λείπουν'));
    expect(await screen.findByRole('alert', {}, { timeout: 10_000 })).toBeTruthy();

    fireEvent.change(pedio, { target: { value: PALIOS } });
    fireEvent.keyDown(pedio, { key: 'Enter' });
    const katastasi = await screen.findByRole('status', {}, { timeout: 10_000 });
    expect(katastasi.textContent).toContain('Προστέθηκαν 2 αρχεία, 1 ήταν ήδη ίδια.');
    expect(katastasi.textContent).toContain('CS101/proodhos.json');
    expect(await keimeno(syskevi, 'CS202/simeioseis.txt')).toBe('μόνο στο παλιό vault');

    cleanup();
    await anoixe(syskevi);
    await waitFor(async () => expect(await keimeno(syskevi, 'syngrouseis-metaforas.json')).not.toBeNull());
    expect(screen.queryByTestId('syngrouseis-metaforas')).toBeNull();
  }, 40_000);

  it('χωρίς συγκρούσεις δεν εμφανίζεται τίποτα', async () => {
    await anoixe(await vault(NEOS, { 'mathimata.json': '[]' }));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByTestId('syngrouseis-metaforas')).toBeNull();
  }, 20_000);
});
