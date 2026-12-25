// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MnimiApothiki } from '@dps/core/testing';
import type { Mathima } from '@dps/core';
import { ftiaxe_periballon_test } from '../../../test-fixtures/ftiaxe-test-periballon.js';
import { me_periballon_test } from '../../../test-fixtures/periballon-test-provider.js';
import { DentroArxeionMathimatos } from './mathimata.js';

const mathima: Mathima = {
  kodikos: 'CS42',
  titlos: 'Δομές Δεδομένων',
  url: 'https://lms.synthetiko.example/courses/CS42/',
  epilegmeno: true,
};

const arxeio = (id: string, diadromi: string) => ({
  id,
  kodikos_mathimatos: 'CS42',
  diadromi,
  url: `https://lms.synthetiko.example/${diadromi}`,
  megethos: 10,
  imerominia: '2026-12-20',
  etag: null,
  sha256: null,
  diplotypo_tou: null,
});

async function apodose(manifest: string | null) {
  const apothiki = new MnimiApothiki();
  await apothiki.grapse_keimeno(
    'CS42/.spoudes/eurethrio-arxeion.json',
    JSON.stringify([arxeio('a', 'kalo.pdf'), arxeio('b', 'corrupt.pdf'), arxeio('c', 'archive.zip')]),
  );
  if (manifest !== null) {
    await apothiki.grapse_keimeno('CS42/.spoudes/manifest-periexomenou.json', manifest);
  }
  render(
    me_periballon_test(
      <MemoryRouter>
        <DentroArxeionMathimatos mathima={mathima} />
      </MemoryRouter>,
      ftiaxe_periballon_test({ apothiki }),
    ),
  );
  return (await screen.findAllByRole('listitem')) as [HTMLElement, HTMLElement, HTMLElement];
}

describe('DentroArxeionMathimatos — σημειώσεις για αρχεία χωρίς κείμενο', () => {
  afterEach(cleanup);

  it('ονομάζει το κατεστραμμένο και το μη αναλύσιμο αρχείο με την αιτία τους και αφήνει καθαρό το καλό', async () => {
    const [kalo, xalasmeno, zip] = await apodose(
      JSON.stringify({
        ekdosi: 1,
        arxeia: {
          a: { arxeio_id: 'a', katastasi: 'epityxia', selides: 1 },
          b: { arxeio_id: 'b', katastasi: 'apotyxia', aitia: 'Το PDF είναι κατεστραμμένο.' },
          c: { arxeio_id: 'c', katastasi: 'paraleifthike', aitia: 'Δεν υποστηρίζεται .zip.' },
        },
      }),
    );

    expect(within(kalo).queryByTestId('arxeio-simeiosi')).toBeNull();
    expect(within(xalasmeno).getByTestId('arxeio-simeiosi').textContent).toBe(
      '⚠️ Δεν διαβάστηκε: Το PDF είναι κατεστραμμένο.',
    );
    expect(within(zip).getByTestId('arxeio-simeiosi').textContent).toBe(
      'Χωρίς ανάλυση κειμένου: Δεν υποστηρίζεται .zip.',
    );
  });

  it.each([
    ['χωρίς manifest (παλιό vault)', null],
    ['με χαλασμένο manifest', '{oops'],
    ['με manifest άλλης μορφής', 'null'],
  ])('%s η λίστα αρχείων εμφανίζεται κανονικά', async (_perigrafi, manifest) => {
    expect(await apodose(manifest)).toHaveLength(3);
    expect(screen.queryByTestId('arxeio-simeiosi')).toBeNull();
  });
});
