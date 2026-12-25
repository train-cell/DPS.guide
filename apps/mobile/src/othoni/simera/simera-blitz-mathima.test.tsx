// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { MnimiApothiki, type FakeRologi } from '@dps/core/testing';
import { ftiaxe_periballon_test } from '../../../test-fixtures/ftiaxe-test-periballon.js';
import { pseudos_mathimata, pseudos_xartis } from '../../../test-fixtures/pseudomata/index.js';
import { ParoxeApothekisis, enimerose_rytheseis } from '../../apothiki/index.js';
import { ParoxosPeriballontos } from '../../periballon/provolos.js';
import Simera from './simera.js';

afterEach(cleanup);

function Dromos() {
  const { pathname, search } = useLocation();
  return <output data-testid="dromos">{decodeURIComponent(`${pathname}${search}`)}</output>;
}

it('το Blitz ανοίγει τον οδηγό του μαθήματος που αφορά, όχι του επιλεγμένου', async () => {
  const apothiki = new MnimiApothiki();
  const mathimata = pseudos_mathimata();
  const [energo, allo] = [mathimata[0]!.kodikos, mathimata[1]!.kodikos];
  await apothiki.grapse_keimeno('mathimata.json', JSON.stringify(mathimata));
  for (const kodikos of [energo, allo]) {
    await apothiki.grapse_keimeno(`${kodikos}/.spoudes/xartis.json`, JSON.stringify(pseudos_xartis()));
  }
  await enimerose_rytheseis(apothiki, {
    exetaseis: [{ kodikos_mathimatos: allo, imerominia: '2026-12-31', titlos: 'Τελική' }] as never,
  });
  const periballon = ftiaxe_periballon_test({ apothiki });
  (periballon.rologi as FakeRologi).theste_xrono(new Date('2026-12-25T10:00:00Z'));
  render(
    <MemoryRouter>
      <ParoxosPeriballontos periballon={periballon}>
        <ParoxeApothekisis kodikosMathimatos={energo}><Simera /><Dromos /></ParoxeApothekisis>
      </ParoxosPeriballontos>
    </MemoryRouter>,
  );
  await waitFor(() => expect(screen.getByTestId('simera-stoxoi').textContent).toContain(allo));

  fireEvent.click(screen.getByTestId('simera-streak-freeze-btn'));
  fireEvent.click(await screen.findByTestId('streak-freeze-start-blitz'));

  await waitFor(() => expect(screen.getByTestId('dromos').textContent).toMatch(/^\/odigos\/.+\?tool=exetasi&mathima=/));
  expect(screen.getByTestId('dromos').textContent).toContain(`mathima=${allo}`);
});
