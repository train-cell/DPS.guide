// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ApothikiPyli } from '@dps/core';
import { apotyxia, ok } from '@dps/core';
import { NodeFsApothiki } from '../../../../packages/adapters-node/src/storage/fs-apothiki.js';
import { ApothikiMystikaPyli, EncryptedMystikaPyli, createVault } from '../vault/vault.js';
import { ftiaxe_periballon } from '../periballon/periballon.js';
import { ParoxosPeriballontos } from '../periballon/provolos.js';
import { ParoxeApothekisis } from './aperixirto.js';
import { KatagrafiMnimis } from '../periballon/katagrafi-mnimis.js';
import {
  allaxe_aristeia,
  diavase_proodho_me_katastasi,
  diavase_rytheseis_me_katastasi,
  enimerose_rytheseis,
  fortose_rytheseis,
  grapse_rytheseis,
  katagrapse_checkin,
  proedapes_rytheseis,
} from './apothiki-ypiresies.js';
import Simera from '../othoni/simera/simera.js';

const tempDirs: string[] = [];

afterEach(() => {
  cleanup();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D11 — ενιαία αποθήκευση, διάκριση σφαλμάτων ανάγνωσης/εγγραφής και ασφάλεια check-in', () => {
  it('διακρίνει ανύπαρκτο αρχείο (ok με defaults) από κατεστραμμένο JSON ή σφάλμα ανάγνωσης (MI_EGKYRO_SXIMA)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d11-read-'));
    tempDirs.push(dir);
    const fs = new NodeFsApothiki(dir);

    // 1. Πρώτη εκτέλεση (αρχείο δεν υπάρχει) -> ok με προεπιλογές
    const fresh = await diavase_rytheseis_me_katastasi(fs);
    expect(fresh.ok).toBe(true);

    // 2. Κατεστραμμένο JSON -> ΠΡΕΠΕΙ να επιστρέφει MI_EGKYRO_SXIMA, όχι σιωπηλό reset σε defaults
    await fs.grapse_keimeno('rythmiseis.json', '{broken json');
    const corrupt = await diavase_rytheseis_me_katastasi(fs);
    expect(corrupt.ok).toBe(false);
    if (!corrupt.ok) expect(corrupt.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');

    await fs.grapse_keimeno('CS101/proodhos.json', '{broken proodhos');
    const corruptProodhos = await diavase_proodho_me_katastasi(fs, 'CS101');
    expect(corruptProodhos.ok).toBe(false);
    if (!corruptProodhos.ok) expect(corruptProodhos.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
  });

  it('η enimerose_rytheseis συγχωνεύει επιμέρους πεδία χωρίς να χάνει ανεξάρτητες ρυθμίσεις', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d11-merge-'));
    tempDirs.push(dir);
    const fs = new NodeFsApothiki(dir);
    await grapse_rytheseis(fs, {
      ...proedapes_rytheseis(),
      baseUrl: 'https://uni.example',
      onomaMontelou: 'llama3.2',
      paroxosLlm: 'ollama',
    });

    const updated = await enimerose_rytheseis(fs, { arxiExetastikis: '2027-01-15' });
    expect(updated.ok).toBe(true);
    const reloaded = await fortose_rytheseis(fs);
    expect(reloaded.arxiExetastikis).toBe('2027-01-15');
    expect(reloaded.onomaMontelou).toBe('llama3.2');
    expect(reloaded.baseUrl).toBe('https://uni.example');
  });

  it('allaxe_aristeia και katagrapse_checkin ΔΕΝ καταπίνουν αποτυχία εγγραφής', async () => {
    const failingStorage: ApothikiPyli = {
      diavase_keimeno: async () => apotyxia('DEN_VRETHIKE', 'missing'),
      diavase_dyadiko: async () => apotyxia('DEN_VRETHIKE', 'missing'),
      grapse_keimeno: async () => apotyxia('DIKTYO', 'Disk full'),
      grapse_dyadiko: async () => apotyxia('DIKTYO', 'Disk full'),
      yparxei: async () => false,
      lista: async () => ok([]),
      diagrafi: async () => ok(undefined),
    };

    await expect(allaxe_aristeia(failingStorage, 'CS101', 'en-1', true)).rejects.toThrow(/Disk full/);
    await expect(
      katagrapse_checkin(failingStorage, 'CS101', 'en-1', 30, false, '2026-12-25'),
    ).rejects.toThrow(/Disk full/);
  });

  it('η οθόνη Σήμερα δεν επιτρέπει ψεύτικο check-in χωρίς έγκυρο μάθημα/ενότητα και αναφέρει σφάλμα όταν αποτυγχάνει η εγγραφή', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d11-simera-'));
    tempDirs.push(dir);
    const rawStorage = new NodeFsApothiki(dir);
    const rawSecrets = new ApothikiMystikaPyli(rawStorage);
    const { session } = await createVault(rawStorage, 'master-pass-d11-test!');

    const periballon = ftiaxe_periballon({
      apothiki: session.storage,
      mystika: new EncryptedMystikaPyli(rawSecrets, session.dataKey),
      http: { aitima: async () => apotyxia('DIKTYO', 'offline') },
      llm: {
        montelo: 'none',
        parage_json: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
        parage_keimeno: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
      },
      rologi: { tora: () => new Date('2026-12-25T10:00:00Z') },
      katagrafi: new KatagrafiMnimis(),
    });

    // Κενό vault (κανένα μάθημα, καμία ενότητα)
    render(
      <ParoxosPeriballontos periballon={periballon}>
        <ParoxeApothekisis periballon={periballon}>
          <MemoryRouter initialEntries={['/simera']}>
            <Simera />
          </MemoryRouter>
        </ParoxeApothekisis>
      </ParoxosPeriballontos>,
    );

    await waitFor(() => expect(screen.getByTestId('simera-checkin')).toBeTruthy());
    fireEvent.click(screen.getByTestId('simera-checkin'));

    // Δεν πρέπει να γράψει ψεύτικο "Καταγράφηκε επιτυχώς!" ούτε να φτιάξει /proodhos.json με 'en-1'
    await waitFor(() => expect(screen.queryByText('Καταγράφηκε επιτυχώς!')).toBeNull());
    expect(await session.storage.yparxei('/proodhos.json')).toBe(false);
    expect(await session.storage.yparxei('proodhos.json')).toBe(false);
  });

  it('allaxe_aristeia και katagrapse_checkin αποτυγχάνουν κλειστά σε κατεστραμμένο proodhos.json χωρίς να σβήσουν δεδομένα (D11)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d11-corrupt-proodhos-'));
    tempDirs.push(dir);
    const storage = new NodeFsApothiki(dir);
    await storage.grapse_keimeno('CS101/proodhos.json', '{corrupt json');

    await expect(allaxe_aristeia(storage, 'CS101', 'en-1', true)).rejects.toThrow(/κατεστραμμένο/);
    await expect(
      katagrapse_checkin(storage, 'CS101', 'en-1', 30, false, '2026-12-25'),
    ).rejects.toThrow(/κατεστραμμένο/);
    await expect(
      katagrapse_checkin(storage, 'CS101', '   ', 30, false, '2026-12-25'),
    ).rejects.toThrow(/ενότητας/);

    const intact = await storage.diavase_keimeno('CS101/proodhos.json');
    expect(intact.ok && intact.timi).toBe('{corrupt json');
  });
});
