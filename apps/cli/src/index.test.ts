import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, symlink } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Η απόλυτη διαδρομή του αρχείου εισόδου — υπολογίζεται δυναμικά ανεξαρτήτως ρίζας/CWD. */
const DROMI_TOU_INDEX = fileURLToPath(new URL('./index.ts', import.meta.url));

/** Κοινό αντικείμενο ψεύτικων — μοιράζεται ακόμη και μετά από επαναφόρτωση μονάδων. */
const mocks = vi.hoisted(() => ({ trexe_entoles: vi.fn() }));

vi.mock('./eksodiki.js', () => mocks);

/** Επαναφορτώνει το index.ts, ώστε να τρέξει ξανά ο κώδικας διεργασίας στο τέλος του αρχείου. */
async function farei_index(): Promise<typeof import('./index.js')> {
  vi.resetModules();
  return import('./index.js');
}

/** Συλλέγει τις γραμμές που γράφει το index.ts στο stdout/stderr. */
function synollektis(): { grammes: string[]; restore: () => void } {
  const grammes: string[] = [];
  const grapse = (grammi: string): void => {
    grammes.push(grammi);
  };
  const stdout = vi.spyOn(process.stdout, 'write').mockImplementation((grammi: string | Uint8Array) => {
    grapse(String(grammi));
    return true;
  });
  const stderr = vi.spyOn(process.stderr, 'write').mockImplementation((grammi: string | Uint8Array) => {
    grapse(String(grammi));
    return true;
  });
  return {
    grammes,
    restore: () => {
      stdout.mockRestore();
      stderr.mockRestore();
    },
  };
}

describe('index — σημείο εισόδου διεργασίας', () => {
  const arxikoArgv1 = process.argv[1];
  const arxikoExitCode = process.exitCode;

  afterEach(() => {
    if (arxikoArgv1 !== undefined) {
      process.argv[1] = arxikoArgv1;
    }
    process.exitCode = arxikoExitCode;
  });

  it('δεν εκτελεί τον dispatcher όταν το αρχείο δεν τρέχει ως εισερχόμενο', async () => {
    const { grammes, restore } = synollektis();
    const mod = await farei_index();
    expect(mod.main).toBeTypeOf('function');
    expect(grammes).toHaveLength(0);
    restore();
  });

  it('δέχεται process.argv[1] = undefined', async () => {
    const { grammes, restore } = synollektis();
    process.argv[1] = undefined as unknown as string;
    const mod = await farei_index();
    expect(mod.main).toBeTypeOf('function');
    expect(grammes).toHaveLength(0);
    process.argv[1] = DROMI_TOU_INDEX;
    restore();
  });

  it('δέχεται άκυρη διαδρομή στο process.argv[1]', async () => {
    const { grammes, restore } = synollektis();
    process.argv[1] = 'invalid url';
    const mod = await farei_index();
    expect(mod.main).toBeTypeOf('function');
    expect(grammes).toHaveLength(0);
    restore();
  });

  it('εκτελεί τον dispatcher όταν το αρχείο τρέχει ως εισερχόμενο', async () => {
    const { grammes, restore } = synollektis();
    process.argv[1] = DROMI_TOU_INDEX;
    mocks.trexe_entoles.mockImplementation(async (_argv, parastates) => {
      // προσομοίωση του πραγματικού dispatcher: η επιτυχία πηγαίνει στο stdout
      parastates.eksodosi.grapse_grammi(JSON.stringify({ ok: true, apotelesma: { eidos: 'allh_dedomena' } }));
      return 0;
    });
    const mod = await farei_index();
    expect(mod.main).toBeTypeOf('function');
    expect(process.exitCode).toBe(0);
    expect(grammes.join('\n')).toContain('"ok":true');
    restore();
  });

  it('στέλνει το σφάλμα χρήσης στο stderr', async () => {
    const { grammes, restore } = synollektis();
    process.argv[1] = DROMI_TOU_INDEX;
    mocks.trexe_entoles.mockImplementation(async (_argv, parastates) => {
      parastates.eksodosi.grapse_sfalma({ kodikos: 'MI_EGKYRO_SXIMA', minima: 'δεν δόθηκε εντολή' });
      return 1;
    });
    const mod = await farei_index();
    expect(mod.main).toBeTypeOf('function');
    expect(process.exitCode).toBe(1);
    expect(grammes.join('\n')).toContain('δεν δόθηκε εντολή');
    restore();
  });

  it('κάνει rejection η οποία χειρίζεται ο δεύτερος χειριστής της.then', async () => {
    const { grammes, restore } = synollektis();
    process.argv[1] = DROMI_TOU_INDEX;
    mocks.trexe_entoles.mockRejectedValue(new Error('ψεύτικη απόρριψη'));
    const mod = await farei_index();
    expect(mod.main).toBeTypeOf('function');
    expect(process.exitCode).toBe(1);
    expect(grammes.join('\n')).toContain('Σφάλμα [AGNOSTO]');
    restore();
  });
});

/**
 * Το ίδιο το CLI ως ΞΕΧΩΡΙΣΤΗ διεργασία, χωρίς κανένα mock: `bin/dps-guide` και
 * `dist/index.js` όπως τα τρέχει ο χρήστης, σε κενό φάκελο και καθαρό περιβάλλον.
 */
describe('dps-guide ως πραγματική διεργασία', () => {
  const RIZA_CLI = fileURLToPath(new URL('..', import.meta.url));
  const RIZA_REPO = path.resolve(RIZA_CLI, '../..');
  const BIN = path.join(RIZA_CLI, 'bin/dps-guide');
  const DIST = path.join(RIZA_CLI, 'dist/index.js');
  let fakelos = '';

  // Χτίζει από τον τρέχοντα κώδικα, ώστε το test να μην κρίνει ποτέ ένα παλιό dist.
  beforeAll(() => {
    const tsc = path.join(RIZA_REPO, 'node_modules/typescript/bin/tsc');
    const build = spawnSync(process.execPath, [tsc, '--build', RIZA_CLI], { encoding: 'utf8' });
    expect(build.stdout + build.stderr).toBe('');
    expect(build.status).toBe(0);
  }, 180_000);

  beforeEach(async () => {
    fakelos = await mkdtemp(path.join(tmpdir(), 'dps-cli-diergasia-'));
  });

  afterEach(async () => {
    await rm(fakelos, { recursive: true, force: true });
  });

  /** Μόνο PATH: καμία μεταβλητή του χρήστη (π.χ. ECLASS_PASSWORD) δεν φτάνει στη διεργασία. */
  function trexe(arxeio: string, orismata: readonly string[]) {
    return spawnSync(process.execPath, [arxeio, ...orismata], {
      cwd: fakelos,
      env: { PATH: process.env.PATH ?? '' },
      encoding: 'utf8',
      timeout: 60_000,
    });
  }

  it('panepistimia: τυπώνει τον κατάλογο στο stdout με έξοδο 0', () => {
    const { status, stdout, stderr } = trexe(BIN, ['panepistimia', 'unipi']);
    expect(stderr).toBe('');
    expect(status).toBe(0);
    expect(stdout).toContain('[unipi_cs]');
    expect(stdout).toContain('https://thales.cs.unipi.gr');
  });

  it('μέσα από symlink (όπως το εγκαθιστά το npm) τρέχει το ίδιο, αντί να τερματίζει σιωπηλά', async () => {
    const anamenomeno = trexe(DIST, ['panepistimia', '--json']);
    expect(anamenomeno.status).toBe(0);
    expect(JSON.parse(anamenomeno.stdout)).toMatchObject({ ok: true });

    for (const [onoma, stoxos] of [['dps-bin', BIN], ['dps-dist.js', DIST]] as const) {
      const syndesmos = path.join(fakelos, onoma);
      await symlink(stoxos, syndesmos);
      const { status, stdout } = trexe(syndesmos, ['panepistimia', '--json']);
      expect(status).toBe(0);
      expect(stdout).toBe(anamenomeno.stdout);
    }
  });

  it.each([
    ['analysi', ['analysi', 'CS101']],
    ['odigos', ['odigos', 'en-1']],
    ['run', ['run']],
    ['run με --montelo', ['run', '--montelo', 'gemini-2.5-flash']],
  ])('η εντολή AI «%s» απορρίπτεται καθαρά και δεν γράφει τίποτα', async (_onoma, orismata) => {
    const { status, stdout, stderr } = trexe(BIN, [...orismata, '--json']);
    expect(status).toBe(1);
    expect(JSON.parse(stdout)).toMatchObject({ ok: false, sfalma: { kodikos: 'MI_YPOSTIRIZOMENO' } });
    expect(stdout).toContain('Χρησιμοποίησε την εφαρμογή DPS.guide');
    expect(stdout + stderr).not.toMatch(/\n\s+at /);
    expect(await readdir(fakelos)).toEqual([]);
  });

  it('--help: περιγράφει κάθε εντολή και ξεχωρίζει ρητά όσες δεν εκτελούνται', () => {
    const { status, stdout } = trexe(BIN, ['--help']);
    expect(status).toBe(0);
    const [ektelesimes = '', ai = ''] = stdout.split('Εντολές AI — ΔΕΝ εκτελούνται από το CLI');
    for (const onoma of ['panepistimia', 'syndesi', 'mathimata', 'sygxronismos', 'programma']) {
      expect(ektelesimes).toMatch(new RegExp(`^  ${onoma}\\b`, 'm'));
      expect(ai).not.toMatch(new RegExp(`^  ${onoma}\\b`, 'm'));
    }
    for (const onoma of ['analysi', 'odigos', 'run']) {
      expect(ai).toMatch(new RegExp(`^  ${onoma}\\b`, 'm'));
      expect(ektelesimes).not.toMatch(new RegExp(`^  ${onoma}\\b`, 'm'));
    }
    expect(ektelesimes).toContain('Λίστα μαθημάτων του λογαριασμού.');
    expect(stdout).toContain('ECLASS_BASE_URL');
  });

  it('mathimata: συνδέεται σε τοπικό LMS και γράφει mathimata.json, χωρίς το συνθηματικό στην έξοδο', async () => {
    const lms: Server = createServer((aitima, apantisi) => {
      if (aitima.method === 'POST') {
        apantisi.writeHead(302, { location: '/main/portfolio.php', 'set-cookie': 'PHPSESSID=s1; Path=/' }).end();
        return;
      }
      apantisi.setHeader('content-type', 'text/html; charset=utf-8');
      if (aitima.headers.cookie?.includes('PHPSESSID=s1')) {
        apantisi.end('<a href="/courses/CS101/">Δομές Δεδομένων</a>');
        return;
      }
      apantisi.end(
        '<form method="post" action="/main/index.php"><input name="uname"><input type="password" name="pass"></form>'
      );
    });
    await new Promise<void>((resolve) => lms.listen(0, '127.0.0.1', resolve));
    try {
      // Ασύγχρονα: το spawnSync θα μπλόκαρε τον server που ζει σε αυτή τη διεργασία.
      const diergasia = spawn(process.execPath, [BIN, 'mathimata', '--json', '--riza', fakelos], {
        env: {
          PATH: process.env.PATH ?? '',
          ECLASS_USERNAME: 'synthetikos',
          ECLASS_PASSWORD: 'synthetiko-mystiko',
          ECLASS_BASE_URL: `http://127.0.0.1:${(lms.address() as AddressInfo).port}`,
        },
      });
      let stdout = '';
      let stderr = '';
      diergasia.stdout.on('data', (kommati: Buffer) => (stdout += kommati.toString('utf8')));
      diergasia.stderr.on('data', (kommati: Buffer) => (stderr += kommati.toString('utf8')));
      const kodikos = await new Promise<number | null>((resolve) => diergasia.on('close', resolve));

      expect(kodikos).toBe(0);
      const mathima = expect.objectContaining({ kodikos: 'CS101', titlos: 'Δομές Δεδομένων' });
      expect(JSON.parse(stdout)).toMatchObject({ ok: true, apotelesma: { mathimata: [mathima] } });
      expect(JSON.parse(await readFile(path.join(fakelos, 'mathimata.json'), 'utf8'))).toEqual([mathima]);
      expect(stdout + stderr).not.toContain('synthetiko-mystiko');
    } finally {
      lms.closeAllConnections();
      await new Promise<void>((resolve) => lms.close(() => resolve()));
    }
  });
});
