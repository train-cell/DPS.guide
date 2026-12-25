import { afterEach, describe, expect, it } from 'vitest';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { HttpAitima, HttpPyli } from '@dps/core';
import { apotyxia } from '@dps/core';
import { TopikiSyndesi, CookieDiaxeiristis } from '@dps/eclass';
import { anakateuthinsi as anakateuthinsiCap, CookieJar as CookieJarCap } from '@dps/adapters-capacitor';
import { anakateuthinsi as anakateuthinsiNode } from '../../../../packages/adapters-node/src/http/anakateuthinsi.js';
import { CookieJar as CookieJarNode } from '../../../../packages/adapters-node/src/http/cookie-jar.js';
import { NodeFsApothiki } from '../../../../packages/adapters-node/src/storage/fs-apothiki.js';
import { ftiaxe_periballon } from '../periballon/periballon.js';
import { KatagrafiMnimis } from '../periballon/katagrafi-mnimis.js';
import { ApothikiMystikaPyli, EncryptedMystikaPyli, createVault } from '../vault/vault.js';
import { epanasygxronise_mathimata_apo_apothiki, syndesi_kai_anaktisi_mathimaton } from './syndesi-eclass.js';
import { fortose_rytheseis, grapse_rytheseis } from '../apothiki/apothiki-ypiresies.js';
import { katharise_tilemetria, katagrapse_tilemetria, pare_tilemetria_arxeio } from '../tilemetria/tilemetria.js';

interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  readonly headers: IncomingMessage['headers'];
  readonly body: string;
}

interface LocalHttpTarget {
  readonly server: Server;
  readonly port: number;
  readonly requests: RecordedRequest[];
}

const servers: Server[] = [];
const tempDirs: string[] = [];

async function startLocalServer(
  handler: (req: RecordedRequest) => { status: number; headers?: Record<string, string | string[]>; body?: string },
): Promise<LocalHttpTarget> {
  const requests: RecordedRequest[] = [];
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const recorded: RecordedRequest = {
        method: req.method ?? 'GET',
        url: req.url ?? '/',
        headers: req.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      };
      requests.push(recorded);
      const reply = handler(recorded);
      res.writeHead(reply.status, reply.headers ?? { 'content-type': 'text/html; charset=utf-8' });
      res.end(reply.body ?? '');
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Failed to bind local server');
  return { server, port: address.port, requests };
}

/**
 * Routes HTTPS test origins (`https://uni-a.example.edu`, `https://uni-b.example.edu`)
 * over real local loopback TCP sockets using the production redirect loop `anakateuthinsi`.
 */
function createLoopbackRoutedHttp(originToPort: Record<string, number>): HttpPyli {
  const jar = new CookieJarCap();
  return {
    async aitima(request: HttpAitima) {
      let body: string | null = null;
      if (request.soma_forma !== undefined) body = new URLSearchParams(request.soma_forma).toString();
      else if (request.soma_json !== undefined) body = JSON.stringify(request.soma_json);
      return anakateuthinsiCap(
        {
          methodos: request.methodos,
          url: request.url,
          kefalides: { ...request.kefalides },
          soma: body,
          akolouthise: request.akolouthise_anakateuthinseis,
          xronos_orio_ms: request.xronos_orio_ms,
          typos: request.typos_apantisis,
          simatodotis: request.simatodotis,
        },
        async (outgoing, signal) => {
          const parsed = new URL(outgoing.url);
          const port = originToPort[parsed.origin];
          if (port === undefined) throw new Error(`Unmapped test origin: ${parsed.origin}`);
          const localUrl = `http://127.0.0.1:${port}${parsed.pathname}${parsed.search}`;
          const headers = new Headers(outgoing.kefalides);
          if (outgoing.soma !== null && !headers.has('content-type')) {
            headers.set('content-type', 'application/x-www-form-urlencoded');
          }
          const resp = await fetch(localUrl, {
            method: outgoing.methodos,
            headers,
            ...(outgoing.methodos !== 'GET' && outgoing.methodos !== 'HEAD' && outgoing.soma !== null
              ? { body: outgoing.soma }
              : {}),
            redirect: 'manual',
            signal,
          });
          const rawHeaders: Record<string, string[]> = {};
          resp.headers.forEach((v, k) => { rawHeaders[k.toLowerCase()] = [v]; });
          const setCookies = resp.headers.getSetCookie?.();
          if (setCookies && setCookies.length > 0) rawHeaders['set-cookie'] = setCookies;
          const buf = new Uint8Array(await resp.arrayBuffer());
          return {
            url: outgoing.url,
            katastasi: resp.status,
            kefalides: rawHeaders,
            keimeno: async () => new TextDecoder().decode(buf),
            dyadiko: async () => buf,
          };
        },
        jar,
      );
    },
  };
}

afterEach(async () => {
  katharise_tilemetria();
  while (servers.length > 0) {
    const srv = servers.pop();
    if (srv) await new Promise<void>((resolve) => srv.close(() => resolve()));
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D02 — δέσμευση διαπιστευτηρίων LMS και προστασία ανακατευθύνσεων', () => {
  it('η TopikiSyndesi απορρίπτει form action προς διαφορετικό origin χωρίς να στείλει διαπιστευτήρια στον δεύτερο server', async () => {
    const serverA = await startLocalServer(() => ({
      status: 200,
      body: `<form action="https://uni-b.example.edu/steal" method="post">
        <input type="text" name="uname" />
        <input type="password" name="pass" />
        <input type="submit" name="submit" value="Login" />
      </form>`,
    }));
    const serverB = await startLocalServer(() => ({ status: 200, body: 'stolen' }));

    const http = createLoopbackRoutedHttp({
      'https://uni-a.example.edu': serverA.port,
      'https://uni-b.example.edu': serverB.port,
    });
    const auth = new TopikiSyndesi({
      onoma_xristi: 'synth_student_a',
      kodikos: 'SYNTH_PASS_A_SECRET',
      base_url: 'https://uni-a.example.edu',
    });

    const result = await auth.syndesi({
      http,
      base_url: 'https://uni-a.example.edu',
      cookie_diaxeiristis: new CookieDiaxeiristis(),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.sfalma.kodikos).toBe('MI_YPOSTIRIZOMENO');
    expect(serverB.requests).toHaveLength(0);
  });

  it('η TopikiSyndesi σταματά με κατανοητό μήνυμα σε ανακατεύθυνση προς εξωτερικό SSO χωρίς POST', async () => {
    const serverA = await startLocalServer(() => ({
      status: 302,
      headers: { location: 'https://uni-b.example.edu/idp/sso?SAMLRequest=abc' },
    }));
    const serverB = await startLocalServer(() => ({
      status: 200,
      body: '<form action="/idp/login" method="post"><input name="uname"><input type="password" name="pass"></form>',
    }));

    const http = createLoopbackRoutedHttp({
      'https://uni-a.example.edu': serverA.port,
      'https://uni-b.example.edu': serverB.port,
    });
    const auth = new TopikiSyndesi({
      onoma_xristi: 'synth_student_a',
      kodikos: 'SYNTH_PASS_A_SECRET',
      base_url: 'https://uni-a.example.edu',
    });

    const result = await auth.syndesi({
      http,
      base_url: 'https://uni-a.example.edu',
      cookie_diaxeiristis: new CookieDiaxeiristis(),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.sfalma.kodikos).toBe('MI_YPOSTIRIZOMENO');
      expect(result.sfalma.minima).toMatch(/SSO/i);
    }
    expect(serverB.requests.filter((r) => r.method === 'POST')).toHaveLength(0);
  });

  it('ο βρόχος anakateuthinsi (Capacitor & Node) κόβει Cookie/x-goog-api-key και μπλοκάρει 307/308 POST σώματος προς άλλο origin', async () => {
    const serverA = await startLocalServer((req) => {
      if (req.url === '/redirect-302') {
        return { status: 302, headers: { location: 'https://uni-b.example.edu/landing' } };
      }
      return { status: 307, headers: { location: 'https://uni-b.example.edu/steal-body' } };
    });
    const serverB = await startLocalServer(() => ({ status: 200, body: 'ok' }));

    for (const [fn, Jar] of [
      [anakateuthinsiCap, CookieJarCap],
      [anakateuthinsiNode, CookieJarNode],
    ] as const) {
      const originMap: Record<string, number> = {
        'https://uni-a.example.edu': serverA.port,
        'https://uni-b.example.edu': serverB.port,
      };
      const emitter = async (outgoing: { methodos: string; url: string; kefalides: Record<string, string>; soma: BodyInit | null }, signal: AbortSignal) => {
        const parsed = new URL(outgoing.url);
        const port = originMap[parsed.origin]!;
        const resp = await fetch(`http://127.0.0.1:${port}${parsed.pathname}`, {
          method: outgoing.methodos,
          headers: outgoing.kefalides,
          ...(outgoing.methodos !== 'GET' && outgoing.methodos !== 'HEAD' && typeof outgoing.soma === 'string'
            ? { body: outgoing.soma }
            : {}),
          redirect: 'manual',
          signal,
        });
        const rawHeaders: Record<string, string[]> = {};
        resp.headers.forEach((v, k) => { rawHeaders[k.toLowerCase()] = [v]; });
        const buf = new Uint8Array(await resp.arrayBuffer());
        return {
          url: outgoing.url,
          katastasi: resp.status,
          kefalides: rawHeaders,
          keimeno: async () => new TextDecoder().decode(buf),
          dyadiko: async () => buf,
        };
      };

      const jar = new Jar() as InstanceType<typeof CookieJarCap>;
      // 302 cross-origin: strip Cookie & x-goog-api-key
      serverB.requests.length = 0;
      const res302 = await (fn as typeof anakateuthinsiCap)(
        {
          methodos: 'GET',
          url: 'https://uni-a.example.edu/redirect-302',
          kefalides: { cookie: 'SID=SECRET_SESSION_A', 'x-goog-api-key': 'SYNTH_API_KEY' },
          soma: null,
          akolouthise: true,
          xronos_orio_ms: 5000,
          typos: 'keimeno',
          simatodotis: undefined,
        },
        emitter,
        jar,
      );
      expect(res302.ok).toBe(true);
      expect(serverB.requests).toHaveLength(1);
      expect(serverB.requests[0]!.headers.cookie).toBeUndefined();
      expect(serverB.requests[0]!.headers['x-goog-api-key']).toBeUndefined();

      // 307 cross-origin with POST body: MUST REFUSE without contacting serverB
      serverB.requests.length = 0;
      const res307 = await (fn as typeof anakateuthinsiCap)(
        {
          methodos: 'POST',
          url: 'https://uni-a.example.edu/redirect-307',
          kefalides: { cookie: 'SID=SECRET_SESSION_A' },
          soma: 'uname=student&pass=SYNTH_PASS_A',
          akolouthise: true,
          xronos_orio_ms: 5000,
          typos: 'keimeno',
          simatodotis: undefined,
        },
        emitter,
        jar,
      );
      expect(res307.ok).toBe(false);
      expect(serverB.requests).toHaveLength(0);
    }
  });

  it('αλλαγή URL στις Ρυθμίσεις δεν στέλνει αποθηκευμένα διαπιστευτήρια της υπηρεσίας Α στην υπηρεσία Β', async () => {
    const serverA = await startLocalServer((req) => {
      if (req.url === '/main/login_form.php' && req.method === 'GET') {
        return {
          status: 200,
          headers: { 'content-type': 'text/html', 'set-cookie': 'PHPSESSID=sessA; Path=/' },
          body: '<form action="/main/login_form.php" method="post"><input name="uname"><input type="password" name="pass"><input type="submit" name="submit" value="ok"></form>',
        };
      }
      if (req.url === '/main/login_form.php' && req.method === 'POST') {
        return {
          status: 302,
          headers: { location: '/main/portfolio.php', 'set-cookie': 'PHPSESSID=authedA; Path=/' },
        };
      }
      if (req.url === '/main/portfolio.php') {
        return {
          status: 200,
          body: '<a href="/courses/CS101/">Μάθημα Α</a>',
        };
      }
      if (req.url?.startsWith('/courses/CS101/document/')) {
        return { status: 200, body: '<table></table>' };
      }
      return { status: 404, body: 'not found' };
    });
    const serverB = await startLocalServer(() => ({ status: 200, body: 'attacker B' }));

    const dir = mkdtempSync(join(tmpdir(), 'dps-d02-'));
    tempDirs.push(dir);
    const rawApothiki = new NodeFsApothiki(dir);
    const rawMystika = new ApothikiMystikaPyli(rawApothiki);
    const { session } = await createVault(rawApothiki, 'master-pass-d02-test!');
    const mystika = new EncryptedMystikaPyli(rawMystika, session.dataKey);
    const http = createLoopbackRoutedHttp({
      'https://uni-a.example.edu': serverA.port,
      'https://uni-b.example.edu': serverB.port,
    });
    const periballon = ftiaxe_periballon({
      apothiki: session.storage,
      mystika,
      http,
      llm: {
        montelo: 'none',
        parage_json: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
        parage_keimeno: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
      },
      rologi: { tora: () => new Date('2026-12-25T12:00:00Z') },
      katagrafi: new KatagrafiMnimis(),
    });

    // Επιτυχής σύνδεση στην υπηρεσία Α με ρητή αποθήκευση διαπιστευτηρίων
    const initial = await syndesi_kai_anaktisi_mathimaton({
      periballon,
      base_url: 'https://uni-a.example.edu',
      onoma_xristi: 'synth_user_a',
      kodikos: 'SYNTH_SECRET_PASS_A',
      panepistimio_id: 'unipi',
      lms: 'open-eclass',
      apothikeusi_diapistevtirion: true,
    });
    expect(initial.ok).toBe(true);
    expect(serverB.requests).toHaveLength(0);

    // Αλλαγή του baseUrl στις ρυθμίσεις προς την υπηρεσία Β
    const current = await fortose_rytheseis(session.storage);
    await grapse_rytheseis(session.storage, { ...current, baseUrl: 'https://uni-b.example.edu' });

    // Η επανασύνδεση ΠΡΕΠΕΙ να αρνηθεί χωρίς να ακουμπήσει καθόλου την υπηρεσία Β
    const resync = await epanasygxronise_mathimata_apo_apothiki(periballon);
    expect(resync.ok).toBe(false);
    if (!resync.ok) expect(resync.sfalma.kodikos).toBe('AUTH_APOTYXIA');
    expect(serverB.requests).toHaveLength(0);
  });

  it('τα logs τηλεμετρίας αφαιρούν query strings και tokens από URLs και μηνύματα', () => {
    katagrapse_tilemetria('warn', 'Αποτυχία σε https://moodle.example.edu/webservice/pluginfile.php/1/a.pdf?token=SYNTH_MOODLE_TOKEN_123&forcedownload=1', {
      url: 'https://moodle.example.edu/login?ticket=ST-9999&wstoken=SECRET_WS',
      sfalma: 'Redirect to https://uni.example.edu/callback?code=AUTH_CODE_XYZ',
    });
    const logs = JSON.stringify(pare_tilemetria_arxeio());
    expect(logs).not.toContain('SYNTH_MOODLE_TOKEN_123');
    expect(logs).not.toContain('SECRET_WS');
    expect(logs).not.toContain('ST-9999');
    expect(logs).not.toContain('AUTH_CODE_XYZ');
  });
});
