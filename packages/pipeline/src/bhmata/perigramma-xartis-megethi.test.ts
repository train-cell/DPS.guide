import { describe, it, expect } from 'vitest';
import { MnimiApothiki } from '@dps/core/testing';
import type { Arxeio, Selida } from '@dps/core';
import type { LlmPyli } from '@dps/core';
import { ArgiosLlm, FakeEclassPyli, FakeKatevasmaPyli, KatagrafiDiamnemata, LigmaArchiou, StatheriRologi } from '../testing/voirtheia.js';
import { apotyxia } from '@dps/core';
import { ftiaxe_docx } from '../testing/fixtures-arxeia.js';
import { perigramma_mathimatos } from '../bhmata/perigramma.js';
import { xartis } from '../bhmata/xartis.js';
import { megethi } from '../bhmata/megethi.js';
import type { EisodosPipeline } from '../porte.js';
import {
  arxeio_eurethriou,
  arxeio_keimenou,
  arxeio_perigrammatos,
  arxeio_xarti,
  diadromi_arxeiou,
} from '../statheroi.js';
import { ftiaxe_arxeio_id, grapse_json } from '../grammata/apothiki-json.js';
import { me_cache } from '@dps/ai';

const KODIKOS = 'M1';
const DIADROMI = 'dokimio.docx';

function ftiaxe_eisodos(apothiki: MnimiApothiki, llm: LigmaArchiou, katagrafi: KatagrafiDiamnemata): EisodosPipeline {
  return {
    eclass: new FakeEclassPyli(),
    apothiki,
    katevasma: new FakeKatevasmaPyli(apothiki),
    // Η ροή περνάει ΠΑΝΤΑ από το me_cache του @dps/ai (δεν γράφει δικό της cache).
    llm: me_cache(llm.llm, apothiki, `${KODIKOS}/.spoudes/cache/llm`),
    mystika: { pare: async () => null, vale: async () => undefined, svise: async () => undefined },
    rologi: new StatheriRologi(),
    katagrafi,
    riza: '',
  };
}

/** Ίδια είσοδος, αλλά με δικό της `LlmPyli` (π.χ. `ArgiosLlm` που αποτυγχάνει πάντα). */
function ftiaxe_eisodos_me_llm(apothiki: MnimiApothiki, llm: unknown, katagrafi: KatagrafiDiamnemata): EisodosPipeline {
  return {
    eclass: new FakeEclassPyli(),
    apothiki,
    katevasma: new FakeKatevasmaPyli(apothiki),
    llm: me_cache(llm as LlmPyli, apothiki, `${KODIKOS}/.spoudes/cache/llm`),
    mystika: { pare: async () => null, vale: async () => undefined, svise: async () => undefined },
    rologi: new StatheriRologi(),
    katagrafi,
    riza: '',
  };
}

function arxeio_test(diadromi: string): Arxeio {
  return {
    id: ftiaxe_arxeio_id(KODIKOS, diadromi),
    kodikos_mathimatos: KODIKOS,
    diadromi,
    url: `https://thales.example/${diadromi}`,
    megethos: 3,
    imerominia: '2026-10-01T00:00:00.000Z',
    etag: null,
    sha256: 'aabb',
    diplotypo_tou: null,
  };
}

function selida(arithmos: number, keimeno: string, arxeio_id: string): Selida {
  const lekseis = keimeno.split(' ').filter((l) => l !== '').length;
  return { arxeio_id, arithmos, keimeno, lekseis, xoris_keimeno: false };
}

async function these_arxeio_keimeno(apothiki: MnimiApothiki, selides: Selida[]): Promise<Arxeio> {
  const arxeio = arxeio_test(DIADROMI);
  const eurethrio = await grapse_json(apothiki, arxeio_eurethriou(KODIKOS), [arxeio]);
  if (!eurethrio.ok) throw new Error('aπέτυχε');
  const arkeio = await apothiki.grapse_dyadiko(
    diadromi_arxeiou(KODIKOS, DIADROMI),
    ftiaxe_docx(['# Τμήμα'])
  );
  if (!arkeio.ok) throw new Error('aπέτυχε');
  const keimeno = await grapse_json(apothiki, arxeio_keimenou(KODIKOS, arxeio.id), selides);
  if (!keimeno.ok) throw new Error('aπέτυχε');
  return arxeio;
}

const PERIGRAMMA_ANTISKEPSI = {
  titlos: 'Δομές δεδομένων',
  tmimata: [
    { titlos: 'Λίστες', selides: { apo: 1, eos: 2 }, typos: 'theoria', ennoies: ['λίστα'], proapaitoumena: [] },
  ],
};

describe('perigramma', () => {
  it('παράγει περίγραμμα από το keimeno και το γράφει στο perigrammata/', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων', arxeio_test(DIADROMI).id),
      selida(2, 'ένα δέντρο έχει ρίζα και παιδιά', arxeio_test(DIADROMI).id),
    ]);
    // Το fixture σερβίρεται ΜΟΝΟ αν το prompt περιέχει το πραγματικό κείμενο και των δύο σελίδων.
    llm.orise({ ...PERIGRAMMA_ANTISKEPSI, arxeio_id: arxeio.id }, [
      'μια λίστα είναι μια ακολουθία στοιχείων',
      'ένα δέντρο έχει ρίζα και παιδιά',
    ]);
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await perigramma_mathimatos(p, KODIKOS, arxeio.id);

    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) throw new Error('aπέτυχε');
    expect(llm.aitimata).toHaveLength(1);
    expect(apotelesma.timi.arxeio_id).toBe(arxeio.id);
    expect(apotelesma.timi.tmimata).toHaveLength(1);
    expect(await apothiki.yparxei(arxeio_perigrammatos(KODIKOS, arxeio.id))).toBe(true);
  });

  it('δεύτερη εκτέλεση: μηδέν κλήσεις LLM (η κρυφή μνήμη του @dps/ai απαντά)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων', arxeio_test(DIADROMI).id),
    ]);
    llm.orise({ ...PERIGRAMMA_ANTISKEPSI, arxeio_id: arxeio.id });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const proti = await perigramma_mathimatos(p, KODIKOS, arxeio.id);
    const defteri = await perigramma_mathimatos(p, KODIKOS, arxeio.id);

    expect(proti.ok && defteri.ok).toBe(true);
    if (!proti.ok || !defteri.ok) throw new Error('aπέτυχε');
    expect(defteri.timi).toEqual(proti.timi);
    expect(llm.fortiseis).toBe(1);
  });

  it('χωρίς keimeno επιστρέφει DEN_VRETHIKE χωρίς κλήση LLM', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await perigramma_mathimatos(p, KODIKOS, ftiaxe_arxeio_id(KODIKOS, DIADROMI));

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DEN_VRETHIKE');
    expect(llm.fortiseis).toBe(0);
  });

  it('σφάλμα LLM μεταδίδεται χωρίς να γραφτεί μισό perigrammata', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων', arxeio_test(DIADROMI).id),
    ]);
    llm.orise({
      arxeio_id: arxeio.id,
      titlos: 'χαλάει',
      tmimata: [{ titlos: 'λάθος', selides: { apo: 'x', eos: 2 }, typos: 'theoria', ennoies: [], proapaitoumena: [] }],
    });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await perigramma_mathimatos(p, KODIKOS, arxeio.id);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
    expect(await apothiki.yparxei(arxeio_perigrammatos(KODIKOS, arxeio.id))).toBe(false);
  });

  it('αποτυχία του μοντέλου → σφάλμα (ArgiosLlm)', async () => {
    const apothiki = new MnimiApothiki();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων', arxeio_test(DIADROMI).id),
    ]);
    const p = ftiaxe_eisodos_me_llm(apothiki, new ArgiosLlm(), new KatagrafiDiamnemata());

    const apotelesma = await perigramma_mathimatos(p, KODIKOS, arxeio.id);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DEN_VRETHIKE');
    expect(await apothiki.yparxei(arxeio_perigrammatos(KODIKOS, arxeio.id))).toBe(false);
  });

  it('κενό keimeno (μηδέν σελίδες) → DEN_VRETHIKE, όχι κλήση LLM', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, []);
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await perigramma_mathimatos(p, KODIKOS, arxeio.id);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DEN_VRETHIKE');
    expect(llm.fortiseis).toBe(0);
  });

  it('ανεστραμμένο εύρος σελίδων απορρίπτεται από την επικύρωση (L138)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα', arxeio_test(DIADROMI).id),
      selida(2, 'δεν είναι', arxeio_test(DIADROMI).id),
      selida(3, 'ακολουθία', arxeio_test(DIADROMI).id),
    ]);
    llm.orise({
      arxeio_id: arxeio.id,
      titlos: 'χαλάει',
      tmimata: [{ titlos: 'inverted', selides: { apo: 3, eos: 1 }, typos: 'theoria', ennoies: [], proapaitoumena: [] }],
    });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await perigramma_mathimatos(p, KODIKOS, arxeio.id);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
    expect(await apothiki.yparxei(arxeio_perigrammatos(KODIKOS, arxeio.id))).toBe(false);
  });

  it('αποτυχία εγγραφής → σφάλμα, όχι ημιτελές αποτέλεσμα', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων', arxeio_test(DIADROMI).id),
    ]);
    llm.orise({ ...PERIGRAMMA_ANTISKEPSI, arxeio_id: arxeio.id });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());
    apothiki.grapse_keimeno = async () => apotyxia('DIKTYO', 'Δεν γίνεται εγγραφή');

    const apotelesma = await perigramma_mathimatos(p, KODIKOS, arxeio.id);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DIKTYO');
    expect(await apothiki.yparxei(arxeio_perigrammatos(KODIKOS, arxeio.id))).toBe(false);
  });

  it('επισκευάζει εύρη σελίδων εκτός ορίων (clamp) αντί να τα απορρίπτει', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [selida(1, 'μια λίστα', arxeio_test(DIADROMI).id)]);
    llm.orise({
      ...PERIGRAMMA_ANTISKEPSI,
      arxeio_id: arxeio.id,
      tmimata: [{ titlos: 'εκτός', selides: { apo: 1, eos: 99 }, typos: 'theoria', ennoies: [], proapaitoumena: [] }],
    });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await perigramma_mathimatos(p, KODIKOS, arxeio.id);

    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.timi.tmimata[0]?.selides).toEqual({ apo: 1, eos: 1 });
  });

  it('κρατάει το δικό μας arxeio_id ακόμα κι αν το μοντέλο γράψει άλλο', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [selida(1, 'μια λίστα', arxeio_test(DIADROMI).id)]);
    llm.orise({ ...PERIGRAMMA_ANTISKEPSI, arxeio_id: 'hallucinomeno-id' });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await perigramma_mathimatos(p, KODIKOS, arxeio.id);

    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.timi.arxeio_id).toBe(arxeio.id);
  });
});

describe('xartis', () => {
  async function these_perigramma(apothiki: MnimiApothiki, tmimata: unknown[]): Promise<Arxeio> {
    const arxeio = await these_arxeio_keimeno(apothiki, [selida(1, 'μια λίστα', arxeio_test(DIADROMI).id)]);
    const gram = await grapse_json(apothiki, arxeio_perigrammatos(KODIKOS, arxeio.id), {
      ...PERIGRAMMA_ANTISKEPSI,
      arxeio_id: arxeio.id,
      tmimata,
    });
    if (!gram.ok) throw new Error('aπέτυχε');
    return arxeio;
  }

  it('χτίζει χάρτη από τα περιγράμματα και τον γράφει στο xartis.json', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_perigramma(apothiki, PERIGRAMMA_ANTISKEPSI.tmimata);
    llm.orise({
      kodikos_mathimatos: KODIKOS,
      enotites: [
        {
          id: 'en1',
          titlos: 'Λίστες',
          piges: [{ arxeio_id: arxeio.id, apo: 1, eos: 2 }],
          ennoies: ['λίστα'],
          proapaitoumenes: [],
          seira: 1,
          lepta_ektimisi: null,
          apodosi_exetasis: null,
        },
      ],
      ekdosi_prompt: 'p2@1',
      dimiourgithike: '2026-10-09',
    }, [arxeio.id, 'Λίστες']);
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await xartis(p, KODIKOS);

    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) throw new Error('aπέτυχε');
    expect(llm.aitimata).toHaveLength(1);
    expect(apotelesma.timi.enotites).toHaveLength(1);
    expect(await apothiki.yparxei(arxeio_xarti(KODIKOS))).toBe(true);
  });

  it('αρνείται χάρτη με κύκλο προαπαιτούμενων (μηδέν κύκλο, §4 βήμα 6)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_perigramma(apothiki, PERIGRAMMA_ANTISKEPSI.tmimata);
    const enotita = (id: string, apo: number) => ({
      id,
      titlos: id,
      piges: [{ arxeio_id: arxeio.id, apo, eos: apo + 1 }],
      ennoies: [],
      proapaitoumenes: [{ enotita_id: id === 'a' ? 'b' : 'a', isxys: 'isxyri' as const }],
      seira: 1,
      lepta_ektimisi: null,
      apodosi_exetasis: null,
    });
    llm.orise({
      kodikos_mathimatos: KODIKOS,
      enotites: [enotita('a', 1), enotita('b', 2)],
      ekdosi_prompt: 'p2@1',
      dimiourgithike: '2026-10-09',
    });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await xartis(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
    expect(await apothiki.yparxei(arxeio_xarti(KODIKOS))).toBe(false);
  });

  it('χωρίς περιγράμματα επιστρέφει DEN_VRETHIKE χωρίς κλήση LLM', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await xartis(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DEN_VRETHIKE');
    expect(llm.fortiseis).toBe(0);
  });

  it('λείπει το περίγραμμα ενός αρχείου → συνεχίζει με τα άλλα (L39)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio1 = await these_perigramma(apothiki, PERIGRAMMA_ANTISKEPSI.tmimata);
    const arxeio2 = await these_arxeio_keimeno(apothiki, [
      selida(1, 'ένα δέντρο έχει ρίζα', arxeio_test('allo.docx').id),
    ]);
    await grapse_json(apothiki, arxeio_eurethriou(KODIKOS), [arxeio1, arxeio2]);

    llm.orise({
      kodikos_mathimatos: KODIKOS,
      enotites: [
        {
          id: 'en1',
          titlos: 'Λίστες',
          piges: [{ arxeio_id: arxeio1.id, apo: 1, eos: 2 }],
          ennoies: ['λίστα'],
          proapaitoumenes: [],
          seira: 1,
          lepta_ektimisi: null,
          apodosi_exetasis: null,
        },
      ],
      ekdosi_prompt: 'p2@1',
      dimiourgithike: '2026-10-09',
    });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await xartis(p, KODIKOS);

    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.timi.enotites).toHaveLength(1);
    expect(await apothiki.yparxei(arxeio_xarti(KODIKOS))).toBe(true);
  });

  it('υπάρχουν αρχεία αλλά δεν υπάρχουν περιγράμματα → DEN_VRETHIKE (L45)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [selida(1, 'μια λίστα', arxeio_test(DIADROMI).id)]);
    await grapse_json(apothiki, arxeio_eurethriou(KODIKOS), [arxeio]);

    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await xartis(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DEN_VRETHIKE');
    expect(llm.fortiseis).toBe(0);
  });

  it('αποτυχία μοντέλου LLM → σφάλμα, όχι ημιτελές αποτέλεσμα (L64)', async () => {
    const apothiki = new MnimiApothiki();
    await these_perigramma(apothiki, PERIGRAMMA_ANTISKEPSI.tmimata);
    const p = ftiaxe_eisodos_me_llm(apothiki, new ArgiosLlm(), new KatagrafiDiamnemata());

    const apotelesma = await xartis(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DEN_VRETHIKE');
    expect(await apothiki.yparxei(arxeio_xarti(KODIKOS))).toBe(false);
  });

  it('αποτυχία επικύρωσης → σφάλμα, όχι ημιτελές αποτέλεσμα (L74)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_perigramma(apothiki, PERIGRAMMA_ANTISKEPSI.tmimata);
    llm.orise({
      kodikos_mathimatos: KODIKOS,
      enotites: [
        {
          id: 'en1',
          titlos: 'Λίστες',
          piges: [{ arxeio_id: arxeio.id, apo: 1, eos: 2 }],
          ennoies: [],
          proapaitoumenes: [],
          seira: 1,
          lepta_ektimisi: null,
          apodosi_exetasis: null,
        },
        {
          id: 'en1',
          titlos: 'Λίστες',
          piges: [{ arxeio_id: arxeio.id, apo: 1, eos: 2 }],
          ennoies: [],
          proapaitoumenes: [],
          seira: 2,
          lepta_ektimisi: null,
          apodosi_exetasis: null,
        },
      ],
      ekdosi_prompt: 'p2@1',
      dimiourgithike: '2026-10-09',
    });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await xartis(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
    expect(await apothiki.yparxei(arxeio_xarti(KODIKOS))).toBe(false);
  });

  it('πολλοί κύκλοι (> όριο) → αποτυχία ελέγχου γράφου (L86)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_perigramma(apothiki, PERIGRAMMA_ANTISKEPSI.tmimata);
    const enotites: unknown[] = [
      { id: 'a1', titlos: 'Α1', piges: [{ arxeio_id: arxeio.id, apo: 1, eos: 2 }], ennoies: [], proapaitoumenes: [{ enotita_id: 'a12', isxys: 'isxyri' as const }], seira: 1, lepta_ektimisi: null, apodosi_exetasis: null },
    ];
    for (let i = 2; i <= 12; i += 1) {
      const proap = ['a1'];
      for (let j = 1; j < i - 1; j += 1) proap.push(`a${j + 1}`);
      enotites.push({
        id: `a${i}`,
        titlos: `A${i}`,
        piges: [{ arxeio_id: arxeio.id, apo: 1, eos: 2 }],
        ennoies: [],
        proapaitoumenes: proap.map((id) => ({ enotita_id: id, isxys: 'isxyri' as const })),
        seira: i,
        lepta_ektimisi: null,
        apodosi_exetasis: null,
      });
    }
    llm.orise({
      kodikos_mathimatos: KODIKOS,
      enotites,
      ekdosi_prompt: 'p2@1',
      dimiourgithike: '2026-10-09',
    });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await xartis(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
    expect(await apothiki.yparxei(arxeio_xarti(KODIKOS))).toBe(false);
  });

  it('αποτυχία εγγραφής → σφάλμα, όχι ημιτελές αποτέλεσμα (L118)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_perigramma(apothiki, PERIGRAMMA_ANTISKEPSI.tmimata);
    llm.orise({
      kodikos_mathimatos: KODIKOS,
      enotites: [
        {
          id: 'en1',
          titlos: 'Λίστες',
          piges: [{ arxeio_id: arxeio.id, apo: 1, eos: 2 }],
          ennoies: [],
          proapaitoumenes: [],
          seira: 1,
          lepta_ektimisi: null,
          apodosi_exetasis: null,
        },
      ],
      ekdosi_prompt: 'p2@1',
      dimiourgithike: '2026-10-09',
    });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());
    apothiki.grapse_keimeno = async () => apotyxia('DIKTYO', 'Δεν γίνεται εγγραφή');

    const apotelesma = await xartis(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DIKTYO');
    expect(await apothiki.yparxei(arxeio_xarti(KODIKOS))).toBe(false);
  });
});

describe('megethi', () => {
  async function these_xartis(apothiki: MnimiApothiki, arxeio: Arxeio, apo: number, eos: number): Promise<void> {
    const gram = await grapse_json(apothiki, arxeio_xarti(KODIKOS), {
      kodikos_mathimatos: KODIKOS,
      enotites: [
        {
          id: 'en1',
          titlos: 'Λίστες',
          piges: [{ arxeio_id: arxeio.id, apo, eos }],
          ennoies: [],
          proapaitoumenes: [],
          seira: 1,
          lepta_ektimisi: null,
          apodosi_exetasis: null,
        },
      ],
      ekdosi_prompt: 'p2@1',
      dimiourgithike: '2026-10-09',
    });
    if (!gram.ok) throw new Error('aπέτυχε');
  }

  it('συμπληρώνει τα λεπτά deterministic χωρίς καμία κλήση LLM', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων με πολλές λέξεις εδώ', arxeio_test(DIADROMI).id),
    ]);
    const tmimata = [{ titlos: 'Λίστες', selides: { apo: 1, eos: 1 }, typos: 'theoria', ennoies: [], proapaitoumena: [] }];
    const per = await grapse_json(apothiki, arxeio_perigrammatos(KODIKOS, arxeio.id), {
      ...PERIGRAMMA_ANTISKEPSI,
      arxeio_id: arxeio.id,
      tmimata,
    });
    if (!per.ok) throw new Error('aπέτυχε');
    await these_xartis(apothiki, arxeio, 1, 1);
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.timi.enotites[0]?.lepta_ektimisi).toBeGreaterThan(0);
    expect(llm.fortiseis).toBe(0);
  });

  it('δεύτερη εκτέλεση δίνει ακριβώς τα ίδια λεπτά (ντετερμινισμός)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων με πολλές λέξεις εδώ', arxeio_test(DIADROMI).id),
    ]);
    const per = await gripse_perigramma(apothiki, arxeio);
    if (!per) throw new Error('aπέτυχε');
    await these_xartis(apothiki, arxeio, 1, 1);
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const proti = await megethi(p, KODIKOS);
    const defteri = await megethi(p, KODIKOS);

    expect(proti.ok && defteri.ok).toBe(true);
    if (!proti.ok || !defteri.ok) throw new Error('aπέτυχε');
    expect(defteri.timi).toEqual(proti.timi);
  });

  it('χωρίς χάρτη επιστρέφει DEN_VRETHIKE', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DEN_VRETHIKE');
  });

  it('σφάλμα ευρετηρίου → σφάλμα (L78)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = arxeio_test(DIADROMI);
    await grapse_json(apothiki, arxeio_eurethriou(KODIKOS), [arxeio]);
    await these_xartis(apothiki, arxeio, 1, 1);
    // Σπάω μόνο το ευρετήριο: ο χάρτης είναι έγκυρος.
    await apothiki.grapse_keimeno(arxeio_eurethriou(KODIKOS), 'δεν είναι JSON');

    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
    // Ο χάρτης δεν ξαναγράφεται: παραμένει όπως τον έγραψε ο `xartis`.
    const gram = await apothiki.diavase_keimeno(arxeio_xarti(KODIKOS));
    if (!gram.ok) throw new Error('aπέτυχε');
    expect(JSON.parse(gram.timi).enotites[0]?.lepta_ektimisi).toBe(null);
  });

  /** Πλήρες υλικό (κείμενο + περίγραμμα + χάρτης): μόνο η επέκταση κρίνει αν μετράει στα λεπτά. */
  async function lepta_gia_arxeio(diadromi: string): Promise<number | null | undefined> {
    const apothiki = new MnimiApothiki();
    const arxeio = arxeio_test(diadromi);
    await grapse_json(apothiki, arxeio_eurethriou(KODIKOS), [arxeio]);
    await grapse_json(apothiki, arxeio_keimenou(KODIKOS, arxeio.id), [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων με πολλές λέξεις εδώ', arxeio.id),
    ]);
    await grapse_json(apothiki, arxeio_perigrammatos(KODIKOS, arxeio.id), {
      arxeio_id: arxeio.id,
      titlos: 'Δομές δεδομένων',
      tmimata: [
        { titlos: 'Λίστες', selides: { apo: 1, eos: 1 }, typos: 'theoria', ennoies: [], proapaitoumena: [] },
      ],
    });
    await these_xartis(apothiki, arxeio, 1, 1);
    const p = ftiaxe_eisodos(apothiki, new LigmaArchiou(), new KatagrafiDiamnemata());

    const apotelesma = await megethi(p, KODIKOS);

    if (!apotelesma.ok) throw new Error(apotelesma.sfalma.minima);
    return apotelesma.timi.enotites[0]?.lepta_ektimisi;
  }

  it('επέκταση εκτός allowlist (.zip) → παραλείπεται ακόμη και με υπάρχον περίγραμμα (L88)', async () => {
    expect(await lepta_gia_arxeio('dokimio.zip')).toBe(0);
  });

  it.each(['dokimio.txt', 'dokimio.pdf', 'dokimio.pptx', 'dokimio.docx'])(
    'εξαγώγιμο αρχείο %s → lepta_ektimisi > 0 (δεν χάνεται από το πλάνο)',
    async (diadromi) => {
      expect(await lepta_gia_arxeio(diadromi)).toBeGreaterThan(0);
    }
  );

  it('λείπει το perigramma → παραλείπεται (L94)', async () => {
    const apothiki = new MnimiApothiki();
    const arxeio = arxeio_test(DIADROMI);
    await grapse_json(apothiki, arxeio_eurethriou(KODIKOS), [arxeio]);
    await these_xartis(apothiki, arxeio, 1, 1);
    const p = ftiaxe_eisodos(apothiki, new LigmaArchiou(), new KatagrafiDiamnemata());

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.timi.enotites[0]?.lepta_ektimisi).toBe(0);
  });

  it('αποτυχία εγγραφής → σφάλμα (L115)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων με πολλές λέξεις εδώ', arxeio_test(DIADROMI).id),
    ]);
    const tmimata = [{ titlos: 'Λίστες', selides: { apo: 1, eos: 1 }, typos: 'theoria', ennoies: [], proapaitoumena: [] }];
    await grapse_json(apothiki, arxeio_perigrammatos(KODIKOS, arxeio.id), {
      ...PERIGRAMMA_ANTISKEPSI,
      arxeio_id: arxeio.id,
      tmimata,
    });
    await these_xartis(apothiki, arxeio, 1, 1);
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());
    apothiki.grapse_keimeno = async () => apotyxia('DIKTYO', 'Δεν γίνεται εγγραφή');

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DIKTYO');
  });

  it('ενότητα χωρίς υλικό → 0 λεπτά (L141)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων με πολλές λέξεις εδώ', arxeio_test(DIADROMI).id),
    ]);
    await these_xartis(apothiki, arxeio, 5, 6);
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.timi.enotites[0]?.lepta_ektimisi).toBe(0);
  });

  it('συντελεστής λέξεων αρνητικός → σφάλμα (L170)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = arxeio_test(DIADROMI);
    await grapse_json(apothiki, arxeio_eurethriou(KODIKOS), [arxeio]);
    const per = await grapse_json(apothiki, arxeio_perigrammatos(KODIKOS, arxeio.id), {
      ...PERIGRAMMA_ANTISKEPSI,
      arxeio_id: arxeio.id,
      tmimata: [{ titlos: 'Λίστες', selides: { apo: 1, eos: 1 }, typos: 'theoria', ennoies: [], proapaitoumena: [] }],
    });
    if (!per.ok) throw new Error('aπέτυχε');
    await apothiki.grapse_keimeno(
      arxeio_keimenou(KODIKOS, arxeio.id),
      JSON.stringify([{ arxeio_id: arxeio.id, arithmos: 1, keimeno: 'μια λίστα', lekseis: -1, xoris_keimeno: false }])
    );
    await these_xartis(apothiki, arxeio, 1, 1);
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
  });

  it('δεν διαβάζεται το κείμενο → DEN_VRETHIKE (L191)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = arxeio_test(DIADROMI);
    await grapse_json(apothiki, arxeio_eurethriou(KODIKOS), [arxeio]);
    await these_xartis(apothiki, arxeio, 1, 1);
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());
    apothiki.diavase_keimeno = async () => apotyxia('DEN_VRETHIKE', 'Δεν υπάρχει κείμενο');

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DEN_VRETHIKE');
  });

  it('κείμενο όχι λίστα → MI_EGKYRO_SXIMA (L200)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = arxeio_test(DIADROMI);
    await grapse_json(apothiki, arxeio_eurethriou(KODIKOS), [arxeio]);
    const per = await grapse_json(apothiki, arxeio_perigrammatos(KODIKOS, arxeio.id), {
      ...PERIGRAMMA_ANTISKEPSI,
      arxeio_id: arxeio.id,
      tmimata: [{ titlos: 'Λίστες', selides: { apo: 1, eos: 1 }, typos: 'theoria', ennoies: [], proapaitoumena: [] }],
    });
    if (!per.ok) throw new Error('aπέτυχε');
    await these_xartis(apothiki, arxeio, 1, 1);
    // Το κείμενο δεν είναι λίστα σελίδων: `diavase_keimeno_arxeiou` το πετυχαίνει.
    await apothiki.grapse_keimeno(arxeio_keimenou(KODIKOS, arxeio.id), JSON.stringify({ not: 'list' }));
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
  });

  it('perigramma εκτός εύρους πηγής → παραλείπεται (L48, L158)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων με πολλές λέξεις εδώ', arxeio_test(DIADROMI).id),
    ]);
    await these_xartis(apothiki, arxeio, 1, 3);
    await grapse_json(apothiki, arxeio_perigrammatos(KODIKOS, arxeio.id), {
      ...PERIGRAMMA_ANTISKEPSI,
      arxeio_id: arxeio.id,
      tmimata: [{ titlos: 'Λίστες', selides: { apo: 2, eos: 4 }, typos: 'theoria', ennoies: [], proapaitoumena: [] }],
    });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.timi.enotites[0]?.lepta_ektimisi).toBe(0);
  });

  it('perigramma τελείως εκτός εύρους πηγής → L49', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = await these_arxeio_keimeno(apothiki, [
      selida(1, 'μια λίστα είναι μια ακολουθία στοιχείων με πολλές λέξεις εδώ', arxeio_test(DIADROMI).id),
    ]);
    await these_xartis(apothiki, arxeio, 1, 3);
    await grapse_json(apothiki, arxeio_perigrammatos(KODIKOS, arxeio.id), {
      ...PERIGRAMMA_ANTISKEPSI,
      arxeio_id: arxeio.id,
      tmimata: [{ titlos: 'Λίστες', selides: { apo: 5, eos: 6 }, typos: 'theoria', ennoies: [], proapaitoumena: [] }],
    });
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.timi.enotites[0]?.lepta_ektimisi).toBe(0);
  });

  it('δεν διαβάζεται το κείμενο του αρχείου → DEN_VRETHIKE (L191)', async () => {
    const apothiki = new MnimiApothiki();
    const llm = new LigmaArchiou();
    const arxeio = arxeio_test(DIADROMI);
    await grapse_json(apothiki, arxeio_eurethriou(KODIKOS), [arxeio]);
    await grapse_json(apothiki, arxeio_perigrammatos(KODIKOS, arxeio.id), {
      ...PERIGRAMMA_ANTISKEPSI,
      arxeio_id: arxeio.id,
      tmimata: [{ titlos: 'Λίστες', selides: { apo: 1, eos: 1 }, typos: 'theoria', ennoies: [], proapaitoumena: [] }],
    });
    await these_xartis(apothiki, arxeio, 1, 1);
    const p = ftiaxe_eisodos(apothiki, llm, new KatagrafiDiamnemata());

    const apotelesma = await megethi(p, KODIKOS);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('aπέτυχε');
    expect(apotelesma.sfalma.kodikos).toBe('DEN_VRETHIKE');
  });
});

async function gripse_perigramma(apothiki: MnimiApothiki, arxeio: Arxeio): Promise<boolean> {
  const gram = await grapse_json(apothiki, arxeio_perigrammatos(KODIKOS, arxeio.id), {
    ...PERIGRAMMA_ANTISKEPSI,
    arxeio_id: arxeio.id,
    tmimata: [{ titlos: 'Λίστες', selides: { apo: 1, eos: 1 }, typos: 'theoria', ennoies: [], proapaitoumena: [] }],
  });
  return gram.ok;
}
