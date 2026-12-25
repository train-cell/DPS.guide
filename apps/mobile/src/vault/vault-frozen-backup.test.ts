import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { apotyxia } from '@dps/core';
import { FakeMystika, MnimiApothiki } from '@dps/core/testing';
import {
  EncryptedMystikaPyli,
  createEncryptedBackup,
  createVault,
  restoreEncryptedBackup,
  unlockVault,
} from './vault.js';

/**
 * Παγωμένα `.dpsbackup` που παρήγαγε ο ΠΡΑΓΜΑΤΙΚΟΣ κώδικας παλιών εκδόσεων (το όνομα έχει το commit),
 * με συνθετικά δεδομένα. ΔΕΝ ξαναδημιουργούνται: αν κοκκινίσει κάτι εδώ, η αλλαγή σπάει
 * υπάρχοντα αντίγραφα φοιτητών και πρέπει να διορθωθεί ο κώδικας, όχι το αρχείο.
 */
const FAKELOS = new URL('../../test-fixtures/backups/', import.meta.url);
const diavase = (onoma: string): Buffer => readFileSync(fileURLToPath(new URL(onoma, FAKELOS)));
const backup = (onoma: string): Blob => new Blob([new Uint8Array(diavase(`${onoma}.dpsbackup`))]);
const MASTER = 'frozen-master-password-2026';
const BACKUP = 'frozen-backup-password-2026';

async function epanafere(onoma: string) {
  const storage = new MnimiApothiki();
  const secrets = new FakeMystika();
  await restoreEncryptedBackup(storage, secrets, backup(onoma), BACKUP);
  return { storage, secrets };
}

describe('συμβατότητα με παγωμένα backups προηγούμενων εκδόσεων', () => {
  it.each([
    ['v1-f67844d', 'DPSBKP01'],
    ['v2-8cf99a9', 'DPSBKP02'],
    ['v2-781f29c', 'DPSBKP02'],
  ])('%s: επαναφέρει αρχεία, πρόοδο και μυστικά και μένει εγγράψιμο', async (onoma, magic) => {
    expect(diavase(`${onoma}.dpsbackup`).subarray(0, 8).toString()).toBe(magic);
    const { storage, secrets } = await epanafere(onoma);

    const session = await unlockVault(storage, MASTER);

    const rythmiseis = await session.storage.diavase_keimeno('rythmiseis.json');
    expect(rythmiseis.ok && JSON.parse(rythmiseis.timi)).toEqual({
      baseUrl: 'https://lms.example', themaId: 'emerald', mathimataSynch: ['CS42'],
    });
    const proodos = await session.storage.diavase_keimeno('CS42/.spoudes/proodos.json');
    expect(proodos.ok && JSON.parse(proodos.timi)).toMatchObject({ aristeiesEnotiton: ['en-1'], checkins: [{ pragmatika_lepta: 40 }] });
    const pdf = await session.storage.diavase_dyadiko('CS42/arxeia/διάλεξη 1.pdf');
    expect(pdf.ok && [...pdf.timi]).toEqual(Array.from({ length: 3000 }, (_, i) => (i * 31) % 256));
    expect(await new EncryptedMystikaPyli(secrets, session.dataKey).pare('llm_api_key')).toBe('synthetic-frozen-key');

    expect(await session.storage.grapse_keimeno('neo.txt', 'μετά την επαναφορά')).toMatchObject({ ok: true });
    expect(await session.storage.diavase_keimeno('neo.txt')).toMatchObject({ ok: true, timi: 'μετά την επαναφορά' });
  });

  it('το recovery key της παλιάς έκδοσης ανοίγει ακόμη το vault', async () => {
    const kleidia = JSON.parse(diavase('recovery.json').toString()) as Record<string, string>;
    const { storage } = await epanafere('v1-f67844d');
    const session = await unlockVault(storage, kleidia['v1-f67844d']!);
    expect(await session.storage.yparxei('rythmiseis.json')).toBe(true);
  });

  it('παλιό ΑΔΕΙΟ vault χωρίς index.enc επαναφέρεται και δέχεται εγγραφές', async () => {
    const { storage, secrets } = await epanafere('v1-f67844d-keno');
    expect(await storage.yparxei('.dps-vault/index.enc')).toBe(false);

    const session = await unlockVault(storage, MASTER);

    expect(await session.storage.lista('.')).toEqual({ ok: true, timi: [] });
    expect(await session.storage.grapse_keimeno('proto.txt', 'πρώτο αρχείο')).toMatchObject({ ok: true });
    expect(await new EncryptedMystikaPyli(secrets, session.dataKey).pare('llm_api_key')).toBe('synthetic-frozen-key');
  });

  it('χαμένος κατάλογος ενώ υπάρχουν αρχεία: το ξεκλείδωμα δεν γράφει κενό κατάλογο από πάνω', async () => {
    const { storage } = await epanafere('v2-781f29c');
    await storage.diagrafi('.dps-vault/index.enc');

    const session = await unlockVault(storage, MASTER);

    expect(await storage.yparxei('.dps-vault/index.enc')).toBe(false);
    expect((await session.storage.grapse_keimeno('neo.txt', 'x')).ok).toBe(false);
  });
});

describe('επαναφορά χωρίς φόρτωση όλου του backup στη μνήμη', () => {
  async function pigi(arxeia: number, megethos: number): Promise<Blob> {
    const storage = new MnimiApothiki();
    const { session } = await createVault(storage, MASTER);
    for (let i = 0; i < arxeia; i++) await session.storage.grapse_dyadiko(`CS42/${i}.bin`, new Uint8Array(megethos).fill(i));
    return createEncryptedBackup(storage, new FakeMystika(), BACKUP);
  }

  it('κάθε αρχείο γράφεται αμέσως στον δίσκο και το header τελευταίο', async () => {
    const vlob = await pigi(6, 400_000);
    const storage = new MnimiApothiki();
    const symvanta: string[] = [];
    const roi = vlob.stream.bind(vlob);
    vi.spyOn(vlob, 'stream').mockImplementation(() => {
      symvanta.push('πέρασμα');
      return roi().pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
        transform(tmima, elegktis) { symvanta.push('ανάγνωση'); elegktis.enqueue(tmima); },
      }));
    });
    const grapse = storage.grapse_dyadiko.bind(storage);
    storage.grapse_dyadiko = async (diadromi, dedomena) => {
      symvanta.push(diadromi.includes('/objects/') ? 'αντικείμενο' : diadromi);
      return grapse(diadromi, dedomena);
    };

    await restoreEncryptedBackup(storage, new FakeMystika(), vlob, BACKUP);

    const defteroPerasma = symvanta.lastIndexOf('πέρασμα');
    expect(symvanta.filter((s) => s === 'πέρασμα')).toHaveLength(2);
    // Πρώτο πέρασμα: μόνο έλεγχος, καμία εγγραφή πριν επαληθευτεί όλο το αρχείο
    expect(symvanta.slice(0, defteroPerasma).every((s) => s === 'πέρασμα' || s === 'ανάγνωση')).toBe(true);
    // Δεύτερο πέρασμα: οι εγγραφές μπλέκονται με τις αναγνώσεις, άρα δεν μαζεύονται πρώτα όλα στη μνήμη
    const egrafes = symvanta.slice(defteroPerasma);
    expect(egrafes.indexOf('αντικείμενο')).toBeLessThan(egrafes.lastIndexOf('ανάγνωση'));
    expect(egrafes.filter((s) => s === 'αντικείμενο')).toHaveLength(6);
    expect(egrafes.at(-1)).toBe('.dps-vault/header.json');
  });

  it('γεμάτος δίσκος στη μέση της εγγραφής αφήνει τη συσκευή κενή, ακόμη κι αν μία διαγραφή σκάσει', async () => {
    const vlob = await pigi(4, 1000);
    const storage = new MnimiApothiki();
    const grapse = storage.grapse_dyadiko.bind(storage);
    let egrafes = 0;
    storage.grapse_dyadiko = async (diadromi, dedomena) =>
      ++egrafes > 3 ? apotyxia('AGNOSTO', 'γεμάτος δίσκος') : grapse(diadromi, dedomena);
    const diagrafi = storage.diagrafi.bind(storage);
    let diagrafes = 0;
    storage.diagrafi = async (diadromi) => {
      const apotelesma = await diagrafi(diadromi);
      if (++diagrafes === 1) throw new Error('η πρώτη διαγραφή σκάει μετά την εκτέλεση');
      return apotelesma;
    };

    await expect(restoreEncryptedBackup(storage, new FakeMystika(), vlob, BACKUP)).rejects.toThrow('Δεν ήταν δυνατή η εγγραφή');

    expect(await storage.lista('.dps-vault')).toEqual({ ok: true, timi: [] });
  });

  it('backup με αρχεία αλλά χωρίς index.enc απορρίπτεται πριν γραφτεί οτιδήποτε', async () => {
    const pigaio = new MnimiApothiki();
    const { session } = await createVault(pigaio, MASTER);
    await session.storage.grapse_keimeno('CS42/a.txt', 'α');
    await pigaio.diagrafi('.dps-vault/index.enc');
    const vlob = await createEncryptedBackup(pigaio, new FakeMystika(), BACKUP);
    const storage = new MnimiApothiki();
    const grapse = vi.spyOn(storage, 'grapse_dyadiko');

    await expect(restoreEncryptedBackup(storage, new FakeMystika(), vlob, BACKUP)).rejects.toThrow('κατάλογο αρχείων');

    expect(grapse).not.toHaveBeenCalled();
  });

  it('backup με κατεστραμμένο index.enc απορρίπτεται πριν γραφτεί οτιδήποτε', async () => {
    const pigaio = new MnimiApothiki();
    const { session } = await createVault(pigaio, MASTER);
    await session.storage.grapse_keimeno('CS42/a.txt', 'α');
    await pigaio.grapse_dyadiko('.dps-vault/index.enc', new TextEncoder().encode('{"iv":'));
    const vlob = await createEncryptedBackup(pigaio, new FakeMystika(), BACKUP);
    const storage = new MnimiApothiki();
    const grapse = vi.spyOn(storage, 'grapse_dyadiko');

    await expect(restoreEncryptedBackup(storage, new FakeMystika(), vlob, BACKUP)).rejects.toThrow('έγκυρο κατάλογο αρχείων');

    expect(grapse).not.toHaveBeenCalled();
  });
});
