// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Enotita } from '@dps/core';
import { apotyxia, ftiaxe_programma, topiki_imerominia_iso } from '@dps/core';
import { NodeFsApothiki } from '../../../../packages/adapters-node/src/storage/fs-apothiki.js';
import { ApothikiMystikaPyli, EncryptedMystikaPyli, createVault } from '../vault/vault.js';
import { ftiaxe_periballon } from '../periballon/periballon.js';
import { ParoxosPeriballontos } from '../periballon/provolos.js';
import { ParoxeApothekisis } from '../apothiki/aperixirto.js';
import { KatagrafiMnimis } from '../periballon/katagrafi-mnimis.js';
import { diadromi_apodosis, fortose_apodosi } from '../ypiresies/themata.js';
import Simera from '../othoni/simera/simera.js';

const tempDirs: string[] = [];

function unit(
  id: string,
  titlos: string,
  lepta: number,
  seira: number,
  proap: string[] = [],
  ennoies: string[] = [titlos],
): Enotita {
  return {
    id,
    titlos,
    piges: [{ arxeio_id: 'f1', apo: 1, eos: 2 }],
    ennoies,
    proapaitoumenes: proap.map((p) => ({ enotita_id: p, isxys: 'isxyri' as const })),
    seira,
    lepta_ektimisi: lepta,
    apodosi_exetasis: null,
  };
}

afterEach(() => {
  cleanup();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D12 — κοινός planner, σύνθετα IDs, τοπική ημερομηνία/DST, διαδρομή apodosi και προσαρμοστικό πλάνο', () => {
  it('η topiki_imerominia_iso επιστρέφει τοπική ημέρα Europe/Athens μετά τα μεσάνυχτα και στην αλλαγή ώρας DST', () => {
    // 2026-03-29 00:30 EET (2026-03-28T22:30:00Z): σε UTC είναι 28/03, στην Αθήνα είναι 29/03!
    expect(topiki_imerominia_iso(new Date('2026-03-28T22:30:00Z'), 'Europe/Athens')).toBe('2026-03-29');
    // Αμέσως μετά την αλλαγή θερινής ώρας (04:05 EEST = 01:05Z)
    expect(topiki_imerominia_iso(new Date('2026-03-29T01:05:00Z'), 'Europe/Athens')).toBe('2026-03-29');
    // Φθινοπωρινό DST (2026-10-25 00:15 EEST = 2026-10-24T21:15:00Z)
    expect(topiki_imerominia_iso(new Date('2026-10-24T21:15:00Z'), 'Europe/Athens')).toBe('2026-10-25');
  });

  it('η ftiaxe_programma υποστηρίζει 2 μαθήματα που έχουν ΚΑΙ ΤΑ ΔΥΟ ενότητα "en-1" χωρίς MI_EGKYRO_SXIMA', () => {
    const res = ftiaxe_programma({
      mathimata: [
        { kodikos_mathimatos: 'CS101', imerominia_exetasis: '2027-01-15', enotites: [unit('en-1', 'CS Εισαγωγή', 30, 1)] },
        { kodikos_mathimatos: 'MATH201', imerominia_exetasis: '2027-01-20', enotites: [unit('en-1', 'Μαθηματικά Όρια', 30, 1)] },
      ],
      diathesimotita: { ana_imera_evdomadas: [60, 60, 60, 60, 60, 60, 60], overrides: {} },
      checkins: [
        { kodikos_mathimatos: 'CS101', enotita_id: 'en-1', imerominia: '2027-01-01', pragmatika_lepta: 30, oloklirothike: true },
      ],
      simera: '2027-01-02',
      arxi_exetastikis: null,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      const neaYli = res.timi.meres.flatMap((m) => m.ergasies).filter((e) => e.eidos === 'nea_yli');
      // Το CS101::en-1 ολοκληρώθηκε, ενώ το MATH201::en-1 ΠΡΕΠΕΙ να παραμείνει προγραμματισμένο!
      expect(neaYli.some((e) => e.kodikos_mathimatos === 'MATH201' && e.enotita_id === 'en-1')).toBe(true);
      expect(neaYli.some((e) => e.kodikos_mathimatos === 'CS101' && e.enotita_id === 'en-1')).toBe(false);
    }
  });

  it('λάθος απάντηση Leitner (κουτί 1 due σήμερα) προγραμματίζει επανάληψη της ενότητας στο πλάνο της ημέρας', () => {
    const res = ftiaxe_programma({
      mathimata: [
        {
          kodikos_mathimatos: 'CS101',
          imerominia_exetasis: '2027-01-20',
          enotites: [
            unit('en-1', 'Αναδρομή', 30, 1, [], ['Αναδρομή']),
            unit('en-2', 'Δέντρα', 30, 2, ['en-1'], ['Δέντρα']),
          ],
          katastasi_mathisis: [
            { ennoia: 'Αναδρομή', kouti: 1, epomeni_epanalipsi: '2027-01-05', sosta_seiri: 0 },
          ],
        },
      ],
      diathesimotita: { ana_imera_evdomadas: [60, 60, 60, 60, 60, 60, 60], overrides: {} },
      checkins: [
        { kodikos_mathimatos: 'CS101', enotita_id: 'en-1', imerominia: '2027-01-01', pragmatika_lepta: 30, oloklirothike: true },
      ],
      simera: '2027-01-05',
      arxi_exetastikis: null,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      const todayTasks = res.timi.meres.find((m) => m.imerominia === '2027-01-05')?.ergasies ?? [];
      expect(todayTasks.some((e) => e.eidos === 'epanalipsi' && e.enotita_id === 'en-1')).toBe(true);
    }
  });

  it('η diadromi_apodosis & fortose_apodosi χρησιμοποιούν <course>/.spoudes/apodosi.json με profile scoping', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d12-apodosi-'));
    tempDirs.push(dir);
    const fs = new NodeFsApothiki(dir);

    expect(diadromi_apodosis('CS101')).toBe('CS101/.spoudes/apodosi.json');
    expect(diadromi_apodosis('CS101', 'prof-1')).toBe('profila/prof-1/CS101/.spoudes/apodosi.json');

    await fs.grapse_keimeno('profila/prof-1/CS101/.spoudes/apodosi.json', JSON.stringify({ 'en-1': 25 }));
    const loaded = await fortose_apodosi(fs, 'CS101', 'prof-1');
    expect(loaded).toEqual({ 'en-1': 25 });
  });

  it('η οθόνη Σήμερα προσαρμόζει τους στόχους της ημέρας από τον κοινό planner (δεν κόβει τυφλά τις πρώτες 3 ενότητες)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d12-simera-'));
    tempDirs.push(dir);
    const rawStorage = new NodeFsApothiki(dir);
    const rawSecrets = new ApothikiMystikaPyli(rawStorage);
    const { session } = await createVault(rawStorage, 'master-pass-d12-test!');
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

    await session.storage.grapse_keimeno('rythmiseis.json', JSON.stringify({
      baseUrl: 'https://uni.example',
      mathimataSynch: ['CS101'],
      exetaseis: [{ kodikos_mathimatos: 'CS101', imerominia: '2027-01-10', tropos: 'kleista_vivlia' }],
      templateLepton: [
        { imera: 1, lepta: 60 }, { imera: 2, lepta: 60 }, { imera: 3, lepta: 60 },
        { imera: 4, lepta: 60 }, { imera: 5, lepta: 60 }, { imera: 6, lepta: 60 }, { imera: 7, lepta: 60 },
      ],
      overridesLepton: [],
    }));
    await session.storage.grapse_keimeno('mathimata.json', JSON.stringify([
      { kodikos: 'CS101', titlos: 'Αλγόριθμοι', url: 'https://uni.example/CS101', epilegmeno: true },
    ]));
    await session.storage.grapse_keimeno('CS101/.spoudes/xartis.json', JSON.stringify({
      kodikos_mathimatos: 'CS101',
      ekdosi_prompt: 'v1',
      dimiourgithike: '2026-12-20',
      enotites: [
        unit('en-1', 'Ενότητα 1 Ολοκληρωμένη', 30, 1),
        unit('en-2', 'Ενότητα 2 Ολοκληρωμένη', 30, 2, ['en-1']),
        unit('en-3', 'Ενότητα 3 Ολοκληρωμένη', 30, 3, ['en-2']),
        unit('en-4', 'Ενότητα 4 Επόμενη Πραγματική', 30, 4, ['en-3']),
      ],
    }));
    // Ο φοιτητής έχει ήδη ολοκληρώσει τις 3 πρώτες ενότητες (με check-ins)
    await session.storage.grapse_keimeno('CS101/proodhos.json', JSON.stringify({
      aristeiesEnotiton: ['en-1', 'en-2', 'en-3'],
      checkins: [
        { kodikos_mathimatos: 'CS101', enotita_id: 'en-1', imerominia: '2026-12-20', pragmatika_lepta: 30, oloklirothike: true },
        { kodikos_mathimatos: 'CS101', enotita_id: 'en-2', imerominia: '2026-12-21', pragmatika_lepta: 30, oloklirothike: true },
        { kodikos_mathimatos: 'CS101', enotita_id: 'en-3', imerominia: '2026-12-22', pragmatika_lepta: 30, oloklirothike: true },
      ],
    }));

    render(
      <ParoxosPeriballontos periballon={periballon}>
        <ParoxeApothekisis periballon={periballon} kodikosMathimatos="CS101">
          <MemoryRouter initialEntries={['/simera']}>
            <Simera />
          </MemoryRouter>
        </ParoxeApothekisis>
      </ParoxosPeriballontos>,
    );

    // Η Σήμερα ΠΡΕΠΕΙ να προτείνει την Ενότητα 4 (όχι απλώς τις πρώτες 3 ήδη ολοκληρωμένες!)
    await waitFor(() => {
      expect(screen.getByText('Ενότητα 4 Επόμενη Πραγματική')).toBeTruthy();
    });
  });
});
