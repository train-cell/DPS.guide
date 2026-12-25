import { describe, expect, it } from 'vitest';
import type { EisodosPipeline } from '@dps/pipeline';
import { trexe_panepistimia } from './entole-panepistimia.js';

function parastates(): EisodosPipeline {
  return {
    eclass: {
      syndesi: async () => ({ ok: false } as never),
      fere_mathimata: async () => ({ ok: false } as never),
      fere_dentro_arxeion: async () => ({ ok: false } as never),
    },
    apothiki: {
      grapse_keimeno: async () => ({ ok: false } as never),
      diavase_keimeno: async () => ({ ok: false } as never),
    },
    katevasma: { katevase: async () => ({ ok: false } as never) },
    llm: {
      montelo: 'gemini-ypokpisteio',
      parage_json: async () => ({ ok: false } as never),
      parage_keimeno: async () => ({ ok: false } as never),
    },
    mystika: {
      vale: async () => ({ ok: false } as never),
      pare: async () => null,
    },
    rologi: { tora: () => new Date('2026-10-09T10:00:00.000Z') },
    katagrafi: { pliroforia: () => undefined, proeidopoiisi: () => undefined, sfalma: () => undefined },
    riza: '/riza-upokpistea',
  } as unknown as EisodosPipeline;
}

describe('trexe_panepistimia — πραγματικός κατάλογος (0 mocks)', () => {
  it('χωρίς όρο επιστρέφει τον πραγματικό κατάλογο ελληνικών πανεπιστημίων', async () => {
    const apotelesma = await trexe_panepistimia(parastates(), []);
    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) return;
    expect(apotelesma.timi.eidos).toBe('plirofories');
    if (apotelesma.timi.eidos === 'plirofories') {
      expect(apotelesma.timi.minima).toContain('Πανεπιστήμιο Πειραιώς');
    }
  });

  it('με ανύπαρκτο όρο αναζήτησης δίνει σαφές μήνυμα κενού αποτελέσματος', async () => {
    const apotelesma = await trexe_panepistimia(parastates(), ['__anuparkto_idryma_xyz__']);
    expect(apotelesma.ok).toBe(true);
    if (!apotelesma.ok) return;
    expect(apotelesma.timi).toEqual({
      eidos: 'plirofories',
      minima:
        'Δεν βρέθηκαν πανεπιστήμια με όρο αναζήτησης: "__anuparkto_idryma_xyz__". Μπορείς να χρησιμοποιήσεις προσαρμοσμένο URL με τη ρύθμιση ECLASS_BASE_URL.',
    });
  });
});
