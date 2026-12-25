// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { EidopoiiseisPugi, EidopoiisiGRAMMAT } from '@dps/adapters-capacitor';
import { apotyxia } from '@dps/core';
import { NodeFsApothiki } from '../../../../packages/adapters-node/src/storage/fs-apothiki.js';
import { ApothikiMystikaPyli, EncryptedMystikaPyli, createVault } from '../vault/vault.js';
import { ftiaxe_periballon } from '../periballon/periballon.js';
import { ParoxosPeriballontos } from '../periballon/provolos.js';
import { ParoxeApothekisis } from '../apothiki/aperixirto.js';
import { KatagrafiMnimis } from '../periballon/katagrafi-mnimis.js';
import { dimiourgise_ypiresies_eidopoiseon } from './sindesi.js';
import EidopoiiseisRoute from './route.js';
import { FwnitikiKarta } from '../othoni/mathimata/fwnitiki-karta.js';

const tempDirs: string[] = [];

function createLocalNotificationStore(initialPerm: 'granted' | 'denied' = 'granted') {
  const pending = new Map<number, EidopoiisiGRAMMAT>();
  let permission = initialPerm;
  const pugi: EidopoiiseisPugi = {
    checkPermissions: async () => ({ display: permission }),
    requestPermissions: async () => ({ display: permission }),
    schedule: async ({ notifications }) => {
      if (permission !== 'granted') throw new Error('Permission denied');
      for (const n of notifications) pending.set(n.id, n);
      return { notifications: notifications.map((n) => ({ id: n.id })) };
    },
    cancel: async ({ notifications }) => {
      for (const n of notifications) pending.delete(n.id);
    },
    cancelAll: async () => {
      pending.clear();
    },
    getPending: async () => ({ notifications: [...pending.values()] }),
    registerActionTypes: async () => undefined,
  };
  return { pugi, pending, setPermission: (p: 'granted' | 'denied') => { permission = p; } };
}

afterEach(() => {
  cleanup();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D13 — πραγματικός προγραμματισμός υπενθυμίσεων από το πλάνο, ιδιωτικοί τίτλοι και γραπτό fallback φωνητικής', () => {
  it('προγραμματίζει πραγματικές υπενθυμίσεις από τον κοινό planner, υποστηρίζει ιδιωτικούς τίτλους και ακύρωση', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dps-d13-rem-'));
    tempDirs.push(dir);
    const rawStorage = new NodeFsApothiki(dir);
    const rawSecrets = new ApothikiMystikaPyli(rawStorage);
    const { session } = await createVault(rawStorage, 'master-pass-d13-test!');
    const periballon = ftiaxe_periballon({
      apothiki: session.storage,
      mystika: new EncryptedMystikaPyli(rawSecrets, session.dataKey),
      http: { aitima: async () => apotyxia('DIKTYO', 'offline') },
      llm: {
        montelo: 'none',
        parage_json: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
        parage_keimeno: async () => apotyxia('MI_YPOSTIRIZOMENO', 'unused'),
      },
      rologi: { tora: () => new Date('2026-12-25T08:00:00Z') },
      katagrafi: new KatagrafiMnimis(),
    });

    await session.storage.grapse_keimeno('rythmiseis.json', JSON.stringify({
      baseUrl: 'https://uni.example',
      mathimataSynch: ['CS101'],
      einaiEidopoieseis: true,
      idiotikoiTitloiEidopoiseon: true,
      exetaseis: [{ kodikos_mathimatos: 'CS101', imerominia: '2027-01-10', tropos: 'kleista_vivlia' }],
      templateLepton: [
        { imera: 1, lepta: 60 }, { imera: 2, lepta: 60 }, { imera: 3, lepta: 60 },
        { imera: 4, lepta: 60 }, { imera: 5, lepta: 60 }, { imera: 6, lepta: 60 }, { imera: 7, lepta: 60 },
      ],
      overridesLepton: [],
    }));
    await session.storage.grapse_keimeno('mathimata.json', JSON.stringify([
      { kodikos: 'CS101', titlos: 'Κρυπτογραφία & Ασφάλεια', url: 'https://uni.example/CS101', epilegmeno: true },
    ]));
    await session.storage.grapse_keimeno('CS101/.spoudes/xartis.json', JSON.stringify({
      kodikos_mathimatos: 'CS101',
      ekdosi_prompt: 'v1',
      dimiourgithike: '2026-12-20',
      enotites: [{
        id: 'en-aes',
        titlos: 'Συμμετρική Κρυπτογράφηση AES',
        piges: [{ arxeio_id: 'f1', apo: 1, eos: 2 }],
        ennoies: ['AES'],
        proapaitoumenes: [],
        seira: 1,
        lepta_ektimisi: 30,
        apodosi_exetasis: null,
      }],
    }));

    const store = createLocalNotificationStore('granted');
    const ypiresies = dimiourgise_ypiresies_eidopoiseon(store.pugi, periballon.rologi);

    render(
      <ParoxosPeriballontos periballon={periballon}>
        <ParoxeApothekisis periballon={periballon} kodikosMathimatos="CS101">
          <MemoryRouter>
            <EidopoiiseisRoute ypiresiesEidopoiseon={ypiresies} />
          </MemoryRouter>
        </ParoxeApothekisis>
      </ParoxosPeriballontos>,
    );

    // Περιμένουμε να φορτώσει το πλάνο, οι ρυθμίσεις από το vault και η άδεια ειδοποιήσεων
    await waitFor(() => {
      expect(screen.getByTestId('eidopoiseis-idiotikoi-titloi').getAttribute('aria-checked')).toBe('true');
      expect((screen.getByTestId('eidopoiseis-sync-planou') as HTMLButtonElement).disabled).toBe(false);
      expect(screen.getByText(/Κρυπτογραφία & Ασφάλεια/)).toBeTruthy();
    });
    fireEvent.click(screen.getByTestId('eidopoiseis-sync-planou'));

    await waitFor(() => expect(store.pending.size).toBeGreaterThan(0));
    // Με ενεργούς ιδιωτικούς τίτλους, ΔΕΝ αποκαλύπτεται το όνομα μαθήματος/ενότητας στην ειδοποίηση!
    for (const notif of store.pending.values()) {
      expect(notif.title).not.toContain('Κρυπτογραφία');
      expect(notif.body).not.toContain('AES');
    }

    // Ακύρωση όλων αδειάζει τις εκκρεμείς
    fireEvent.click(screen.getByTestId('eidopoiseis-akiro-oles'));
    await waitFor(() => expect(store.pending.size).toBe(0));
  });

  it('η FwnitikiKarta διαθέτει γραπτό fallback όταν δεν υπάρχει Web Speech API και σαφή ενημέρωση υπηρεσίας', () => {
    let passed = false;
    render(
      <FwnitikiKarta
        erwtisi="Τι σημαίνει LIFO;"
        stoxosApantisi="Last In First Out στη στοίβα"
        lexeisKleidia={['last', 'first', 'στοιβα']}
        ennoia="Στοίβα"
        onEpityxia={() => { passed = true; }}
      />,
    );

    // Ενημέρωση για τη χρήση εξωτερικής/συστήματος υπηρεσίας αναγνώρισης ομιλίας
    expect(screen.getByTestId('fwnitiki-plhroforia-ypiresias')).toBeTruthy();

    // Γραπτή υποβολή χωρίς μικρόφωνο/Web Speech API
    const input = screen.getByTestId('fwnitiki-grapto-input');
    fireEvent.change(input, { target: { value: 'Last In First Out στη στοίβα' } });
    fireEvent.click(screen.getByTestId('fwnitiki-grapto-ypovoli'));

    expect(passed).toBe(true);
    expect(screen.getByTestId('fwnitiki-badge-epityxia')).toBeTruthy();
  });
});
