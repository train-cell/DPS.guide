// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Enotita } from '@dps/core';
import { MnimiApothiki } from '@dps/core/testing';
import { katagrapse_checkin } from '../../apothiki/apothiki-ypiresies.js';
import { ParoxeApothekisis } from '../../apothiki/aperixirto.js';
import { ftiaxe_periballon_test } from '../../../test-fixtures/ftiaxe-test-periballon.js';
import { type Periballon } from '../../periballon/periballon.js';
import { GapRadar } from './gap-radar.js';
import { me_periballon_test } from '../../../test-fixtures/periballon-test-provider.js';

/** Τα ποσοστά των ετικετών ενοτήτων από το markup, με τη σειρά των ενοτήτων. */
function pososta_apo_markup(markup: string): string[] {
  return [...markup.matchAll(/>(\d+)%</g)].map((m) => `${m[1]}%`);
}

/** Τα ποσοστά των ετικετών ενοτήτων από το DOM, με τη σειρά των ενοτήτων. */
function pososta_apo_dom(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('text'), (t) => t.textContent ?? '').filter((t) => /^\d+%$/.test(t));
}

describe('GapRadar — Knowledge Gap Radar Component', () => {
  const dokimastikesEnotites: Enotita[] = [
    {
      id: 'en-1',
      titlos: 'Εισαγωγή',
      piges: [],
      ennoies: ['Έννοια 1'],
      proapaitoumenes: [],
      seira: 1,
      lepta_ektimisi: 30,
      apodosi_exetasis: 10,
    },
    {
      id: 'en-2',
      titlos: 'Αλγόριθμοι',
      piges: [],
      ennoies: ['Έννοια 2'],
      proapaitoumenes: [],
      seira: 2,
      lepta_ektimisi: 45,
      apodosi_exetasis: 20,
    },
    {
      id: 'en-3',
      titlos: 'Δομές Δεδομένων',
      piges: [],
      ennoies: ['Έννοια 3'],
      proapaitoumenes: [],
      seira: 3,
      lepta_ektimisi: 60,
      apodosi_exetasis: 30,
    },
  ];

  it('αποδίδει το βασικό στοιχείο SVG με data-testid, role και aria-label', () => {
    const markup = renderToStaticMarkup(
      me_periballon_test(<GapRadar enotites={dokimastikesEnotites} />)
    );

    expect(markup).toContain('data-testid="simera-gap-radar"');
    expect(markup).toContain('role="img"');
    expect(markup).toContain('aria-label="Διάγραμμα Ετοιμότητας Ύλης"');
  });

  it('χρησιμοποιεί αποκλειστικά CSS custom properties για το styling (0 hex colors)', () => {
    const markup = renderToStaticMarkup(
      me_periballon_test(
        <GapRadar
          enotites={dokimastikesEnotites}
          mastery={{ 'en-1': 80, 'en-2': 50, 'en-3': 100 }}
        />
      )
    );

    expect(markup).toContain('stroke="var(--xroma-entono)"');
    expect(markup).toContain('fill="var(--xroma-epifaneia-patimeni)"');
    expect(markup).toContain('stroke="var(--xroma-synorio)"');

    // Κανόνας D11: κανένα hex color
    expect(markup).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  it('δεν χρησιμοποιεί κανένα inline style (0 inline styles)', () => {
    const markup = renderToStaticMarkup(
      me_periballon_test(<GapRadar enotites={dokimastikesEnotites} />)
    );

    expect(markup).not.toContain('style="');
  });

  it('αποδίδει τα ποσοστά και τους τίτλους των ενοτήτων', () => {
    const markup = renderToStaticMarkup(
      me_periballon_test(
        <GapRadar
          enotites={dokimastikesEnotites}
          mastery={{ 'en-1': 85, 'en-2': 40, 'en-3': 100 }}
        />
      )
    );

    expect(markup).toContain('Εισαγωγή');
    expect(markup).toContain('85%');
    expect(markup).toContain('Αλγόριθμοι');
    expect(markup).toContain('40%');
    expect(markup).toContain('Δομές Δεδομέ…');
    expect(markup).toContain('100%');
  });

  it('αποδίδει κενή κατάσταση όταν η λίστα ενοτήτων είναι άδεια', () => {
    const markup = renderToStaticMarkup(
      me_periballon_test(<GapRadar enotites={[]} />)
    );

    expect(markup).toContain('data-testid="simera-gap-radar"');
    expect(markup).toContain('Δεν υπάρχουν διαθέσιμες ενότητες');
  });

  it('αποδίδει κύκλους (όχι πολύγωνα) όταν οι ενότητες είναι < 3', () => {
    const duoEnotites: Enotita[] = [
      {
        id: 'en-1',
        titlos: 'Εισαγωγή',
        piges: [],
        ennoies: ['Έννοια 1'],
        proapaitoumenes: [],
        seira: 1,
        lepta_ektimisi: 30,
        apodosi_exetasis: 10,
      },
      {
        id: 'en-2',
        titlos: 'Αλγόριθμοι',
        piges: [],
        ennoies: ['Έννοια 2'],
        proapaitoumenes: [],
        seira: 2,
        lepta_ektimisi: 45,
        apodosi_exetasis: 20,
      },
    ];

    const markup = renderToStaticMarkup(
      me_periballon_test(<GapRadar enotites={duoEnotites} />)
    );

    expect(markup).toContain('circle');
    expect(markup).toContain('stroke-dasharray="2,3"');
    // Το 4ο επίπεδο (100%) δεν έχει dasharray — καλύπτει και τις δύο πλευρές της cond-expr.
    expect(markup.match(/stroke-dasharray="2,3"/g)).toHaveLength(3);
  });

  it('χωρίς δοσμένο mastery και χωρίς πάροχο αποθήκης δείχνει 0% σε κάθε ενότητα', () => {
    const markup = renderToStaticMarkup(
      me_periballon_test(<GapRadar enotites={dokimastikesEnotites} />)
    );

    expect(markup).toContain('data-testid="simera-gap-radar"');
    expect(markup).toContain('polygon');
    // Προεπιλεγμένο proodhos χωρίς check-ins: κάθε ενότητα 0%.
    expect(pososta_apo_markup(markup)).toEqual(['0%', '0%', '0%']);
  });

  it('δίνει 0% σε κάθε ενότητα που λείπει από το δοσμένο mastery', () => {
    const markup = renderToStaticMarkup(
      me_periballon_test(
        <GapRadar enotites={dokimastikesEnotites} mastery={{ 'en-99': 50 }} />
      )
    );

    expect(markup).toContain('data-testid="simera-gap-radar"');
    // Το mastery λείπει για κάθε ενότητα, οπότε η τιμή πέφτει στο 0.
    expect(pososta_apo_markup(markup)).toEqual(['0%', '0%', '0%']);
  });

  it('αποδίδει το δοσμένο mastery ανά ενότητα, με τη σειρά των ενοτήτων', () => {
    const markup = renderToStaticMarkup(
      me_periballon_test(
        <GapRadar
          enotites={dokimastikesEnotites}
          mastery={{ 'en-1': 100, 'en-2': 60, 'en-3': 90 }}
        />
      )
    );

    expect(markup).toContain('data-testid="simera-gap-radar"');
    expect(pososta_apo_markup(markup)).toEqual(['100%', '60%', '90%']);
  });

  afterEach(() => {
    cleanup();
  });

  it('χρησιμοποιεί τα checkins της αποθήκης όταν υπάρχουν', async () => {
    const apothiki = new MnimiApothiki();
    // en-1: 15 από 30 λεπτά· en-2: 30 από 45 λεπτά· en-3 χωρίς check-in.
    await katagrapse_checkin(apothiki, 'CS101', 'en-1', 15, false, '2026-10-26');
    await katagrapse_checkin(apothiki, 'CS101', 'en-2', 30, false, '2026-10-27');
    const periballon = ftiaxe_periballon_test({ apothiki });
    const result = render(
      me_periballon_test(
        <ParoxeApothekisis periballon={periballon} kodikosMathimatos="CS101">
          <GapRadar enotites={dokimastikesEnotites} />
        </ParoxeApothekisis>,
        periballon
      )
    );
    // Χωρίς Leitner (καμία έννοια σε quiz) η τιμή είναι το μισό του χρόνου: 15/30 → 25%, 30/45 → 33%, en-3 → 0%.
    await waitFor(() => expect(pososta_apo_dom(result.container)).toEqual(['25%', '33%', '0%']), { timeout: 2000 });
    expect(result.queryAllByTestId('simera-gap-radar')).toHaveLength(1);
  });

  it('χωρίς πάροχο αποθήκης δεν διαβάζει τα check-ins της αποθήκης και δείχνει 0%', async () => {
    const apothiki = new MnimiApothiki();
    await katagrapse_checkin(apothiki, 'CS101', 'en-1', 45, false, '2026-10-26');
    const periballon = ftiaxe_periballon_test({ apothiki }) as Periballon;
    const markup = renderToStaticMarkup(
      me_periballon_test(<GapRadar enotites={dokimastikesEnotites} />, periballon)
    );
    expect(markup).toContain('data-testid="simera-gap-radar"');
    // Το GapRadar διαβάζει τα check-ins μόνο από τον ParoxeApothekisis· εδώ δεν υπάρχει πάροχος.
    expect(pososta_apo_markup(markup)).toEqual(['0%', '0%', '0%']);
  });
});
