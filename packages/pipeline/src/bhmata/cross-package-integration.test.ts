/**
 * Διαπακετική δοκιμή ολοκλήρωσης: ΠΡΑΓΜΑΤΙΚΟΙ adapters από άκρη σε άκρη.
 *
 * eclass (login + crawl) → adapters-node (fetch, cookie jar, λήψη, filesystem) →
 * pipeline (sygxronismos → exagogi → megethi) → extract (pdf/txt), πάνω σε δύο
 * πραγματικούς `node:http` servers στο loopback και προσωρινό φάκελο. Κανένα mock:
 * μόνο το περιεχόμενο των servers είναι συνθετικό. Το LLM δεν συμμετέχει· τα δύο
 * JSON που θα παρήγαγε (περίγραμμα, χάρτης) γράφονται ως δεδομένα πριν το `megethi`.
 */

import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { createServer, type IncomingHttpHeaders, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NodeFetchHttpPyli, NodeFsApothiki, NodeKatevasmaPyli } from '@dps/adapters-node';
import { DpsEclassPyli, TopikiSyndesi } from '@dps/eclass';
import type { EisodosPipeline } from '../porte.js';
import { ARXEIO_MATHIMATON, arxeio_perigrammatos, arxeio_xarti, diadromi_arxeiou } from '../statheroi.js';
import { diavase_arxeia, diavase_keimeno, ftiaxe_arxeio_id, grapse_json } from '../grammata/apothiki-json.js';
import { buildPdf } from '../testing/fixtures-arxeia.js';
import { ArgiosLlm, KatagrafiDiamnemata } from '../testing/voirtheia.js';
import { anakalypsi } from './anakalypsi.js';
import { exagogi } from './exagogi.js';
import { megethi } from './megethi.js';
import { sygxronismos } from './sygxronismos.js';
import { syndesi } from './syndesi.js';

const KODIKOS = 'CS101';
const KODIKOS_LIGMENO = 'CS999';
const XRISTIS = 'synthetikos-foititis';
const SYNTHIMATIKO = 'synthetiko-synthimatiko';
const CSRF = 'csrf-synthetiko';
/** Με κόμμα μέσα στην ημερομηνία: το σημείο όπου έσπαγε ο διαχωρισμός των cookies. */
const LIXI_COOKIE = 'Expires=Wed, 21 Oct 2037 07:28:00 GMT';
const KEIMENO_TXT = 'Η στοίβα λειτουργεί με πολιτική LIFO και η ώθηση έχει πολυπλοκότητα O(1).\n'.repeat(12);

interface Aitima {
  readonly methodos: string;
  readonly diadromi: string;
  readonly kefalides: IncomingHttpHeaders;
}

interface Diakomistis {
  readonly server: Server;
  readonly url: string;
  readonly aitimata: Aitima[];
}

async function xekina(
  host: string,
  xeiristis: (aitima: IncomingMessage, apantisi: ServerResponse, soma: string) => void
): Promise<Diakomistis> {
  const aitimata: Aitima[] = [];
  const server = createServer((aitima, apantisi) => {
    aitimata.push({
      methodos: aitima.method ?? '',
      diadromi: decodeURIComponent(aitima.url ?? ''),
      kefalides: aitima.headers,
    });
    const kommatia: Buffer[] = [];
    aitima.on('data', (kommati: Buffer) => kommatia.push(kommati));
    aitima.on('end', () => xeiristis(aitima, apantisi, Buffer.concat(kommatia).toString('utf8')));
  });
  await new Promise<void>((resolve) => server.listen(0, host, resolve));
  const { port } = server.address() as AddressInfo;
  return { server, url: `http://${host}:${port}`, aitimata };
}

async function stamata(diakomistis: Diakomistis): Promise<void> {
  diakomistis.server.closeAllConnections();
  await new Promise<void>((resolve) => diakomistis.server.close(() => resolve()));
}

function cookies(aitima: Pick<IncomingMessage, 'headers'>): Map<string, string> {
  return new Map(
    (aitima.headers.cookie ?? '')
      .split(';')
      .map((meros) => meros.trim().split('='))
      .filter((zeugari): zeugari is [string, string] => zeugari.length === 2)
  );
}

function sha256(dedomena: Uint8Array): string {
  return createHash('sha256').update(dedomena).digest('hex');
}

function html(apantisi: ServerResponse, soma: string, katastasi = 200): void {
  apantisi.writeHead(katastasi, { 'content-type': 'text/html; charset=utf-8' }).end(soma);
}

const FORMA_SYNDESIS = `<form method="post" action="/main/index.php">
  <input type="hidden" name="token" value="${CSRF}">
  <input type="text" name="uname"><input type="password" name="pass">
  <button type="submit" name="submit" value="enter">Είσοδος</button></form>`;

describe('ολοκλήρωση eclass + adapters-node + extract + pipeline (πραγματικά sockets και δίσκος)', () => {
  let lms: Diakomistis;
  let cdn: Diakomistis;
  let riza: string;
  const pdf = buildPdf([
    'Stack LIFO page one explains push and pop operations in detail',
    'Queue FIFO page two explains enqueue and dequeue operations',
  ]);
  const txt = new TextEncoder().encode(KEIMENO_TXT);
  const eksoteriko = new TextEncoder().encode('Εξωτερικό βοήθημα για αλγορίθμους ταξινόμησης.\n'.repeat(5));

  beforeEach(async () => {
    riza = await mkdtemp(join(tmpdir(), 'dps-cross-package-'));

    // Άλλο origin ΚΑΙ άλλο hostname: τα cookies δεν ξεχωρίζουν από τη θύρα (RFC 6265).
    cdn = await xekina('localhost', (aitima, apantisi) => {
      if (aitima.url === '/blob/dialeksi.pdf') {
        apantisi.writeHead(200, { 'content-type': 'application/pdf' }).end(pdf);
        return;
      }
      if (aitima.url === '/koino/eksoteriko.txt') {
        apantisi.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end(eksoteriko);
        return;
      }
      apantisi.writeHead(404).end();
    });

    lms = await xekina('127.0.0.1', (aitima, apantisi, soma) => {
      const { pathname } = new URL(aitima.url ?? '/', 'http://127.0.0.1');
      const diadromi = decodeURIComponent(pathname);
      const zakari = cookies(aitima);

      if (diadromi === '/main/login_form.php') {
        apantisi.setHeader('set-cookie', `eclass_csrf=${CSRF}; Path=/; HttpOnly`);
        html(apantisi, FORMA_SYNDESIS);
        return;
      }
      if (diadromi === '/main/index.php' && aitima.method === 'POST') {
        const pedia = new URLSearchParams(soma);
        const egkyro =
          zakari.get('eclass_csrf') === CSRF &&
          pedia.get('token') === CSRF &&
          pedia.get('uname') === XRISTIS &&
          pedia.get('pass') === SYNTHIMATIKO;
        if (!egkyro) {
          html(apantisi, `<div class="alert alert-danger">Λάθος κωδικός</div>${FORMA_SYNDESIS}`);
          return;
        }
        // Δύο Set-Cookie με Expires πάνω στο 302: ο adapter τα ενώνει με κόμμα.
        apantisi.writeHead(302, {
          location: '/main/portfolio.php',
          'set-cookie': [
            `PHPSESSID=synedria-1; ${LIXI_COOKIE}; Path=/; HttpOnly`,
            `eclass_node=komvos-7; ${LIXI_COOKIE}; Path=/`,
          ],
        });
        apantisi.end();
        return;
      }

      // Από εδώ και κάτω απαιτούνται ΚΑΙ ΤΑ ΔΥΟ cookies της σύνδεσης.
      if (zakari.get('PHPSESSID') !== 'synedria-1' || zakari.get('eclass_node') !== 'komvos-7') {
        html(apantisi, FORMA_SYNDESIS);
        return;
      }
      switch (diadromi) {
        case '/main/portfolio.php':
          html(
            apantisi,
            `<a href="/courses/${KODIKOS}/">Δομές Δεδομένων</a><a href="/courses/${KODIKOS_LIGMENO}/">Ληγμένο Μάθημα</a>`
          );
          return;
        case `/courses/${KODIKOS}/document/`:
          html(
            apantisi,
            `<table>
              <tr><td><a href="/files/dialeksi.pdf">Διάλεξη 1.pdf</a></td><td>2 KB</td><td>2026-10-01</td></tr>
              <tr><td><a href="/files/simeioseis.txt">σημειώσεις.txt</a></td><td>1 KB</td><td>2026-10-02</td></tr>
              <tr><td><a href="${cdn.url}/koino/eksoteriko.txt">εξωτερικό.txt</a></td><td>1 KB</td><td>2026-10-03</td></tr>
            </table>`
          );
          return;
        case `/courses/${KODIKOS_LIGMENO}/document/`:
          html(
            apantisi,
            '<table><tr><td><a href="/files/ligmeno.pdf">ληγμένο.pdf</a></td><td>2 KB</td><td>2026-10-01</td></tr></table>'
          );
          return;
        case '/files/dialeksi.pdf':
          apantisi.writeHead(302, {
            location: `${cdn.url}/blob/dialeksi.pdf`,
            'set-cookie': 'lipsi=mystiko-tou-lms; Path=/',
          });
          apantisi.end();
          return;
        case '/files/simeioseis.txt':
          apantisi.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end(txt);
          return;
        case '/files/ligmeno.pdf':
          html(apantisi, `<html><body>Η συνεδρία έληξε ${FORMA_SYNDESIS}</body></html>`);
          return;
        default:
          apantisi.writeHead(404).end();
      }
    });
  });

  afterEach(async () => {
    await stamata(lms);
    await stamata(cdn);
    await rm(riza, { recursive: true, force: true });
  });

  function ftiaxe_roi(kodikos = SYNTHIMATIKO): { p: EisodosPipeline; llm: ArgiosLlm; katagrafi: KatagrafiDiamnemata } {
    const llm = new ArgiosLlm();
    const katagrafi = new KatagrafiDiamnemata();
    const p: EisodosPipeline = {
      eclass: new DpsEclassPyli({
        http: new NodeFetchHttpPyli(),
        stratigiki: new TopikiSyndesi({ onoma_xristi: XRISTIS, kodikos, base_url: lms.url }),
        base_url: lms.url,
      }),
      apothiki: new NodeFsApothiki(riza),
      katevasma: new NodeKatevasmaPyli(riza),
      llm,
      mystika: { pare: async () => null, vale: async () => undefined, svise: async () => undefined },
      rologi: { tora: () => new Date() },
      katagrafi,
      riza: '',
    };
    return { p, llm, katagrafi };
  }

  it('login → ανακάλυψη → λήψη → εξαγωγή → λεπτά μελέτης, με ακέραια bytes και μηδέν διαρροή', async () => {
    const { p, llm, katagrafi } = ftiaxe_roi();

    expect(await syndesi(p)).toEqual({ ok: true, timi: undefined });
    const mathimata = await anakalypsi(p);
    expect(mathimata.ok && mathimata.timi.map((m) => [m.kodikos, m.titlos])).toEqual([
      [KODIKOS, 'Δομές Δεδομένων'],
      [KODIKOS_LIGMENO, 'Ληγμένο Μάθημα'],
    ]);
    expect(JSON.parse(await readFile(join(riza, ARXEIO_MATHIMATON), 'utf8'))).toHaveLength(2);

    expect(await sygxronismos(p, KODIKOS)).toEqual({ ok: true, timi: { megaliteres: 3 } });

    // Ακεραιότητα: bytes που σέρβιρε ο server === bytes στον δίσκο === hash στο ευρετήριο.
    const eurethrio = await diavase_arxeia(p.apothiki, p.riza, KODIKOS);
    if (!eurethrio.ok) throw new Error(eurethrio.sfalma.minima);
    const anamenomena = new Map([
      ['Διάλεξη 1.pdf', pdf],
      ['σημειώσεις.txt', txt],
      ['εξωτερικό.txt', eksoteriko],
    ]);
    expect(new Set(eurethrio.timi.map((a) => a.diadromi))).toEqual(new Set(anamenomena.keys()));
    for (const [diadromi, bytes] of anamenomena) {
      const ston_disko = await readFile(join(riza, diadromi_arxeiou(KODIKOS, diadromi)));
      expect(sha256(ston_disko)).toBe(sha256(bytes));
      expect(eurethrio.timi.find((a) => a.diadromi === diadromi)?.sha256).toBe(sha256(bytes));
    }

    // Το LMS πήρε τα cookies στη λήψη· το CDN δεν πήρε τίποτα, ούτε μετά από redirect.
    const lipsi_lms = lms.aitimata.filter((a) => a.diadromi.startsWith('/files/'));
    expect(lipsi_lms).toHaveLength(2);
    for (const aitima of lipsi_lms) {
      expect(aitima.kefalides.cookie).toContain('PHPSESSID=synedria-1');
      expect(aitima.kefalides.cookie).toContain('eclass_node=komvos-7');
    }
    expect(cdn.aitimata.map((a) => a.diadromi).sort()).toEqual(['/blob/dialeksi.pdf', '/koino/eksoteriko.txt']);
    for (const aitima of cdn.aitimata) {
      expect(aitima.kefalides.cookie).toBeUndefined();
      expect(aitima.kefalides.authorization).toBeUndefined();
    }

    expect(await exagogi(p, KODIKOS)).toMatchObject({ ok: true, timi: { megaliteres: 3 } });
    const id_pdf = ftiaxe_arxeio_id(KODIKOS, 'Διάλεξη 1.pdf');
    const id_txt = ftiaxe_arxeio_id(KODIKOS, 'σημειώσεις.txt');
    const selides_pdf = await diavase_keimeno(p.apothiki, p.riza, KODIKOS, id_pdf);
    const selides_txt = await diavase_keimeno(p.apothiki, p.riza, KODIKOS, id_txt);
    if (!selides_pdf.ok || !selides_txt.ok) throw new Error('λείπει το εξαγόμενο κείμενο');
    expect(selides_pdf.timi).toHaveLength(2);
    expect(selides_pdf.timi[0]?.keimeno).toContain('Stack LIFO');
    expect(selides_pdf.timi[1]?.keimeno).toContain('Queue FIFO');
    expect(selides_txt.timi[0]?.keimeno).toContain('πολυπλοκότητα O(1)');

    const enotites = [
      { id: 'pdf', arxeio_id: id_pdf, eos: 2 },
      { id: 'txt', arxeio_id: id_txt, eos: selides_txt.timi.length },
    ];
    for (const { arxeio_id, eos } of enotites) {
      await grapse_json(p.apothiki, arxeio_perigrammatos(KODIKOS, arxeio_id), {
        arxeio_id,
        titlos: 'Στοίβες',
        tmimata: [{ titlos: 'Στοίβες', selides: { apo: 1, eos }, typos: 'theoria', ennoies: [], proapaitoumena: [] }],
      });
    }
    await grapse_json(p.apothiki, arxeio_xarti(KODIKOS), {
      kodikos_mathimatos: KODIKOS,
      enotites: enotites.map(({ id, arxeio_id, eos }, thesi) => ({
        id,
        titlos: id,
        piges: [{ arxeio_id, apo: 1, eos }],
        ennoies: [],
        proapaitoumenes: [],
        seira: thesi + 1,
        lepta_ektimisi: null,
        apodosi_exetasis: null,
      })),
      ekdosi_prompt: 'p2@1',
      dimiourgithike: '2026-10-09',
    });
    const lepta = await megethi(p, KODIKOS);
    if (!lepta.ok) throw new Error(lepta.sfalma.minima);
    expect(lepta.timi.enotites.map((e) => e.id)).toEqual(['pdf', 'txt']);
    for (const enotita of lepta.timi.enotites) {
      expect(enotita.lepta_ektimisi).toBeGreaterThan(0);
    }

    expect(llm.kliseis).toBe(0);
    expect(katagrafi.sfalmata).toEqual([]);
  });

  it('δεύτερος συγχρονισμός χωρίς αλλαγές: καμία νέα λήψη και καμία νέα σύνδεση', async () => {
    const { p } = ftiaxe_roi();
    expect((await sygxronismos(p, KODIKOS)).ok).toBe(true);
    const lipseis = (): number => lms.aitimata.filter((a) => a.diadromi.startsWith('/files/')).length;
    const posts = (): number => lms.aitimata.filter((a) => a.methodos === 'POST').length;
    expect([lipseis(), cdn.aitimata.length, posts()]).toEqual([2, 2, 1]);

    expect(await sygxronismos(p, KODIKOS)).toEqual({ ok: true, timi: { megaliteres: 0 } });

    expect([lipseis(), cdn.aitimata.length, posts()]).toEqual([2, 2, 1]);
  });

  it('σελίδα login (200 text/html) στη θέση PDF → AUTH_APOTYXIA, χωρίς αρχείο, .tmp ή ευρετήριο', async () => {
    const { p } = ftiaxe_roi();

    const apotelesma = await sygxronismos(p, KODIKOS_LIGMENO);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('έπρεπε να αποτύχει');
    expect(apotelesma.sfalma.kodikos).toBe('AUTH_APOTYXIA');
    expect(apotelesma.sfalma.minima).toContain('ληγμένο.pdf');
    expect(await readdir(join(riza, KODIKOS_LIGMENO, 'arxeia'))).toEqual([]);
    expect(existsSync(join(riza, KODIKOS_LIGMENO, '.spoudes'))).toBe(false);
  });

  it('λάθος κωδικός → AUTH_APOTYXIA με ΕΝΑ μόνο POST και χωρίς το συνθηματικό σε μήνυμα ή log', async () => {
    const { p, katagrafi } = ftiaxe_roi('lathos-kodikos');

    const apotelesma = await syndesi(p);

    expect(apotelesma.ok).toBe(false);
    if (apotelesma.ok) throw new Error('έπρεπε να αποτύχει');
    expect(apotelesma.sfalma.kodikos).toBe('AUTH_APOTYXIA');
    expect(lms.aitimata.filter((a) => a.methodos === 'POST')).toHaveLength(1);
    expect(JSON.stringify([apotelesma, katagrafi.sfalmata])).not.toContain('lathos-kodikos');
    expect(await readdir(riza)).toEqual([]);
  });
});
