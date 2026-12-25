// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Apotelesma, HttpAitima, HttpApantisi, HttpPyli } from '@dps/core';
import { apotyxia, ok } from '@dps/core';
import { CookieDiaxeiristis, fere_dentro_arxeion } from '@dps/eclass';
import { NodeFsApothiki } from '../../../../../packages/adapters-node/src/storage/fs-apothiki.js';
import { ApothikiMystikaPyli, EncryptedMystikaPyli, createVault } from '../../vault/vault.js';
import { ftiaxe_periballon } from '../../periballon/periballon.js';
import { ParoxosPeriballontos } from '../../periballon/provolos.js';
import { KatagrafiMnimis } from '../../periballon/katagrafi-mnimis.js';
import Proedri from './proedri.js';
import { syndesi_kai_anaktisi_mathimaton } from '../../ypiresies/syndesi-eclass.js';
import { fortose_mathimata_apo_apothiki } from '../../ypiresies/mathimata.js';
import { fortose_rytheseis } from '../../apothiki/apothiki-ypiresies.js';

const tempDirs: string[] = [];

async function makeIsolatedPeriballon(http: HttpPyli) {
  const dir = mkdtempSync(join(tmpdir(), 'dps-d04-'));
  tempDirs.push(dir);
  const rawStorage = new NodeFsApothiki(dir);
  const rawSecrets = new ApothikiMystikaPyli(rawStorage);
  const { session } = await createVault(rawStorage, 'master-pass-d04-test!');
  const mystika = new EncryptedMystikaPyli(rawSecrets, session.dataKey);
  return ftiaxe_periballon({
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
}

afterEach(() => {
  cleanup();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D04 — ειλικρινές onboarding, μερικές αποτυχίες συγχρονισμού και παραλείψεις υποφακέλων', () => {
  it('με μη έγκυρο HTTP URL το onboarding ΔΕΝ προχωρά στο Βήμα 4 και ΔΕΝ δείχνει «Το ακαδημαϊκό σου προφίλ είναι έτοιμο»', async () => {
    const periballon = await makeIsolatedPeriballon({
      aitima: async () => apotyxia('DIKTYO', 'unreachable'),
    });

    render(
      <MemoryRouter initialEntries={['/proedri']}>
        <ParoxosPeriballontos periballon={periballon}>
          <Routes>
            <Route path="/proedri" element={<Proedri />} />
            <Route path="/simera" element={<div data-testid="simera-landed">simera</div>} />
          </Routes>
        </ParoxosPeriballontos>
      </MemoryRouter>,
    );

    // Βήμα 1 -> Βήμα 2 -> Βήμα 3
    fireEvent.click(screen.getByTestId('onboarding-epomeno-koumpi'));
    fireEvent.click(screen.getByTestId('onboarding-epomeno-koumpi'));

    fireEvent.change(screen.getByTestId('proedri-gramma-base'), { target: { value: 'http://example.invalid' } });
    fireEvent.change(screen.getByTestId('proedri-gramma-xristis'), { target: { value: 'synth_user' } });
    fireEvent.change(screen.getByTestId('proedri-gramma-kodikos'), { target: { value: 'synth_pass' } });

    // Κλικ στο κάτω κουμπί "Σύνδεση στο eClass →"
    fireEvent.click(screen.getByTestId('onboarding-epomeno-koumpi'));

    // Πρέπει να μείνει στο Βήμα 3 με μήνυμα HTTPS error και ΟΧΙ έτοιμο προφίλ
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/HTTPS/i));
    expect(screen.queryByText('Το ακαδημαϊκό σου προφίλ είναι έτοιμο')).toBeNull();
    expect(screen.queryByTestId('simera-landed')).toBeNull();
  });

  it('διαθέτει ρητή επιλογή offline που επιτρέπει είσοδο χωρίς ψεύτικη σύνδεση LMS', async () => {
    const periballon = await makeIsolatedPeriballon({
      aitima: async () => apotyxia('DIKTYO', 'offline'),
    });

    render(
      <MemoryRouter initialEntries={['/proedri']}>
        <ParoxosPeriballontos periballon={periballon}>
          <Routes>
            <Route path="/proedri" element={<Proedri />} />
            <Route path="/simera" element={<div data-testid="simera-landed">simera</div>} />
          </Routes>
        </ParoxosPeriballontos>
      </MemoryRouter>,
    );

    const offlineBtn = screen.getByTestId('proedri-offline-epilogi');
    fireEvent.click(offlineBtn);

    await waitFor(() => expect(screen.getByTestId('simera-landed')).toBeTruthy());
    const settings = await fortose_rytheseis(periballon.apothiki);
    expect(settings.syndedemenoConnector).toBe('offline');
  });

  it('σε αποτυχία 2ου μαθήματος συνεχίζει, κρατά το 1ο συγχρονισμένο, καταγράφει αποτυχία στο 2ο και υποστηρίζει στοχευμένο retry', async () => {
    let failCourse2 = true;
    const http: HttpPyli = {
      async aitima(req: HttpAitima): Promise<Apotelesma<HttpApantisi>> {
        if (req.url.endsWith('/main/login_form.php') && req.methodos === 'GET') {
          return ok({ katastasi: 200, teliko_url: req.url, kefalides: {}, keimeno: '<form action="/main/login_form.php"><input name="uname"><input type="password" name="pass"></form>' });
        }
        if (req.url.endsWith('/main/login_form.php') && req.methodos === 'POST') {
          return ok({ katastasi: 200, teliko_url: 'https://uni.example.edu/main/portfolio.php', kefalides: {}, keimeno: 'OK' });
        }
        if (req.url.endsWith('/main/portfolio.php')) {
          return ok({
            katastasi: 200,
            teliko_url: req.url,
            kefalides: {},
            keimeno: '<a href="/courses/CS101/">Μάθημα 1</a><a href="/courses/CS102/">Μάθημα 2</a>',
          });
        }
        if (req.url.includes('/courses/CS101/document/')) {
          return ok({ katastasi: 200, teliko_url: req.url, kefalides: {}, keimeno: '<table></table>' });
        }
        if (req.url.includes('/courses/CS102/document/')) {
          if (failCourse2) return apotyxia('DIKTYO', 'Προσωρινή διακοπή στο CS102');
          return ok({ katastasi: 200, teliko_url: req.url, kefalides: {}, keimeno: '<table></table>' });
        }
        return ok({ katastasi: 200, teliko_url: req.url, kefalides: {}, keimeno: '' });
      },
    };
    const periballon = await makeIsolatedPeriballon(http);

    const first = await syndesi_kai_anaktisi_mathimaton({
      periballon,
      base_url: 'https://uni.example.edu',
      onoma_xristi: 'student',
      kodikos: 'pass123',
      panepistimio_id: 'unipi',
      lms: 'open-eclass',
    });

    // Δεν ακυρώνει το CS101 επειδή απέτυχε το CS102 — επιστρέφει αναλυτική κατάσταση ανά μάθημα
    expect(first.ok).toBe(true);
    const settings = await fortose_rytheseis(periballon.apothiki);
    expect(settings.mathimataSynch).toContain('CS101');
    expect(settings.mathimataSynch).not.toContain('CS102');

    const storedCourses = await fortose_mathimata_apo_apothiki(periballon.apothiki, settings.energoProfilId);
    expect(storedCourses.katastasi).toBe('etimo');
    if (storedCourses.katastasi === 'etimo') {
      const c1 = storedCourses.dedomena.find((m) => m.kodikos === 'CS101');
      const c2 = storedCourses.dedomena.find((m) => m.kodikos === 'CS102');
      expect(c1?.katastasi_sygxronismou).toBe('Συγχρονισμένο');
      expect(c2?.katastasi_sygxronismou).toMatch(/Αποτυχία/);
    }

    // Στοχευμένο retry μόνο για το CS102
    failCourse2 = false;
    const retry = await syndesi_kai_anaktisi_mathimaton({
      periballon,
      base_url: 'https://uni.example.edu',
      onoma_xristi: 'student',
      kodikos: 'pass123',
      panepistimio_id: 'unipi',
      lms: 'open-eclass',
      epilegmenoi_kodikoi: ['CS102'],
    });
    expect(retry.ok).toBe(true);
    const updatedSettings = await fortose_rytheseis(periballon.apothiki);
    expect(updatedSettings.mathimataSynch).toEqual(expect.arrayContaining(['CS101', 'CS102']));
  });

  it('η fere_dentro_arxeion καταμετρά και αναφέρει παραλειφθέντες υποφακέλους αντί να τους αγνοεί σιωπηλά', async () => {
    const skipped: Array<{ diadromi: string; aitia: string }> = [];
    const http: HttpPyli = {
      async aitima(req: HttpAitima) {
        if (req.url.endsWith('/courses/CS101/document/')) {
          return ok({
            katastasi: 200,
            teliko_url: req.url,
            kefalides: {},
            keimeno: '<a href="/courses/CS101/document/index.php?openDir=/sub1">Υποφάκελος 1</a>',
          });
        }
        return ok({ katastasi: 404, teliko_url: req.url, kefalides: {}, keimeno: 'Not Found' });
      },
    };
    const res = await fere_dentro_arxeion(
      { http, base_url: 'https://uni.example.edu', cookie_diaxeiristis: new CookieDiaxeiristis() },
      { syndesi: async () => ok(undefined) },
      'CS101',
      {
        onParaleipsiFakelou: (diadromi, aitia) => skipped.push({ diadromi, aitia }),
      },
    );
    expect(res.ok).toBe(true);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]!.aitia).toContain('404');
  });
});
