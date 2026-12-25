import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');

/** Pure-TS valid PDF 1.4 generator (ASCII/printable content, exact xref offsets). */
export function buildSyntheticPdf(pages: readonly string[]): Uint8Array {
  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const pageIds: number[] = [];
  const fontObjId = 3 + pages.length * 2;
  for (let i = 0; i < pages.length; i += 1) {
    pageIds.push(3 + i * 2);
  }
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`,
  );
  for (let i = 0; i < pages.length; i += 1) {
    const pageId = 3 + i * 2;
    const contentId = pageId + 1;
    const escaped = (pages[i] ?? '').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    const stream = `BT\n/F1 12 Tf\n50 750 Td\n(${escaped}) Tj\nET\n`;
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontObjId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`,
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}endstream\nendobj\n`,
    );
  }
  objects.push(
    `${fontObjId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`,
  );

  const chunks: Buffer[] = [Buffer.from('%PDF-1.4\n', 'utf8')];
  const offsets: number[] = [0];
  let bytePos = chunks[0]!.byteLength;
  for (const obj of objects) {
    offsets.push(bytePos);
    const buf = Buffer.from(obj, 'utf8');
    chunks.push(buf);
    bytePos += buf.byteLength;
  }
  const xrefPos = bytePos;
  const xrefLines = [`xref\n0 ${objects.length + 1}\n`, '0000000000 65535 f \n'];
  for (let i = 1; i <= objects.length; i += 1) {
    xrefLines.push(`${String(offsets[i]!).padStart(10, '0')} 00000 n \n`);
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  chunks.push(Buffer.from(xrefLines.join('') + trailer, 'utf8'));
  return new Uint8Array(Buffer.concat(chunks));
}

export interface SyntheticLmsCourse {
  readonly kodikos: string;
  readonly titlos: string;
  readonly files: ReadonlyArray<{
    readonly name: string;
    readonly bytes: Uint8Array;
    readonly date?: string;
  }>;
  readonly failDocuments?: boolean;
}

export interface SyntheticLmsHandle {
  readonly baseUrl: string;
  readonly receivedLogins: Array<{ username: string; password: string; cookie: string }>;
  readonly receivedUrls: string[];
  setCourses(courses: readonly SyntheticLmsCourse[]): void;
  close(): Promise<void>;
}

export interface SyntheticOllamaHandle {
  readonly baseUrl: string;
  readonly requests: Array<{ model: string; body: string }>;
  close(): Promise<void>;
}

export interface EphemeralTlsBundle {
  readonly dir: string;
  readonly caPath: string;
  readonly key: Buffer;
  readonly cert: Buffer;
  cleanup(): void;
}

/** Creates an isolated ephemeral self-signed CA + 127.0.0.1 leaf certificate for local HTTPS servers. */
export function createEphemeralLoopbackTls(): EphemeralTlsBundle {
  const dir = mkdtempSync(join(tmpdir(), 'dps-e2e-tls-'));
  const caKey = join(dir, 'ca.key');
  const caPath = join(dir, 'ca.pem');
  const srvKey = join(dir, 'srv.key');
  const srvCsr = join(dir, 'srv.csr');
  const srvCert = join(dir, 'srv.pem');
  const extFile = join(dir, 'ext.cnf');

  writeFileSync(
    extFile,
    [
      'basicConstraints=CA:FALSE',
      'keyUsage=digitalSignature,keyEncipherment',
      'extendedKeyUsage=serverAuth',
      'subjectAltName=IP:127.0.0.1,DNS:localhost',
    ].join('\n'),
    'utf8',
  );

  execFileSync('openssl', ['genrsa', '-out', caKey, '2048'], { stdio: 'ignore' });
  execFileSync(
    'openssl',
    ['req', '-x509', '-new', '-nodes', '-key', caKey, '-sha256', '-days', '2', '-subj', '/CN=DPS-E2E-Test-CA', '-out', caPath],
    { stdio: 'ignore' },
  );
  execFileSync('openssl', ['genrsa', '-out', srvKey, '2048'], { stdio: 'ignore' });
  execFileSync(
    'openssl',
    ['req', '-new', '-key', srvKey, '-subj', '/CN=127.0.0.1', '-out', srvCsr],
    { stdio: 'ignore' },
  );
  execFileSync(
    'openssl',
    ['x509', '-req', '-in', srvCsr, '-CA', caPath, '-CAkey', caKey, '-CAcreateserial', '-out', srvCert, '-days', '2', '-sha256', '-extfile', extFile],
    { stdio: 'ignore' },
  );

  return {
    dir,
    caPath,
    key: readFileSync(srvKey),
    cert: readFileSync(srvCert),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolveBody, rejectBody) => {
    const parts: Buffer[] = [];
    req.on('data', (chunk: Buffer) => parts.push(chunk));
    req.on('end', () => resolveBody(Buffer.concat(parts).toString('utf8')));
    req.on('error', rejectBody);
  });
}

/** Starts a real HTTPS synthetic Open eClass server on 127.0.0.1. */
export async function startSyntheticEclassServer(
  tls: EphemeralTlsBundle,
  credentials: { readonly username: string; readonly password: string; readonly sessionToken: string },
  initialCourses: readonly SyntheticLmsCourse[],
): Promise<SyntheticLmsHandle> {
  let courses = [...initialCourses];
  const receivedLogins: Array<{ username: string; password: string; cookie: string }> = [];
  const receivedUrls: string[] = [];

  const server = https.createServer({ key: tls.key, cert: tls.cert }, async (req, res) => {
    const reqUrl = req.url ?? '/';
    receivedUrls.push(`${req.method ?? 'GET'} ${reqUrl}`);
    const cookieHeader = String(req.headers.cookie ?? '');
    const isAuthed = cookieHeader.includes(`PHPSESSID=${credentials.sessionToken}`);

    if (reqUrl === '/main/login_form.php' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(
        '<!doctype html><html><body><form action="/main/login_form.php" method="post">' +
          '<input name="uname" type="text"><input name="pass" type="password">' +
          '<button type="submit">Είσοδος</button></form></body></html>',
      );
      return;
    }

    if (reqUrl === '/main/login_form.php' && req.method === 'POST') {
      const body = await readBody(req);
      const params = new URLSearchParams(body);
      const username = params.get('uname') ?? '';
      const password = params.get('pass') ?? '';
      receivedLogins.push({ username, password, cookie: cookieHeader });
      if (username === credentials.username && password === credentials.password) {
        res.writeHead(302, {
          location: '/main/portfolio.php',
          'set-cookie': `PHPSESSID=${credentials.sessionToken}; Path=/; HttpOnly`,
        });
        res.end();
      } else {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(
          '<!doctype html><html><body><div class="alert-danger">Λάθος όνομα χρήστη ή κωδικός πρόσβασης</div>' +
            '<form action="/main/login_form.php" method="post">' +
            '<input name="uname" type="text"><input name="pass" type="password"></form></body></html>',
        );
      }
      return;
    }

    if (reqUrl === '/main/portfolio.php') {
      if (!isAuthed) {
        res.writeHead(302, { location: '/main/login_form.php' });
        res.end();
        return;
      }
      const rows = courses
        .map((c) => `<tr><td><a href="/courses/${c.kodikos}/">${c.titlos}</a></td></tr>`)
        .join('');
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html><body><table>${rows}</table></body></html>`);
      return;
    }

    const docListMatch = /^\/courses\/([^/]+)\/document\/?$/.exec(reqUrl);
    if (docListMatch) {
      if (!isAuthed) {
        res.writeHead(302, { location: '/main/login_form.php' });
        res.end();
        return;
      }
      const code = docListMatch[1] ?? '';
      const course = courses.find((c) => c.kodikos.toUpperCase() === code.toUpperCase());
      if (!course || course.failDocuments) {
        res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Simulated course fetch error');
        return;
      }
      const rows = course.files
        .map(
          (f) =>
            `<tr><td><a href="/courses/${course.kodikos}/document/${encodeURIComponent(f.name)}">${f.name}</a></td>` +
            `<td>${f.bytes.byteLength} B</td><td>${f.date ?? '2026-12-20'}</td></tr>`,
        )
        .join('');
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html><body><table>${rows}</table></body></html>`);
      return;
    }

    const docFileMatch = /^\/courses\/([^/]+)\/document\/(.+)$/.exec(reqUrl);
    if (docFileMatch) {
      if (!isAuthed) {
        res.writeHead(403, { 'content-type': 'text/plain' });
        res.end('Forbidden');
        return;
      }
      const code = docFileMatch[1] ?? '';
      const fileName = decodeURIComponent(docFileMatch[2] ?? '');
      const course = courses.find((c) => c.kodikos.toUpperCase() === code.toUpperCase());
      const file = course?.files.find((f) => f.name === fileName);
      if (!file) {
        res.writeHead(404, { 'content-type': 'text/plain' });
        res.end('Not Found');
        return;
      }
      res.writeHead(200, {
        'content-type': file.name.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream',
        'content-length': String(file.bytes.byteLength),
      });
      res.end(Buffer.from(file.bytes));
      return;
    }

    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not Found');
  });

  await new Promise<void>((resolveListen) => {
    server.listen(0, '127.0.0.1', () => resolveListen());
  });
  const port = (server.address() as AddressInfo).port;
  return {
    baseUrl: `https://127.0.0.1:${port}`,
    receivedLogins,
    receivedUrls,
    setCourses: (next) => {
      courses = [...next];
    },
    close: () => new Promise<void>((resolveClose) => server.close(() => resolveClose())),
  };
}

/** Starts a deterministic local HTTP Ollama-compatible server on 127.0.0.1 for local-only E2E analysis. */
export async function startSyntheticOllamaServer(): Promise<SyntheticOllamaHandle> {
  const requests: Array<{ model: string; body: string }> = [];

  const server = http.createServer(async (req, res) => {
    if (req.url === '/api/chat' && req.method === 'POST') {
      const raw = await readBody(req);
      const parsed = JSON.parse(raw) as {
        model?: string;
        format?: string;
        messages?: Array<{ role: string; content: string }>;
      };
      const promptText = (parsed.messages ?? []).map((m) => m.content).join('\n');
      requests.push({ model: parsed.model ?? '', body: promptText });

      // Extract real file IDs & page numbers present in the user prompt so citations are 100% grounded
      const idMatches = [...promptText.matchAll(/\b([a-f0-9]{64})\b/g)].map((m) => m[1]!);
      const primaryFileId = idMatches[0] ?? 'file-1';
      const hasTwoPages = /σελίδα\s*2|selida\s*2|Page 2|Second Revision/i.test(promptText);
      const maxPage = hasTwoPages ? 2 : 1;

      let content = 'ping ok';
      if (parsed.format === 'json') {
        const isGuidePrompt =
          /Υποχρεωτικές ενότητες|Αυτοέλεγχος|Επιτρεπόμενες παραπομπές|ELI5/i.test(promptText);
        const isMapPrompt =
          /xartis|χάρτη|enotites|ενότητες/i.test(promptText) &&
          /proapaitoumenes|Περιγράμματα|perigrammata/i.test(promptText);
        if (isGuidePrompt) {
          const cite = `[[${primaryFileId}: σ. 1]]`;
          const markdown = [
            '# Στοίβα LIFO και Δομές',
            '',
            '## 🎯 Στόχοι',
            `Κατανόηση της λειτουργίας LIFO στη στοίβα και των βασικών πράξεων ${cite}`,
            '',
            '## 👶 ELI5',
            `Η στοίβα λειτουργεί σαν στοίβα από πιάτα όπου το τελευταίο που μπαίνει βγαίνει πρώτο ${cite}`,
            '',
            '## 🔬 Θεωρία',
            `Οι πράξεις push και pop εκτελούνται σε σταθερό χρόνο O(1) στην κορυφή της στοίβας ${cite}`,
            '',
            '## 🧪 Λυμένο παράδειγμα',
            `Με push(10) και push(20) στην κορυφή, το pop() επιστρέφει 20 ${cite}`,
            '',
            '## ⚠️ Παγίδες',
            `Υπερχείλιση σε γεμάτη στοίβα ή υποχείλιση σε κενή στοίβα ${cite}`,
            '',
            '## 🔗 Συνδέσεις',
            `Χρήση της στοίβας στην αναδρομή και στον έλεγχο ισορροπημένων παρενθέσεων ${cite}`,
            '',
            '## ✅ Αυτοέλεγχος',
            `- Ερώτηση: Ποια είναι η αρχή λειτουργίας της στοίβας; Απάντηση: «LIFO (Last In First Out)» ${cite}`,
            `- Ερώτηση: Ποια είναι η χρονική πολυπλοκότητα της push; Απάντηση: «O(1) σταθερός χρόνος» ${cite}`,
            `- Ερώτηση: Τι επιστρέφει το pop μετά από push(10), push(20); Απάντηση: «20» ${cite}`,
          ].join('\n');
          content = JSON.stringify({
            markdown,
            parapompes: [{ arxeio_id: primaryFileId, selida: 1 }],
          });
        } else if (!isMapPrompt) {
          content = JSON.stringify({
            arxeio_id: primaryFileId,
            titlos: 'Εισαγωγή στις Δομές Δεδομένων',
            tmimata: [
              {
                titlos: 'Στοίβα LIFO και Πίνακες',
                selides: { apo: 1, eos: maxPage },
                typos: 'theoria',
                ennoies: ['Στοίβα LIFO', 'Ουρά FIFO'],
                proapaitoumena: [],
              },
            ],
          });
        } else {
          content = JSON.stringify({
            kodikos_mathimatos: 'CS42',
            ekdosi_prompt: 'P2-v1',
            dimiourgithike: '2026-12-25T10:00:00.000Z',
            enotites: [
              {
                id: 'en-1',
                titlos: 'Στοίβα LIFO και Δομές',
                piges: [{ arxeio_id: primaryFileId, apo: 1, eos: maxPage }],
                ennoies: ['Στοίβα LIFO', 'Ουρά FIFO'],
                proapaitoumenes: [],
                seira: 1,
                lepta_ektimisi: 30,
                apodosi_exetasis: null,
              },
              {
                id: 'en-2',
                titlos: 'Δυαδικά Δέντρα Αναζήτησης',
                piges: [{ arxeio_id: primaryFileId, apo: 1, eos: maxPage }],
                ennoies: ['Δυαδικό Δέντρο'],
                proapaitoumenes: [{ enotita_id: 'en-1', isxys: 'isxyri' }],
                seira: 2,
                lepta_ektimisi: 30,
                apodosi_exetasis: null,
              },
            ],
          });
        }
      } else {
        content = `Η στοίβα ακολουθεί την αρχή LIFO [[${primaryFileId}: σ. 1]].`;
      }

      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ message: { role: 'assistant', content } }));
      return;
    }

    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
  });

  await new Promise<void>((resolveListen) => {
    server.listen(0, '127.0.0.1', () => resolveListen());
  });
  const port = (server.address() as AddressInfo).port;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise<void>((resolveClose) => server.close(() => resolveClose())),
  };
}

export interface PreviewServerHandle {
  readonly baseUrl: string;
  readonly pairingCode: string;
  close(): Promise<void>;
}

/** Starts a real production Vite preview server with NODE_EXTRA_CA_CERTS and reads its printed pairing code. */
export async function startIsolatedPreviewServer(caPath: string): Promise<PreviewServerHandle> {
  const probe = http.createServer();
  await new Promise<void>((r) => probe.listen(0, '127.0.0.1', () => r()));
  const port = (probe.address() as AddressInfo).port;
  await new Promise<void>((r) => probe.close(() => r()));

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_EXTRA_CA_CERTS: caPath,
  };

  const child: ChildProcess = spawn(
    'pnpm',
    ['--filter', '@dps/mobile', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: ROOT_DIR, env, stdio: ['ignore', 'pipe', 'pipe'] },
  );

  const ansiRegex = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
  let pairingCode = '';
  let ready = false;
  let logs = '';

  await new Promise<void>((resolveReady, rejectReady) => {
    const timer = setTimeout(() => {
      rejectReady(new Error(`Preview server timed out. Output:\n${logs}`));
    }, 30_000);

    const onChunk = (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      logs += text;
      const plain = logs.replace(ansiRegex, '');
      const match = /DPS local bridge pairing code:\s*([A-F0-9]{16})/i.exec(plain);
      if (match && match[1]) pairingCode = match[1].toUpperCase();
      if (pairingCode.length === 16 && !ready) {
        ready = true;
        clearTimeout(timer);
        resolveReady();
      }
    };

    child.stdout?.on('data', onChunk);
    child.stderr?.on('data', onChunk);
    child.once('exit', (code) => {
      if (!ready) {
        clearTimeout(timer);
        rejectReady(new Error(`Preview server exited early with ${code}. Output:\n${logs}`));
      }
    });
  });

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    pairingCode,
    close: () =>
      new Promise<void>((resolveClose) => {
        if (child.killed || child.exitCode !== null) {
          resolveClose();
          return;
        }
        child.once('exit', () => resolveClose());
        child.kill('SIGTERM');
      }),
  };
}
