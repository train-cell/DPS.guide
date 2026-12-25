import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';
import { mystika_contract } from '@dps/core/testing';
import { CapacitorMystikaPyli, dimiourgise_mystika_pyli } from '../src/mystika/idiotiki-periohi.js';

/** Όπως το iOS Keychain: η τοπική και η iCloud-synced εγγραφή του ίδιου κλειδιού είναι ΔΙΑΦΟΡΕΤΙΚΕΣ. */
const h = vi.hoisted(() => {
  const timi = new Map<string, string>();
  const synced = new Map<string, string>();
  return {
    timi,
    synced,
    platform: 'android',
    sfalma_set: false,
    sfalma_get: false,
    sfalma_remove: false,
    sfalma_get_kleidia: new Set<string>(),
  };
});

vi.mock('@aparajita/capacitor-secure-storage', () => ({
  KeychainAccess: { whenUnlockedThisDeviceOnly: 1 },
  SecureStorage: {
    setSynchronize: vi.fn(async () => undefined),
    setDefaultKeychainAccess: vi.fn(async () => undefined),
    keys: vi.fn(async () => [...h.timi.keys()]),
    get: vi.fn(async (k: string, _convertDate?: boolean, sync?: boolean) => {
      if (h.sfalma_get || h.sfalma_get_kleidia.has(k)) {
        throw new Error('κλειδωμένο storage');
      }
      return (sync ? h.synced : h.timi).get(k) ?? null;
    }),
    set: vi.fn(async (k: string, v: string, _convertDate?: boolean, sync?: boolean) => {
      if (h.sfalma_set) {
        throw new Error('μη διαθέσιμο storage');
      }
      (sync ? h.synced : h.timi).set(k, v);
    }),
    remove: vi.fn(async (k: string, sync?: boolean) => {
      if (h.sfalma_remove) {
        throw new Error('μη διαθέσιμο storage');
      }
      return (sync ? h.synced : h.timi).delete(k);
    }),
  },
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => h.platform } }));

describe('CapacitorMystikaPyli', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.timi.clear();
    h.synced.clear();
    h.sfalma_get_kleidia.clear();
    h.platform = 'android';
    h.sfalma_set = false;
    h.sfalma_get = false;
    h.sfalma_remove = false;
  });

  it('κάνει round-trip μυστικού', async () => {
    const mystika = new CapacitorMystikaPyli();
    await mystika.vale('eclass_kodikos', 'kwdikos123');
    expect(await mystika.pare('eclass_kodikos')).toBe('kwdikos123');
  });

  it('απενεργοποιεί iCloud Keychain sync και μεταφέρει τα υπάρχοντα μυστικά σε ThisDeviceOnly', async () => {
    h.platform = 'ios';
    h.timi.set('eclass_kodikos', 'local-encrypted-secret');
    const mystika = new CapacitorMystikaPyli();

    expect(await mystika.pare('eclass_kodikos')).toBe('local-encrypted-secret');

    expect(SecureStorage.setSynchronize).toHaveBeenCalledWith(false);
    expect(SecureStorage.setDefaultKeychainAccess).toHaveBeenCalledWith(1);
    expect(SecureStorage.set).toHaveBeenCalledWith('eclass_kodikos', 'local-encrypted-secret', false, false, 1);
  });

  it('τηρεί το κοινό συμβόλαιο MystikaPyli σε iOS και Android', async () => {
    for (const platform of ['android', 'ios']) {
      h.timi.clear();
      h.platform = platform;
      await mystika_contract(new CapacitorMystikaPyli());
    }
  });

  it('μεταφέρει παλιά iCloud-synced μυστικά σε τοπικά, χωρίς να σβήσει τα synced των άλλων συσκευών', async () => {
    h.platform = 'ios';
    h.synced.set('eclass_kodikos', 'palio-synced');
    h.synced.set('llm_api_key', 'synced-key');
    h.timi.set('llm_api_key', 'topiko-key');
    const mystika = new CapacitorMystikaPyli();

    expect(await mystika.pare('eclass_kodikos')).toBe('palio-synced');
    // Η τοπική τιμή είναι νεότερη: δεν την πατάει η synced.
    expect(await mystika.pare('llm_api_key')).toBe('topiko-key');
    expect(h.timi.get('eclass_kodikos')).toBe('palio-synced');
    expect([...h.synced.entries()]).toEqual([
      ['eclass_kodikos', 'palio-synced'],
      ['llm_api_key', 'synced-key'],
    ]);
    expect(SecureStorage.remove).not.toHaveBeenCalled();
  });

  it('αποτυχημένο init (κλειδωμένη συσκευή) ξαναδοκιμάζεται στην επόμενη κλήση', async () => {
    h.platform = 'ios';
    h.synced.set('eclass_kodikos', 'palio-synced');
    vi.mocked(SecureStorage.setDefaultKeychainAccess).mockRejectedValueOnce(new Error('κλειδωμένη συσκευή'));
    const mystika = new CapacitorMystikaPyli();

    expect(await mystika.pare('eclass_kodikos')).toBeNull();
    expect(await mystika.pare('eclass_kodikos')).toBe('palio-synced');
    await expect(mystika.vale('llm_api_key', 'neo')).resolves.toBeUndefined();
    expect(h.timi.get('llm_api_key')).toBe('neo');
  });

  it('παροδική αποτυχία ανάγνωσης στη μεταφορά δεν τη χάνει: ολοκληρώνεται όταν ξεκλειδώσει', async () => {
    h.platform = 'ios';
    h.synced.set('eclass_kodikos', 'palio-synced');
    h.sfalma_get = true;
    const mystika = new CapacitorMystikaPyli();
    expect(await mystika.pare('eclass_kodikos')).toBeNull();

    h.sfalma_get = false;

    expect(await mystika.pare('eclass_kodikos')).toBe('palio-synced');
  });

  it('ένα μόνιμα μη αναγνώσιμο μυστικό δεν μπλοκάρει τα υπόλοιπα', async () => {
    h.platform = 'ios';
    h.synced.set('eclass_kodikos', 'palio-synced');
    h.sfalma_get_kleidia.add('llm_api_key');
    const mystika = new CapacitorMystikaPyli();

    expect(await mystika.pare('eclass_kodikos')).toBe('palio-synced');
    await expect(mystika.vale('eclass_onoma_xristi', 'xristis')).resolves.toBeUndefined();
    expect(await mystika.pare('eclass_onoma_xristi')).toBe('xristis');
  });

  it.each([
    ['πλήρη μεταφορά', false],
    ['μερική μεταφορά', true],
  ])('μυστικό που έσβησε ο χρήστης δεν ανασταίνεται από το iCloud μετά από επανεκκίνηση (%s)', async (_onoma, meriki) => {
    h.platform = 'ios';
    h.synced.set('eclass_kodikos', 'palio-synced');
    if (meriki) h.sfalma_get_kleidia.add('eclass_kodikos');
    const proti = new CapacitorMystikaPyli();
    await proti.pare('eclass_kodikos');
    h.sfalma_get_kleidia.clear();
    await proti.svise('eclass_kodikos');
    expect(await proti.pare('eclass_kodikos')).toBeNull();

    // Νέα εκκίνηση της εφαρμογής: νέο στιγμιότυπο, ίδιο Keychain.
    expect(await new CapacitorMystikaPyli().pare('eclass_kodikos')).toBeNull();
    expect(h.timi.has('eclass_kodikos')).toBe(false);
  });

  it('pare κρυφού κλειδιού επιστρέφει null', async () => {
    const mystika = new CapacitorMystikaPyli();
    expect(await mystika.pare('llm_api_key')).toBeNull();
  });

  it('pare με σφαλμαίνων storage επιστρέφει null, ποτέ throw', async () => {
    h.sfalma_get = true;
    const mystika = new CapacitorMystikaPyli();
    expect(await mystika.pare('llm_api_key')).toBeNull();
  });

  it('pare με μη-string τιμή επιστρέφει null', async () => {
    vi.mocked(SecureStorage.get).mockImplementationOnce(async () => 42 as unknown as string);
    const mystika = new CapacitorMystikaPyli();
    expect(await mystika.pare('llm_api_key')).toBeNull();
  });

  it('vale σε αποτυχία πετάει { sfalma: MI_YPOSTIRIZOMENO } χωρίς την τιμή', async () => {
    h.sfalma_set = true;
    const mystika = new CapacitorMystikaPyli();
    await expect(mystika.vale('llm_api_key', 'kwdikos')).rejects.toEqual({
      sfalma: {
        kodikos: 'MI_YPOSTIRIZOMENO',
        minima: expect.stringContaining('llm_api_key'),
      },
    });
  });

  it('το μήνυμα του vale ΔΕΝ περιέχει το μυστικό', async () => {
    h.sfalma_set = true;
    const mystika = new CapacitorMystikaPyli();
    try {
      await mystika.vale('llm_api_key', 'ΤΟΠΙΚΟΜΥΣΤΙΚΟ');
      throw new Error('αναμενόταν αποτυχία');
    } catch (sfalma) {
      const minima = (sfalma as { sfalma: { minima: string } }).sfalma.minima;
      expect(minima).not.toContain('ΤΟΠΙΚΟΜΥΣΤΙΚΟ');
    }
  });

  it('svise είναι no-op όταν το storage αποτύχει', async () => {
    h.sfalma_remove = true;
    const mystika = new CapacitorMystikaPyli();
    await expect(mystika.svise('eclass_kodikos')).resolves.toBeUndefined();
  });

  it('dimiourgise_mystika_pyli (L103)', () => {
    const mystika = dimiourgise_mystika_pyli();
    expect(mystika).toBeInstanceOf(CapacitorMystikaPyli);
  });

  it('svise αφαιρεί την αποθηκευμένη τιμή', async () => {
    const mystika = new CapacitorMystikaPyli();
    await mystika.vale('eclass_onoma_xristi', 'fwtakis');
    await mystika.svise('eclass_onoma_xristi');
    expect(await mystika.pare('eclass_onoma_xristi')).toBeNull();
  });
});
