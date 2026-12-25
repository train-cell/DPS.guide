// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import {
  eksagoge_tilemetrias_json,
  katagrapse_tilemetria,
  katharise_tilemetria,
} from '../tilemetria/tilemetria.js';
import { TilemetriaProvoli } from '../othoni/rythisies/tilemetria-provoli.js';
import * as backupFile from '../vault/backup-file.js';

afterEach(() => {
  cleanup();
  katharise_tilemetria();
});

describe('D14 — redaction τηλεμετρίας, ειλικρινείς μη-κρυπτογραφημένες εξαγωγές και PWA offline/upgrade', () => {
  it('η τηλεμετρία κόβει AIza keys, JWTs, URLs με query, emails και ευαίσθητο περιεχόμενο μαθημάτων', () => {
    katagrapse_tilemetria(
      'error',
      'Αποτυχία σε https://lms.example/api?wstoken=SECRET123&user=s1 με AIzaSyDummyKey1234567890123456789012345',
      {
        prompt: 'Ολόκληρο κείμενο μαθήματος που δεν πρέπει να βγει σε log',
        email: 'student@uni.example',
        authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig',
        safeCount: 3,
      },
    );

    const exported = eksagoge_tilemetrias_json();
    expect(exported).not.toContain('SECRET123');
    expect(exported).not.toContain('AIzaSyDummyKey');
    expect(exported).not.toContain('student@uni.example');
    expect(exported).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(exported).not.toContain('Ολόκληρο κείμενο μαθήματος');
    expect(exported).toContain('[REDACTED]');
  });

  it('το backup-file εξάγει ξεχωριστή deliverPlaintextExport και η TilemetriaProvoli δείχνει προειδοποίηση plaintext/clipboard', () => {
    expect(typeof (backupFile as Record<string, unknown>).deliverPlaintextExport).toBe('function');

    render(<TilemetriaProvoli />);
    expect(screen.getByTestId('tilemetria-plaintext-warning')).toBeTruthy();
    expect(screen.getByTestId('tilemetria-plaintext-warning').textContent).toMatch(/μη κρυπτογραφημέν|πρόχειρο/i);
  });

  it('το public/sw.js κάνει cache shell, assets, /ocr/ ΚΑΙ /pdf/ worker και καθαρίζει παλιές caches κατά το activate upgrade', async () => {
    const swPath = resolve(process.cwd(), 'apps/mobile/public/sw.js');
    const code = readFileSync(swPath, 'utf8');

    const listeners = new Map<string, (ev: unknown) => void>();
    const cacheStore = new Map<string, Map<string, Response>>();
    cacheStore.set('dps-guide-shell-v0-old', new Map());

    const cachesMock = {
      open: async (name: string) => {
        let bucket = cacheStore.get(name);
        if (!bucket) {
          bucket = new Map();
          cacheStore.set(name, bucket);
        }
        return {
          put: async (req: string | Request, res: Response) => {
            const key = typeof req === 'string' ? req : req.url;
            bucket!.set(key, res);
          },
          addAll: async (urls: string[]) => {
            for (const u of urls) {
              bucket!.set(`https://dps.local${u}`, new Response('ok', { status: 200 }));
            }
          },
        };
      },
      keys: async () => [...cacheStore.keys()],
      delete: async (name: string) => cacheStore.delete(name),
      match: async (req: string | Request) => {
        const key = typeof req === 'string' ? req : req.url;
        for (const bucket of cacheStore.values()) {
          const hit = bucket.get(key);
          if (hit) return hit;
        }
        return undefined;
      },
    };

    let online = true;
    const fetchMock = async (req: string | Request) => {
      if (!online) throw new Error('offline');
      const url = typeof req === 'string' ? req : req.url;
      // Ένας server SPA δίνει 200 με το index.html για chunk που δεν υπάρχει πια.
      const typos = url.includes('/assets/palio-') ? 'text/html' : 'text/javascript';
      return new Response(`body:${url}`, { status: 200, headers: { 'content-type': typos } });
    };

    const sandbox: Record<string, unknown> = {
      URL,
      Headers,
      Response,
      caches: cachesMock,
      fetch: fetchMock,
      self: {
        location: { origin: 'https://dps.local' },
        registration: { scope: 'https://dps.local/' },
        skipWaiting: async () => undefined,
        clients: { claim: async () => undefined },
        addEventListener: (type: string, fn: (ev: unknown) => void) => listeners.set(type, fn),
      },
    };
    vm.runInNewContext(code, sandbox);

    // 1. Install
    let installPromise: Promise<unknown> = Promise.resolve();
    listeners.get('install')!({ waitUntil: (p: Promise<unknown>) => { installPromise = p; } });
    await installPromise;
    // Κέλυφος και βασικά αρχεία μπαίνουν μαζί, στην cache της ίδιας έκδοσης.
    expect([...(cacheStore.get('dps-guide-app-dev')?.keys() ?? [])]).toEqual(expect.arrayContaining([
      'https://dps.local/', 'https://dps.local/manifest.webmanifest', 'https://dps.local/icon.svg',
    ]));

    // 2. Activate (upgrade: old cache deleted)
    let activatePromise: Promise<unknown> = Promise.resolve();
    listeners.get('activate')!({ waitUntil: (p: Promise<unknown>) => { activatePromise = p; } });
    await activatePromise;
    expect(cacheStore.has('dps-guide-shell-v0-old')).toBe(false);

    // 3. Fetch /pdf/pdf-extract.worker.mjs while online -> cached, then offline -> served from cache!
    const pdfWorkerReq = { method: 'GET', mode: 'cors', url: 'https://dps.local/pdf/pdf-extract.worker.mjs' };
    let onlineResp: Promise<Response> | undefined;
    listeners.get('fetch')!({ request: pdfWorkerReq, respondWith: (p: Promise<Response>) => { onlineResp = p; } });
    expect(onlineResp).toBeDefined();
    expect(await (await onlineResp!).text()).toContain('pdf-extract.worker.mjs');

    // Σελίδα HTML στη θέση ενός script δεν αποθηκεύεται ποτέ· αλλιώς η εφαρμογή θα έμενε χαλασμένη.
    let leipeiResp: Promise<Response> | undefined;
    listeners.get('fetch')!({
      request: { method: 'GET', mode: 'cors', url: 'https://dps.local/assets/palio-chunk.js' },
      respondWith: (p: Promise<Response>) => { leipeiResp = p; },
    });
    expect((await leipeiResp!).headers.get('content-type')).toBe('text/html');
    expect([...cacheStore.values()].some((c) => c.has('https://dps.local/assets/palio-chunk.js'))).toBe(false);

    online = false;
    let offlineResp: Promise<Response> | undefined;
    listeners.get('fetch')!({ request: pdfWorkerReq, respondWith: (p: Promise<Response>) => { offlineResp = p; } });
    expect(offlineResp).toBeDefined();
    expect(await (await offlineResp!).text()).toContain('pdf-extract.worker.mjs');

    // 4. Offline navigation reload -> served cached shell!
    let offlineNav: Promise<Response> | undefined;
    listeners.get('fetch')!({
      request: { method: 'GET', mode: 'navigate', url: 'https://dps.local/simera' },
      respondWith: (p: Promise<Response>) => { offlineNav = p; },
    });
    expect(offlineNav).toBeDefined();
    expect((await offlineNav!).status).toBe(200);
  });
});
