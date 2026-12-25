// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { FakeRologi, MnimiApothiki } from '@dps/core/testing';
import type { EidopoiiseisPugi } from '@dps/adapters-capacitor';
import { ftiaxe_periballon_test } from '../../test-fixtures/ftiaxe-test-periballon.js';
import { dimiourgise_fake_eidopoiiseis_pugi } from '../../test-fixtures/fake-eidopoiiseis-pugi.js';
import {
  ParoxeApothekisis,
  enimerose_rytheseis,
  grapse_rytheseis,
  proedapes_rytheseis,
  xrisiApothekisis,
} from '../apothiki/index.js';
import type { Rytheseis } from '../apothiki/apothiki-typoi.js';
import { ParoxosPeriballontos } from '../periballon/provolos.js';
import { AftomatosProgrammatismos } from './aftomatos-programmatismos.js';
import { epanaprogrammatise_ypenthymiseis } from './epanaprogrammatismos.js';
import { dimiourgise_ypiresies_eidopoiseon } from './sindesi.js';

const TORA = new Date(2026, 9, 9, 9, 0, 0); // Παρασκευή, τοπική ώρα

const enotita = (id: string, titlos: string, seira: number) => ({
  id,
  titlos,
  piges: [{ arxeio_id: 'a1', apo: 1, eos: 2 }],
  ennoies: [titlos],
  proapaitoumenes: [],
  seira,
  lepta_ektimisi: 60,
  apodosi_exetasis: null,
});

/** Πραγματικός adapter και πραγματικός planner· μόνο το plugin της συσκευής είναι στη μνήμη. */
async function stise(allages: Partial<Rytheseis> = {}, adia: 'granted' | 'prompt' = 'granted') {
  const apothiki = new MnimiApothiki();
  await grapse_rytheseis(apothiki, {
    ...proedapes_rytheseis(),
    mathimataSynch: ['CS101'],
    exetaseis: [{ kodikos_mathimatos: 'CS101', imerominia: '2026-10-20', tropos: 'kleista_vivlia' }],
    leptaEidopoiseon: 30,
    ...allages,
  });
  await apothiki.grapse_keimeno(
    'mathimata.json',
    JSON.stringify([{ kodikos: 'CS101', titlos: 'Δομές', url: 'https://lms.example/CS101', epilegmeno: true }]),
  );
  await apothiki.grapse_keimeno(
    'CS101/.spoudes/xartis.json',
    JSON.stringify({
      kodikos_mathimatos: 'CS101',
      ekdosi_prompt: 'P2-v1',
      dimiourgithike: '2026-10-01T10:00:00.000Z',
      enotites: [enotita('en-1', 'Στοίβα', 1), enotita('en-2', 'Ουρά', 2)],
    }),
  );
  const rologi = new FakeRologi(TORA);
  const vasi = dimiourgise_fake_eidopoiiseis_pugi();
  if (adia === 'granted') await vasi.requestPermissions();
  const zitise = vi.spyOn(vasi, 'requestPermissions');
  const schedule = vi.spyOn(vasi, 'schedule');
  const pugi: EidopoiiseisPugi = vasi;
  const ypiresies = dimiourgise_ypiresies_eidopoiseon(pugi, rologi);
  const periballon = ftiaxe_periballon_test({ apothiki, rologi });
  const trexe = async () => {
    const { fortose_rytheseis } = await import('../apothiki/index.js');
    return epanaprogrammatise_ypenthymiseis({ ypiresies, apothiki, rologi, rytheseis: await fortose_rytheseis(apothiki) });
  };
  const ekkremeis = async () => {
    const lista = await ypiresies.lista();
    if (!lista.ok) throw new Error(lista.sfalma.minima);
    return lista.timi;
  };
  return { apothiki, rologi, ypiresies, periballon, schedule, zitise, trexe, ekkremeis };
}

describe('epanaprogrammatise_ypenthymiseis', () => {
  it('προγραμματίζει το πραγματικό πλάνο 30 λεπτά πριν τις 18:00 και δεύτερος γύρος δεν ξαναγράφει τίποτα', async () => {
    const { trexe, ekkremeis, schedule } = await stise();

    const proto = await trexe();

    expect(proto.katastasi).toBe('programmatistikan');
    const lista = await ekkremeis();
    expect(lista.length).toBeGreaterThan(0);
    expect(lista[0]?.titlos).toBe('Υπενθύμιση μελέτης · CS101');
    for (const e of lista) expect([e.otan?.getHours(), e.otan?.getMinutes()]).toEqual([17, 30]);
    expect(await trexe()).toEqual({ katastasi: 'amives' });
    expect(schedule).toHaveBeenCalledOnce();
  });

  it('αλλαγή λεπτών και ιδιωτικών τίτλων αντικαθιστά τις παλιές υπενθυμίσεις', async () => {
    const { apothiki, trexe, ekkremeis } = await stise();
    expect((await trexe()).katastasi).toBe('programmatistikan');
    const prin = (await ekkremeis()).length;

    await enimerose_rytheseis(apothiki, { leptaEidopoiseon: 60, idiotikoiTitloiEidopoiseon: true });
    await trexe();

    const lista = await ekkremeis();
    expect(lista).toHaveLength(prin);
    for (const e of lista) {
      expect(e.otan?.getHours()).toBe(17);
      expect(e.otan?.getMinutes()).toBe(0);
      expect(`${e.titlos} ${e.soma}`).not.toMatch(/CS101|Στοίβα|Ουρά/);
    }
  });

  it('αποτυχία υπολογισμού του πλάνου δεν σβήνει τις υπάρχουσες υπενθυμίσεις', async () => {
    const { apothiki, trexe, ekkremeis } = await stise();
    await trexe();
    const prin = await ekkremeis();
    expect(prin.length).toBeGreaterThan(0);
    // Κύκλος προαπαιτούμενων: ο planner αρνείται να βγάλει πλάνο.
    const proapaitei = (id: string) => [{ enotita_id: id, varos: 1, aitiologia: 'κύκλος' }];
    await apothiki.grapse_keimeno('CS101/.spoudes/xartis.json', JSON.stringify({
      kodikos_mathimatos: 'CS101',
      ekdosi_prompt: 'P2-v1',
      dimiourgithike: '2026-10-02T10:00:00.000Z',
      enotites: [
        { ...enotita('en-1', 'Στοίβα', 1), proapaitoumenes: proapaitei('en-2') },
        { ...enotita('en-2', 'Ουρά', 2), proapaitoumenes: proapaitei('en-1') },
      ],
    }));

    expect((await trexe()).katastasi).toBe('apotyxia');

    expect(await ekkremeis()).toEqual(prin);
  });

  it('κλειστές ειδοποιήσεις: ακυρώνει όσες εκκρεμούν', async () => {
    const { apothiki, trexe, ekkremeis } = await stise();
    await trexe();
    await enimerose_rytheseis(apothiki, { einaiEidopoieseis: false });

    expect(await trexe()).toEqual({ katastasi: 'akyrothikan' });
    expect(await ekkremeis()).toEqual([]);
  });

  it('χωρίς άδεια δεν προγραμματίζει και δεν ρωτά ποτέ τον χρήστη', async () => {
    const { trexe, schedule, zitise } = await stise({}, 'prompt');

    expect(await trexe()).toEqual({ katastasi: 'choris_adeia' });
    expect(schedule).not.toHaveBeenCalled();
    expect(zitise).not.toHaveBeenCalled();
  });

  it('η χειροκίνητη δοκιμαστική ειδοποίηση δεν προκαλεί άσκοπο επαναπρογραμματισμό', async () => {
    const { rologi, trexe, ekkremeis, ypiresies } = await stise();
    expect((await trexe()).katastasi).toBe('programmatistikan');
    await ypiresies.programmatise_dokimi(new Date(rologi.tora().getTime() + 5000), 30);

    expect(await trexe()).toEqual({ katastasi: 'amives' });
    expect((await ekkremeis()).some((e) => e.kleidiEnotitas === 'dps-dokimi')).toBe(true);
  });
});

describe('AftomatosProgrammatismos', () => {
  afterEach(cleanup);

  it('αλλαγή ρύθμισης ή πλάνου από άλλη οθόνη ενημερώνει τις υπενθυμίσεις χωρίς επίσκεψη στις «Ειδοποιήσεις»', async () => {
    const { apothiki, periballon, ypiresies, ekkremeis } = await stise();
    function AlliOthoni() {
      const { allaxe_rytheseis, ananeose } = xrisiApothekisis();
      return (
        <>
          <button onClick={() => void allaxe_rytheseis({ leptaEidopoiseon: 120 })}>δύο ώρες</button>
          <button onClick={() => void ananeose?.()}>ανανέωση</button>
        </>
      );
    }
    render(
      <ParoxosPeriballontos periballon={periballon}>
        <ParoxeApothekisis>
          <AftomatosProgrammatismos ypiresies={ypiresies} />
          <AlliOthoni />
        </ParoxeApothekisis>
      </ParoxosPeriballontos>,
    );

    await waitFor(async () => expect((await ekkremeis())[0]?.otan?.getHours()).toBe(17), { timeout: 4000 });

    await act(async () => screen.getByText('δύο ώρες').click());
    await waitFor(async () => expect((await ekkremeis())[0]?.otan?.getHours()).toBe(16), { timeout: 4000 });

    // Ο χάρτης αδειάζει (π.χ. νέο περιεχόμενο) → δεν μένουν υπενθυμίσεις για ενότητες που δεν υπάρχουν πια
    await apothiki.diagrafi('CS101/.spoudes/xartis.json');
    await act(async () => screen.getByText('ανανέωση').click());
    await waitFor(async () => expect(await ekkremeis()).toEqual([]), { timeout: 4000 });
  });
});
