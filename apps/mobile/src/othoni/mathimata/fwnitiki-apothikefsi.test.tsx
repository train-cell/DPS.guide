// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { apotyxia } from '@dps/core';
import { MnimiApothiki } from '@dps/core/testing';
import { ftiaxe_periballon_test } from '../../../test-fixtures/ftiaxe-test-periballon.js';
import { ParoxeApothekisis, fortose_proodho } from '../../apothiki/index.js';
import { ParoxosPeriballontos } from '../../periballon/provolos.js';
import { EPKEFALIDES_TMIMATON, LEKIKIA_TMIMATON } from '../../ypiresies/index.js';
import Mathimata from './mathimata.js';

const ODIGOS = `# Στοίβες\n\n${LEKIKIA_TMIMATON.map(
  (k) => `## ${EPKEFALIDES_TMIMATON[k]}\n\n- ${k === 'autoelegchos' ? 'Ερώτηση: Τι είναι στοίβα; Απάντηση: Δομή LIFO' : 'Κείμενο ενότητας'}\n\n[[arx-1: σ. 1]]\n`,
).join('\n')}`;

async function anoixe() {
  const apothiki = new MnimiApothiki();
  await apothiki.grapse_keimeno('mathimata.json', JSON.stringify([
    { kodikos: 'CS101', titlos: 'Δομές', url: 'https://eclass.example.gr/courses/CS101/', epilegmeno: true, teleftaioSync: null, syllabusUrl: null },
  ]));
  await apothiki.grapse_keimeno('CS101/.spoudes/odigoi/en-1.md', ODIGOS);
  render(
    <MemoryRouter>
      <ParoxosPeriballontos periballon={ftiaxe_periballon_test({ apothiki })}>
        <ParoxeApothekisis kodikosMathimatos="CS101"><Mathimata /></ParoxeApothekisis>
      </ParoxosPeriballontos>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByTestId('mathimata-toggle-voice-btn'));
  fireEvent.change(await screen.findByTestId('fwnitiki-grapto-input'), { target: { value: 'Δομή LIFO' } });
  return apothiki;
}

describe('Φωνητική εξέταση — αποθήκευση απάντησης', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('αποτυχία εγγραφής φαίνεται αντί να χαθεί σιωπηλά', async () => {
    const apothiki = await anoixe();
    vi.spyOn(apothiki, 'grapse_keimeno').mockResolvedValue(apotyxia('AGNOSTO', 'Ο δίσκος είναι γεμάτος.'));

    fireEvent.click(screen.getByTestId('fwnitiki-grapto-ypovoli'));

    expect((await screen.findByTestId('mathimata-voice-sfalma')).textContent)
      .toBe('Η απάντησή σου δεν αποθηκεύτηκε: Ο δίσκος είναι γεμάτος.');
  });

  it('επιτυχής εγγραφή ανεβάζει το κουτί Leitner χωρίς μήνυμα σφάλματος', async () => {
    const apothiki = await anoixe();

    fireEvent.click(screen.getByTestId('fwnitiki-grapto-ypovoli'));

    await waitFor(async () => {
      expect((await fortose_proodho(apothiki, 'CS101')).katastasiMathisis).toEqual([expect.objectContaining({ kouti: 2 })]);
    });
    expect(screen.queryByTestId('mathimata-voice-sfalma')).toBeNull();
  });
});
