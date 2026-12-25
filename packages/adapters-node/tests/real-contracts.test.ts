/**
 * Συμμόρφωση των ΠΡΑΓΜΑΤΙΚΩΝ Node adapters με τα συμβόλαια του πυρήνα: αληθινός
 * δίσκος (προσωρινός φάκελος) και αληθινοί `node:http` servers στο loopback.
 */

import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { createServer, type IncomingHttpHeaders, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apothiki_contract } from '@dps/core/testing';
import { NodeFsApothiki, NodeKatevasmaPyli } from '../src/index.js';

let riza: string;
const servers: Server[] = [];

beforeEach(async () => {
  riza = await mkdtemp(path.join(tmpdir(), 'dps-symvolaia-'));
});

afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  await rm(riza, { recursive: true, force: true });
});

async function xekina(host: string, xeiristis: RequestListener): Promise<string> {
  const server = createServer(xeiristis);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, host, resolve));
  return `http://${host}:${(server.address() as AddressInfo).port}`;
}

describe('συμβόλαιο ApothikiPyli', () => {
  it('το NodeFsApothiki το τηρεί πάνω σε πραγματικό δίσκο', async () => {
    await apothiki_contract(new NodeFsApothiki(riza));

    // Ό,τι έμεινε είναι ακριβώς το ένα αρχείο του συμβολαίου: κανένα .tmp ή .bak.
    const arxeia = await readdir(riza, { recursive: true, withFileTypes: true });
    expect(arxeia.filter((a) => a.isFile()).map((a) => a.name)).toEqual(['themata.txt']);
  });
});

describe('συμβόλαιο KatevasmaPyli', () => {
  it('ακολουθεί redirect σε άλλο origin: σωστά bytes στον δίσκο, κανένα διαπιστευτήριο στον προορισμό', async () => {
    const bytes = new Uint8Array(200_000).map((_, thesi) => (thesi * 31) % 256);
    let proorismos: IncomingHttpHeaders | undefined;
    let afetiria: IncomingHttpHeaders | undefined;
    const cdn = await xekina('localhost', (aitima, apantisi) => {
      proorismos = aitima.headers;
      apantisi.writeHead(200, { 'content-type': 'application/pdf' }).end(bytes);
    });
    const lms = await xekina('127.0.0.1', (aitima, apantisi) => {
      afetiria = aitima.headers;
      apantisi.writeHead(302, { location: `${cdn}/arxeio`, 'set-cookie': 'lipsi=1; Path=/' }).end();
    });

    const apotelesma = await new NodeKatevasmaPyli(riza).katevase(`${lms}/arxeio`, 'M1/arxeia/a.pdf', {
      Cookie: 'PHPSESSID=mystiko',
      Authorization: 'Bearer mystiko',
      'X-Goog-Api-Key': 'mystiko',
      'user-agent': 'dps-test',
    });

    expect(apotelesma).toEqual({ ok: true, timi: { megethos: bytes.byteLength } });
    const grammena = await readFile(path.join(riza, 'M1/arxeia/a.pdf'));
    expect(createHash('sha256').update(grammena).digest('hex')).toBe(
      createHash('sha256').update(bytes).digest('hex')
    );
    expect(afetiria?.cookie).toBe('PHPSESSID=mystiko');
    expect(afetiria?.authorization).toBe('Bearer mystiko');
    // Οι ουδέτερες κεφαλίδες περνούν, άρα το αίτημα έφτασε κανονικά· λείπουν μόνο τα μυστικά.
    expect(proorismos?.['user-agent']).toBe('dps-test');
    expect(JSON.stringify(proorismos)).not.toContain('mystiko');
    expect(proorismos?.cookie).toBeUndefined();
  });

  it('cookie που ανανεώθηκε σε redirect αντικαθιστά το παλιό, χωρίς διπλή τιμή', async () => {
    let teliko: IncomingHttpHeaders | undefined;
    const lms = await xekina('127.0.0.1', (aitima, apantisi) => {
      if (aitima.url === '/ena') {
        apantisi.writeHead(302, { location: '/dyo', 'set-cookie': 'PHPSESSID=neo; Path=/' }).end();
        return;
      }
      teliko = aitima.headers;
      apantisi.writeHead(200, { 'content-type': 'application/pdf' }).end('%PDF-1.4');
    });

    const apotelesma = await new NodeKatevasmaPyli(riza).katevase(`${lms}/ena`, 'M1/a.pdf', {
      cookie: 'PHPSESSID=palio; lang=el',
    });

    expect(apotelesma.ok).toBe(true);
    expect(teliko?.cookie).toBe('PHPSESSID=neo; lang=el');
  });

  it.each(['text/html', 'text/html; charset=utf-8', 'TEXT/HTML'])(
    'σελίδα HTML (%s) αντί για PDF → AUTH_APOTYXIA και το παλιό αρχείο μένει ανέπαφο',
    async (typos) => {
      let ligmeni = false;
      const lms = await xekina('127.0.0.1', (_aitima, apantisi) => {
        if (ligmeni) apantisi.writeHead(200, { 'content-type': typos }).end('<form>σύνδεση</form>');
        else apantisi.writeHead(200, { 'content-type': 'application/pdf' }).end('%PDF-1.4 παλιό');
      });
      const pyli = new NodeKatevasmaPyli(riza);
      expect((await pyli.katevase(`${lms}/a.pdf`, 'M1/a.pdf', {})).ok).toBe(true);
      ligmeni = true;

      const apotelesma = await pyli.katevase(`${lms}/a.pdf`, 'M1/a.pdf', {});

      expect(apotelesma.ok).toBe(false);
      if (apotelesma.ok) throw new Error('έπρεπε να αποτύχει');
      expect(apotelesma.sfalma.kodikos).toBe('AUTH_APOTYXIA');
      expect(await readdir(path.join(riza, 'M1'))).toEqual(['a.pdf']);
      expect(await readFile(path.join(riza, 'M1/a.pdf'), 'utf8')).toBe('%PDF-1.4 παλιό');
    }
  );

  it('πραγματικό αρχείο .html κατεβαίνει κανονικά', async () => {
    const lms = await xekina('127.0.0.1', (_aitima, apantisi) => {
      apantisi.writeHead(200, { 'content-type': 'text/html' }).end('<h1>ύλη</h1>');
    });
    const apotelesma = await new NodeKatevasmaPyli(riza).katevase(`${lms}/a.html`, 'M1/a.html', {});
    expect(apotelesma.ok).toBe(true);
    expect(await readFile(path.join(riza, 'M1/a.html'), 'utf8')).toBe('<h1>ύλη</h1>');
  });
});
