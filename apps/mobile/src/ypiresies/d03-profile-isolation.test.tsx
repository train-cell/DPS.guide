// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { apotyxia } from '@dps/core';
import { NodeFsApothiki } from '../../../../packages/adapters-node/src/storage/fs-apothiki.js';
import { ApothikiMystikaPyli, EncryptedMystikaPyli, createVault } from '../vault/vault.js';
import { ftiaxe_periballon } from '../periballon/periballon.js';
import { ParoxosPeriballontos } from '../periballon/provolos.js';
import { KatagrafiMnimis } from '../periballon/katagrafi-mnimis.js';
import { ParoxeApothekisis } from '../apothiki/aperixirto.js';
import { OdoiNavigisis } from '../navigasi/odoi.js';
import { read_course_gemini_opt_in, write_course_gemini_opt_in } from './ai-policy.js';
import { fortose_proodho, grapse_proodho, grapse_rytheseis, proedapes_rytheseis } from '../apothiki/apothiki-ypiresies.js';
import { fortose_synomilia_apo_apothiki, diadromi_synomilias } from './synomilia.js';
import {
  anakalese_apothikevmena_diapistevtiria,
  metavasi_palaiou_vault_se_profil,
} from './profil.js';

const tempDirs: string[] = [];

async function makeVaultPeriballon() {
  const dir = mkdtempSync(join(tmpdir(), 'dps-d03-'));
  tempDirs.push(dir);
  const rawStorage = new NodeFsApothiki(dir);
  const rawSecrets = new ApothikiMystikaPyli(rawStorage);
  const { session } = await createVault(rawStorage, 'master-pass-d03-test!');
  const mystika = new EncryptedMystikaPyli(rawSecrets, session.dataKey);
  const periballon = ftiaxe_periballon({
    apothiki: session.storage,
    mystika,
    http: { aitima: async () => apotyxia('DIKTYO', 'offline') },
    llm: {
      montelo: 'none',
      parage_json: async () => apotyxia('MI_YPOSTIRIZOMENO', 'offline'),
      parage_keimeno: async () => apotyxia('MI_YPOSTIRIZOMENO', 'offline'),
    },
    rologi: { tora: () => new Date('2026-12-25T12:00:00Z') },
    katagrafi: new KatagrafiMnimis(),
  });
  return { periballon, session, rawStorage, rawSecrets };
}

afterEach(() => {
  cleanup();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D03 — απομόνωση προφίλ, συντηρητική διάρκεια διαπιστευτηρίων και token-only επανεκκίνηση', () => {
  it('δύο προφίλ με το ίδιο course ID "42" δεν μοιράζονται opt-in, πρόοδο ή ιστορικό Tutor', async () => {
    const { periballon } = await makeVaultPeriballon();
    const profilA = 'p_uni_alpha_user1';
    const profilB = 'p_uni_beta_user2';

    await write_course_gemini_opt_in(periballon.apothiki, '42', true, profilA);
    expect(await read_course_gemini_opt_in(periballon.apothiki, '42', profilA)).toBe(true);
    expect(await read_course_gemini_opt_in(periballon.apothiki, '42', profilB)).toBe(false);

    await grapse_proodho(
      periballon.apothiki,
      '42',
      { aristeiesEnotiton: ['en-1'], checkins: [{ enotita_id: 'en-1', imerominia: '2026-12-25', pragmatika_lepta: 40, oloklirothike: true }] },
      profilA,
    );
    const proodhosA = await fortose_proodho(periballon.apothiki, '42', profilA);
    const proodhosB = await fortose_proodho(periballon.apothiki, '42', profilB);
    expect(proodhosA.aristeiesEnotiton).toEqual(['en-1']);
    expect(proodhosB.aristeiesEnotiton).toEqual([]);

    const pathA = diadromi_synomilias('42', 'en-1', profilA);
    await periballon.apothiki.grapse_keimeno(pathA, `${JSON.stringify({ rolos: 'xristis', keimeno: 'Ερώτηση προφίλ Α' })}\n`);
    const histA = await fortose_synomilia_apo_apothiki(periballon.apothiki, '42', 'en-1', profilA);
    const histB = await fortose_synomilia_apo_apothiki(periballon.apothiki, '42', 'en-1', profilB);
    expect(histA).toHaveLength(1);
    expect(histB).toHaveLength(0);
  });

  it('token-only Moodle προφίλ (χωρίς username/password) ανοίγει απευθείας στο Σήμερα μετά από επανεκκίνηση', async () => {
    const { periballon } = await makeVaultPeriballon();
    await periballon.mystika.vale('eclass_base_url', 'https://moodle.example.edu');
    await periballon.mystika.vale('moodle_webservice_token', 'synth-moodle-ws-token');
    await grapse_rytheseis(periballon.apothiki, {
      ...proedapes_rytheseis(),
      baseUrl: 'https://moodle.example.edu',
      panepistimioId: 'custom',
      mathimataSynch: ['42'],
    });
    await periballon.apothiki.grapse_keimeno(
      'mathimata.json',
      JSON.stringify([{ kodikos: '42', titlos: 'Αλγόριθμοι', url: 'https://moodle.example.edu/course/view.php?id=42', epilegmeno: true }]),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <ParoxosPeriballontos periballon={periballon}>
          <ParoxeApothekisis periballon={periballon}>
            <OdoiNavigisis />
          </ParoxeApothekisis>
        </ParoxosPeriballontos>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByTestId('simera-ekran')).toBeTruthy(), { timeout: 3000 });
    expect(screen.queryByTestId('proedri-ekran')).toBeNull();
  });

  it('τοπική ανάγνωση χωρίς αποθηκευμένο κωδικό (session-only) ανοίγει στο Σήμερα μετά από επανεκκίνηση', async () => {
    const { periballon } = await makeVaultPeriballon();
    await grapse_rytheseis(periballon.apothiki, {
      ...proedapes_rytheseis(),
      baseUrl: 'https://thales.cs.unipi.gr',
      panepistimioId: 'unipi',
      mathimataSynch: ['CS101'],
    });
    await periballon.apothiki.grapse_keimeno(
      'mathimata.json',
      JSON.stringify([{ kodikos: 'CS101', titlos: 'Προγραμματισμός', url: 'https://thales.cs.unipi.gr/courses/CS101/', epilegmeno: true }]),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <ParoxosPeriballontos periballon={periballon}>
          <ParoxeApothekisis periballon={periballon}>
            <OdoiNavigisis />
          </ParoxeApothekisis>
        </ParoxosPeriballontos>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByTestId('simera-ekran')).toBeTruthy(), { timeout: 3000 });
    expect(screen.queryByTestId('proedri-ekran')).toBeNull();
  });

  it('η ανάκληση αποθηκευμένων στοιχείων LMS διαγράφει κωδικούς και token αλλά διατηρεί την τοπική ύλη', async () => {
    const { periballon } = await makeVaultPeriballon();
    await periballon.mystika.vale('eclass_onoma_xristi', 'synth_user');
    await periballon.mystika.vale('eclass_kodikos', 'SYNTH_PASS');
    await periballon.mystika.vale('moodle_webservice_token', 'SYNTH_TOKEN');
    await periballon.apothiki.grapse_keimeno('mathimata.json', JSON.stringify([{ kodikos: 'CS101', titlos: 'Τοπικό', url: 'https://uni.example/CS101', epilegmeno: true }]));

    const revoked = await anakalese_apothikevmena_diapistevtiria(periballon.apothiki, periballon.mystika, periballon.http);
    expect(revoked.ok).toBe(true);
    expect(await periballon.mystika.pare('eclass_onoma_xristi')).toBeNull();
    expect(await periballon.mystika.pare('eclass_kodikos')).toBeNull();
    expect(await periballon.mystika.pare('moodle_webservice_token')).toBeNull();
    expect(await periballon.apothiki.yparxei('mathimata.json')).toBe(true);
  });

  it('σε αμφίβολη παλιά αντιστοίχιση διατηρεί τα δεδομένα, ζητά επιβεβαίωση προφίλ και κλείνει το cloud opt-in', async () => {
    const { periballon } = await makeVaultPeriballon();
    await periballon.apothiki.grapse_keimeno('mathimata.json', JSON.stringify([{ kodikos: '42', titlos: 'Παλιό Μάθημα', url: 'https://old.example/42', epilegmeno: true }]));
    await write_course_gemini_opt_in(periballon.apothiki, '42', true);
    await periballon.mystika.vale('eclass_base_url', 'https://old.example');
    await grapse_rytheseis(periballon.apothiki, { ...proedapes_rytheseis(), baseUrl: 'https://different.example' });

    const migrated = await metavasi_palaiou_vault_se_profil(periballon.apothiki, periballon.mystika);
    expect(migrated).not.toBeNull();
    expect(migrated?.xreiazetaiEpivevaiosi).toBe(true);
    expect(migrated?.apothikevmenaDiapistevtiria).toBe(false);
    // Το υπάρχον μάθημα διατηρήθηκε ανέπαφο
    expect(await periballon.apothiki.yparxei('mathimata.json')).toBe(true);
    // Το cloud opt-in ξεκινάει ΚΛΕΙΣΤΟ
    expect(await read_course_gemini_opt_in(periballon.apothiki, '42')).toBe(false);
  });
});
