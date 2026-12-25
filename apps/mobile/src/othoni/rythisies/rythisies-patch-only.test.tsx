// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { apotyxia } from '@dps/core';
import { FakeMystika, MnimiApothiki } from '@dps/core/testing';
import { ftiaxe_periballon_test } from '../../../test-fixtures/ftiaxe-test-periballon.js';
import {
  ParoxeApothekisis,
  enimerose_rytheseis,
  fortose_rytheseis,
  grapse_rytheseis,
  proedapes_rytheseis,
} from '../../apothiki/index.js';
import { ParoxosPeriballontos } from '../../periballon/provolos.js';
import Rythisies from './rythisies.js';
import RythisiesAi from './rythisies-ai.js';

async function anoixe(othoni: React.ReactElement, mystika = new FakeMystika()) {
  const apothiki = new MnimiApothiki();
  await grapse_rytheseis(apothiki, { ...proedapes_rytheseis(), baseUrl: 'https://lms.example', mathimataSynch: ['CS101'] });
  const periballon = ftiaxe_periballon_test({ apothiki, mystika });
  render(
    <MemoryRouter>
      <ParoxosPeriballontos periballon={periballon}>
        <ParoxeApothekisis>{othoni}</ParoxeApothekisis>
      </ParoxosPeriballontos>
    </MemoryRouter>,
  );
  return { apothiki, mystika };
}

describe('Ρυθμίσεις — γράφονται μόνο τα πεδία που άλλαξαν', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('αλλαγή θέματος δεν επαναφέρει ό,τι έγραψε στο μεταξύ άλλη οθόνη', async () => {
    const { apothiki } = await anoixe(<Rythisies />);
    const thema = await screen.findByText('Emerald Green');
    await enimerose_rytheseis(apothiki, { mathimataSynch: ['CS101', 'CS202'], onomaMontelou: 'llama3.2', paroxosLlm: 'ollama' });

    fireEvent.click(thema);

    await waitFor(async () => expect((await fortose_rytheseis(apothiki)).themaId).toBe('emerald'));
    expect(await fortose_rytheseis(apothiki)).toMatchObject({ mathimataSynch: ['CS101', 'CS202'], paroxosLlm: 'ollama' });
  });

  it('ο διακόπτης ειδοποιήσεων δεν αποθηκεύει ούτε χάνει μισογραμμένη διεύθυνση eClass', async () => {
    const { apothiki } = await anoixe(<Rythisies />);
    const pedio = (await screen.findByTestId('rythisies-gramma-base')) as HTMLInputElement;
    fireEvent.change(pedio, { target: { value: 'https://misogr' } });

    fireEvent.click(screen.getByTestId('rythisies-eidopoieseis'));

    await waitFor(async () => expect((await fortose_rytheseis(apothiki)).einaiEidopoieseis).toBe(false));
    expect((await fortose_rytheseis(apothiki)).baseUrl).toBe('https://lms.example');
    expect(pedio.value).toBe('https://misogr');
  });

  it('αποτυχία αποθήκευσης θέματος φαίνεται στον χρήστη', async () => {
    const { apothiki } = await anoixe(<Rythisies />);
    const thema = await screen.findByText('Emerald Green');
    vi.spyOn(apothiki, 'grapse_keimeno').mockResolvedValue(apotyxia('DIKTYO', 'Ο δίσκος είναι γεμάτος.'));

    fireEvent.click(thema);

    expect(await screen.findByText('Ο δίσκος είναι γεμάτος.')).toBeTruthy();
  });

  it('αποτυχία διαγραφής κλειδιού AI φαίνεται και το κλειδί εξακολουθεί να δηλώνεται αποθηκευμένο', async () => {
    const mystika = new FakeMystika();
    await mystika.vale('llm_api_key', 'synthetiko-kleidi');
    await anoixe(<RythisiesAi />, mystika);
    const diagrafi = await screen.findByTestId('ai-diagrafi-kleidiou');
    vi.spyOn(mystika, 'svise').mockRejectedValue(new Error('Το Keychain είναι κλειδωμένο.'));

    fireEvent.click(diagrafi);

    expect(await screen.findByText(/Το Keychain είναι κλειδωμένο\./)).toBeTruthy();
    expect(screen.getByTestId('ai-diagrafi-kleidiou')).toBeTruthy();
  });

  it('ταυτόχρονες αλλαγές από δύο οθόνες επιζούν και οι δύο', async () => {
    const apothiki = new MnimiApothiki();
    await grapse_rytheseis(apothiki, proedapes_rytheseis());
    await Promise.all([
      enimerose_rytheseis(apothiki, { themaId: 'emerald' }),
      enimerose_rytheseis(apothiki, { einaiEidopoieseis: false }),
      enimerose_rytheseis(apothiki, { baseUrl: 'https://neo.example' }),
    ]);
    expect(await fortose_rytheseis(apothiki)).toMatchObject({
      themaId: 'emerald', einaiEidopoieseis: false, baseUrl: 'https://neo.example',
    });
  });
});
