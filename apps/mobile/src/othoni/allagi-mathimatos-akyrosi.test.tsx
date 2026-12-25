// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { MnimiApothiki, MockLlm } from '@dps/core/testing';
import { ftiaxe_periballon_test } from '../../test-fixtures/ftiaxe-test-periballon.js';
import { ParoxeApothekisis, enimerose_rytheseis, xrisiApothekisis } from '../apothiki/index.js';
import { ParoxosPeriballontos } from '../periballon/provolos.js';
import { generateCourseGuide, generateCourseMap } from '../ypiresies/pipeline-analisis.js';
import Odigos from './odigos/odigos.js';
import TutorChat from './tutor/tutor.js';
import Xartis from './xartis/xartis.js';

vi.mock('../ypiresies/pipeline-analisis.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../ypiresies/pipeline-analisis.js')>()),
  generateCourseMap: vi.fn(),
  generateCourseGuide: vi.fn(),
}));

function AllagiMathimatos() {
  const { allaxe_kodiko_mathimatos } = xrisiApothekisis();
  return <button type="button" onClick={() => allaxe_kodiko_mathimatos('CS202')}>άλλο μάθημα</button>;
}

async function anoixe(othoni: React.ReactElement, llm = new MockLlm()) {
  const apothiki = new MnimiApothiki();
  await apothiki.grapse_keimeno('mathimata.json', JSON.stringify(['CS101', 'CS202'].map((kodikos) => (
    { kodikos, titlos: `Μάθημα ${kodikos}`, url: 'https://eclass.example.gr/', epilegmeno: true }
  ))));
  for (const k of ['CS101', 'CS202']) {
    await apothiki.grapse_keimeno(`${k}/.spoudes/eurethrio-arxeion.json`, JSON.stringify([
      { id: 'arx-1', kodikos_mathimatos: k, diadromi: 'a.txt', url: '', megethos: 9, imerominia: null, etag: null, sha256: 'a', diplotypo_tou: null },
    ]));
    await apothiki.grapse_keimeno(`${k}/.spoudes/keimeno/arx-1.json`, JSON.stringify([
      { arxeio_id: 'arx-1', arithmos: 1, keimeno: `Υλικό ${k}`, lekseis: 2, xoris_keimeno: false },
    ]));
  }
  await enimerose_rytheseis(apothiki, { paroxosLlm: 'ollama', onomaMontelou: 'llama3.2', mathimataSynch: ['CS101', 'CS202'] });
  render(
    <MemoryRouter>
      <ParoxosPeriballontos periballon={ftiaxe_periballon_test({ apothiki, llm })}>
        <ParoxeApothekisis kodikosMathimatos="CS101">{othoni}<AllagiMathimatos /></ParoxeApothekisis>
      </ParoxosPeriballontos>
    </MemoryRouter>,
  );
}

const energo = (el: HTMLElement): boolean => !(el as HTMLButtonElement).disabled;

describe('Αλλαγή μαθήματος όσο τρέχει το AI', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('χάρτης: η ανάλυση ακυρώνεται και το νέο μάθημα μπορεί να ξεκινήσει δική του', async () => {
    vi.mocked(generateCourseMap).mockReturnValue(new Promise(() => undefined));
    await anoixe(<Xartis />);
    await waitFor(() => expect(energo(screen.getByTestId('xartis-dimiourgia'))).toBe(true));
    fireEvent.click(screen.getByTestId('xartis-dimiourgia'));
    await screen.findByTestId('xartis-proodos-analisis');

    fireEvent.click(screen.getByText('άλλο μάθημα'));

    await waitFor(() => expect(energo(screen.getByTestId('xartis-dimiourgia'))).toBe(true));
    expect(screen.queryByTestId('xartis-proodos-analisis')).toBeNull();
    expect(vi.mocked(generateCourseMap).mock.calls[0]?.[5]?.signal?.aborted).toBe(true);
    fireEvent.click(screen.getByTestId('xartis-dimiourgia'));
    await waitFor(() => expect(vi.mocked(generateCourseMap).mock.calls.at(-1)?.[1]).toBe('CS202'));
  });

  it('οδηγός: η παραγωγή ακυρώνεται και η επόμενη ενότητα μπορεί να ξεκινήσει δική της', async () => {
    vi.mocked(generateCourseGuide).mockReturnValue(new Promise(() => undefined));
    await anoixe(
      <>
        <Link to="/odigos/en-1">πρώτη ενότητα</Link>
        <Link to="/odigos/en-2">δεύτερη ενότητα</Link>
        <Routes>
          <Route path="/odigos/:enotitaId" element={<Odigos />} />
          <Route path="*" element={null} />
        </Routes>
      </>,
    );
    fireEvent.click(await screen.findByText('πρώτη ενότητα'));
    await waitFor(() => expect(energo(screen.getByTestId('odigos-dimiourgia'))).toBe(true));
    fireEvent.click(screen.getByTestId('odigos-dimiourgia'));
    await screen.findByTestId('odigos-proodos-analisis');

    fireEvent.click(screen.getByText('δεύτερη ενότητα'));

    await waitFor(() => expect(energo(screen.getByTestId('odigos-dimiourgia'))).toBe(true));
    expect(screen.queryByTestId('odigos-proodos-analisis')).toBeNull();
    expect(vi.mocked(generateCourseGuide).mock.calls[0]?.[6]?.signal?.aborted).toBe(true);
    fireEvent.click(screen.getByTestId('odigos-dimiourgia'));
    await waitFor(() => expect(vi.mocked(generateCourseGuide).mock.calls.at(-1)?.[2]).toBe('en-2'));
  });

  it('tutor: η αποστολή δεν μένει κλειδωμένη και η παλιά ερώτηση δεν περνά στο νέο μάθημα', async () => {
    const llm = new MockLlm();
    const klisi = vi.spyOn(llm, 'parage_keimeno').mockReturnValue(new Promise(() => undefined));
    await anoixe(<TutorChat />, llm);
    const pedio = () => screen.getByLabelText('Ερώτηση για τον tutor');
    await screen.findByText(/1 σελίδες από τοπικά/);
    fireEvent.change(pedio(), { target: { value: 'Ερώτηση για CS101' } });
    fireEvent.click(screen.getByTestId('tutor-apomilosi'));
    fireEvent.click(await screen.findByText('Επιβεβαίωση τοπικής δημιουργίας'));
    await waitFor(() => expect(klisi).toHaveBeenCalledTimes(1));
    await screen.findByText('Δημιουργία απάντησης…');

    fireEvent.click(screen.getByText('άλλο μάθημα'));

    await screen.findByText('CS202 · Μάθημα CS202');
    await screen.findByText(/1 σελίδες από τοπικά/);
    expect(screen.queryByText('Δημιουργία απάντησης…')).toBeNull();
    expect(screen.queryByText('Ερώτηση για CS101')).toBeNull();
    fireEvent.change(pedio(), { target: { value: 'Νέα ερώτηση' } });
    await waitFor(() => expect(energo(screen.getByTestId('tutor-apomilosi'))).toBe(true));
  });
});
