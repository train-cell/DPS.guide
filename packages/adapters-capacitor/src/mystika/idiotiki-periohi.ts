/** `MystikaPyli` πάνω σε `@aparajita/capacitor-secure-storage` (iOS Keychain /
 *  Android EncryptedSharedPreferences+Keystore).
 *
 *  MIRROR του `KeyringMystika`:
 *  - `pare`: keyring πρώτα· σε οποιαδήποτε αποτυχία επιστρέφει null (ΔΕΝ πετάει ποτέ).
 *  - `vale`: σε αποτυχία πετάει `{ sfalma }` με `MI_YPOSTIRIZOMENO`.
 *  - `svise`: απόν κλειδί = τεκμηριωμένο no-op.
 *
 *  VERIFIED API (`@aparajita/capacitor-secure-storage@8.0.1`):
 *  - named export `SecureStorage` (default proxy instance)
 *  - `get(key)` → `Promise<DataType | null>` (verified: null για απόν)
 *  - `set(key, data)` → `Promise<void>`
 *  - `remove(key)` → `Promise<boolean>` (true αν σβήστηκε)
 *  - `StorageError` extends Error — δεν διαρρέει ποτέ η τιμή.
 *
 *  Κανένα μυστικό δεν εμφανίζεται σε μηνύματα σφαλμάτων — μόνο το κλειδί. */

import { KeychainAccess, SecureStorage } from '@aparajita/capacitor-secure-storage';
import { Capacitor } from '@capacitor/core';
import type { KleidiMystikou, MystikaPyli, Sfalma } from '@dps/core';

const DEVICE_SECRET_KEYS: readonly KleidiMystikou[] = [
  'eclass_onoma_xristi',
  'eclass_kodikos',
  'eclass_panepistimio_id',
  'eclass_base_url',
  'moodle_webservice_token',
  'llm_api_key',
  'vault_biometric_unlock',
];

/**
 * Τοπική (ποτέ synced) εγγραφή με τα κλειδιά που έχουν ήδη μεταφερθεί από το iCloud.
 * Χωρίς αυτήν, ένα μυστικό που έσβησε ο χρήστης θα ξαναγύριζε σε κάθε εκκίνηση από την
 * παλιά synced εγγραφή. Η synced εγγραφή δεν σβήνεται, γιατί η διαγραφή της θα
 * μεταδιδόταν στις υπόλοιπες συσκευές του. Περιέχει μόνο ονόματα κλειδιών.
 */
const KLEIDI_METAFORAS = 'dps_keychain_metafora';

function sfalma_mi_diathesimo(k: KleidiMystikou, praksi: string): Sfalma {
  return {
    kodikos: 'MI_YPOSTIRIZOMENO',
    minima: `Η πράξη «${praksi}» δεν υποστηρίζεται για το μυστικό: ${k} (αποτυχία του secure storage της συσκευής)`,
  };
}

export class CapacitorMystikaPyli implements MystikaPyli {
  private initialization: Promise<void> | null = null;
  private readonly metafermena = new Set<string>();

  private ensureInitialized(): Promise<void> {
    if (this.initialization === null) {
      this.initialization = this.initializeDeviceOnlyKeychain().then(
        (oloklirothike) => {
          // Ό,τι δεν διαβάστηκε θα ξαναδοκιμαστεί στην επόμενη κλήση· τα υπόλοιπα μυστικά λειτουργούν.
          if (!oloklirothike) this.initialization = null;
        },
        (reason: unknown) => {
          // Μια παροδική αποτυχία (π.χ. κλειδωμένη συσκευή) δεν πρέπει να μπλοκάρει μόνιμα το Keychain.
          this.initialization = null;
          throw reason;
        }
      );
    }
    return this.initialization;
  }

  /** Επιστρέφει `false` όταν κάποιο κλειδί δεν μπόρεσε να διαβαστεί και η μεταφορά του εκκρεμεί. */
  private async initializeDeviceOnlyKeychain(): Promise<boolean> {
    if (Capacitor.getPlatform() !== 'ios') return true;
    await SecureStorage.setDefaultKeychainAccess(KeychainAccess.whenUnlockedThisDeviceOnly);
    await SecureStorage.setSynchronize(false);

    const kataxorimena = await SecureStorage.get(KLEIDI_METAFORAS, false, false).catch(() => null);
    if (typeof kataxorimena === 'string') {
      for (const kleidi of kataxorimena.split(',')) this.metafermena.add(kleidi);
    }

    let ekkremei = false;
    let allaxe = false;
    for (const key of DEVICE_SECRET_KEYS) {
      if (this.metafermena.has(key)) continue;
      try {
        // Η τοπική τιμή είναι νεότερη από τυχόν παλιά iCloud-synced (sync=true) εγγραφή.
        const timi =
          (await SecureStorage.get(key, false, false)) ?? (await SecureStorage.get(key, false, true));
        if (typeof timi === 'string') await this.grapse_topika(key, timi);
      } catch {
        ekkremei = true;
        continue;
      }
      this.metafermena.add(key);
      allaxe = true;
    }
    if (allaxe) await this.grapse_metafermena();
    return !ekkremei;
  }

  private async grapse_topika(kleidi: string, timi: string): Promise<void> {
    await SecureStorage.set(kleidi, timi, false, false, KeychainAccess.whenUnlockedThisDeviceOnly);
  }

  private async grapse_metafermena(): Promise<void> {
    await this.grapse_topika(KLEIDI_METAFORAS, [...this.metafermena].join(','));
  }

  async pare(k: KleidiMystikou): Promise<string | null> {
    try {
      await this.ensureInitialized();
      const timi = await SecureStorage.get(k, false, false);
      return typeof timi === 'string' ? timi : null;
    } catch {
      // λείπει/κλειδωμένο storage → null, ποτέ throw, ποτέ μυστικό στο σφάλμα
      return null;
    }
  }

  async vale(k: KleidiMystikou, timi: string): Promise<void> {
    try {
      await this.ensureInitialized();
      await this.grapse_topika(k, timi);
    } catch {
      throw { sfalma: sfalma_mi_diathesimo(k, 'αποθήκευση') };
    }
  }

  async svise(k: KleidiMystikou): Promise<void> {
    try {
      await this.ensureInitialized();
      await SecureStorage.remove(k, false);
      if (Capacitor.getPlatform() === 'ios' && !this.metafermena.has(k)) {
        // Εκκρεμούσε η μεταφορά του: ο χρήστης το έσβησε, άρα δεν πρέπει να μεταφερθεί ποτέ.
        this.metafermena.add(k);
        await this.grapse_metafermena();
      }
    } catch {
      // no-op: αν δεν είναι διαθέσιμο/απόν, δεν υπάρχει τι να σβηστεί
    }
  }
}

/** Συντομευτική δημιουργία για τα σημεία σύνδεσης. */
export function dimiourgise_mystika_pyli(): CapacitorMystikaPyli {
  return new CapacitorMystikaPyli();
}
