import type { AntistoixisiThematos, ApothikiPyli, Apotelesma } from '@dps/core';
import { ok, ypologise_apodosi } from '@dps/core';
import { katagrapse_tilemetria, me_tilemetria } from '../tilemetria/tilemetria.js';
import { diadromi_sto_profil } from './profil.js';

/**
 * Διαδρομή φακέλου παλιών θεμάτων ενός μαθήματος στο vault.
 */
export function diadromi_thematon(kodikos: string, profilId?: string): string {
  return diadromi_sto_profil(`${kodikos}/themata`, profilId);
}

/**
 * Διαδρομή αρχείου απόδοσης ενοτήτων ενός μαθήματος στο vault (§5.3 `statheroi.ts` / D12).
 */
export function diadromi_apodosis(kodikos: string, profilId?: string): string {
  return diadromi_sto_profil(`${kodikos}/.spoudes/apodosi.json`, profilId);
}

/**
 * Βρίσκει τα διαθέσιμα αρχεία θεμάτων στο φάκελο `${kodikos}/themata`.
 */
export async function fortose_themata_arxeia(
  apothiki: ApothikiPyli,
  kodikos: string,
  profilId?: string,
): Promise<string[]> {
  const apotelesma = await apothiki.lista(diadromi_thematon(kodikos, profilId));
  if (!apotelesma.ok) {
    return [];
  }
  return apotelesma.timi;
}

/**
 * Διαβάζει το `${kodikos}/.spoudes/apodosi.json` (με fallback στο παλαιό `${kodikos}/apodosi.json`).
 * Αν το αρχείο λείπει ή δεν είναι έγκυρο JSON, επιστρέφει κενό αντικείμενο `{}`.
 */
export async function fortose_apodosi(
  apothiki: ApothikiPyli,
  kodikos: string,
  profilId?: string,
): Promise<Record<string, number>> {
  let apotelesma = await apothiki.diavase_keimeno(diadromi_apodosis(kodikos, profilId));
  if (!apotelesma.ok) {
    const legacyPath = diadromi_sto_profil(`${kodikos}/apodosi.json`, profilId);
    apotelesma = await apothiki.diavase_keimeno(legacyPath);
  }
  if (!apotelesma.ok) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(apotelesma.timi);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    const katharismeno: Record<string, number> = {};
    for (const [kleidi, timi] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof timi === 'number' && Number.isFinite(timi)) {
        katharismeno[kleidi] = timi;
      }
    }
    return katharismeno;
  } catch (sfalma) {
    katagrapse_tilemetria('warn', 'Apotyxia parsing arxeiou apodosis JSON', {
      kodikos,
      sfalma: sfalma instanceof Error ? sfalma.message : String(sfalma),
    });
    return {};
  }
}

/**
 * Αποθηκεύει την απόδοση στο vault (`${kodikos}/.spoudes/apodosi.json`).
 */
export async function apothikefse_apodosi(
  apothiki: ApothikiPyli,
  kodikos: string,
  apodosi: Record<string, number>,
  profilId?: string,
): Promise<Apotelesma<void>> {
  return apothiki.grapse_keimeno(
    diadromi_apodosis(kodikos, profilId),
    JSON.stringify(apodosi, null, 2)
  );
}

/**
 * Καλεί την καθαρή `ypologise_apodosi(antistoixiseis)` από το `@dps/core` (50/50 boundary)
 * και αποθηκεύει το αποτέλεσμα στο vault.
 */
export async function ypologise_kai_apothikefse_apodosi(
  apothiki: ApothikiPyli,
  kodikos: string,
  antistoixiseis: AntistoixisiThematos[],
  profilId?: string,
): Promise<Apotelesma<Record<string, number>>> {
  return me_tilemetria(
    'ypologise_kai_apothikefse_apodosi',
    async () => {
      const ypologismos = ypologise_apodosi(antistoixiseis);
      if (!ypologismos.ok) {
        return ypologismos;
      }
      const apothikefsi = await apothikefse_apodosi(apothiki, kodikos, ypologismos.timi, profilId);
      if (!apothikefsi.ok) {
        return apothikefsi;
      }
      return ok(ypologismos.timi);
    },
    { kodikos, arithmosThematon: antistoixiseis.length }
  );
}
