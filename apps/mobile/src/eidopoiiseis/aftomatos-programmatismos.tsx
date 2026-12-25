import { useEffect, useMemo } from 'react';
import { xrisiApothekisis } from '../apothiki/index.js';
import { xrisiPeriballontos } from '../periballon/provolos.js';
import { katagrapse_tilemetria } from '../tilemetria/tilemetria.js';
import type { EidopoiisiYpiresies } from './eidopoiiseis-typoi.js';
import { dimiourgise_ypiresies_eidopoiseon } from './sindesi.js';

/** Συγχωνεύει διαδοχικές αλλαγές (π.χ. πολλά check-in) σε έναν γύρο. */
export const KATHYSTERISI_EPANAPROGRAMMATISMOU_MS = 400;

/** Ένας γύρος τη φορά: ακύρωση και προγραμματισμός δύο γύρων δεν μπλέκονται ποτέ. */
let oura: Promise<void> = Promise.resolve();

/**
 * Κρατά τις τοπικές υπενθυμίσεις σε συμφωνία με το πλάνο και τις ρυθμίσεις, από οποιαδήποτε οθόνη
 * κι αν άλλαξαν, χωρίς επίσκεψη στις «Ειδοποιήσεις». Δεν αποδίδει τίποτα και δεν ζητά ποτέ άδεια.
 */
export function AftomatosProgrammatismos({ ypiresies }: { readonly ypiresies?: EidopoiisiYpiresies }) {
  const periballon = xrisiPeriballontos();
  const { rytheseis, proodhos } = xrisiApothekisis();
  const pyli = useMemo(
    () => ypiresies ?? dimiourgise_ypiresies_eidopoiseon(undefined, periballon.rologi),
    [ypiresies, periballon.rologi],
  );

  useEffect(() => {
    let energo = true;
    const xronometro = setTimeout(() => {
      oura = oura.then(async () => {
        if (!energo) return;
        try {
          const { epanaprogrammatise_ypenthymiseis } = await import('./epanaprogrammatismos.js');
          const res = await epanaprogrammatise_ypenthymiseis({
            ypiresies: pyli,
            apothiki: periballon.apothiki,
            rologi: periballon.rologi,
            rytheseis,
          });
          if (res.katastasi === 'apotyxia') {
            katagrapse_tilemetria('warn', 'Οι υπενθυμίσεις δεν ενημερώθηκαν', { minima: res.minima });
          }
        } catch (aitia) {
          katagrapse_tilemetria('error', 'Οι υπενθυμίσεις δεν ενημερώθηκαν', {
            minima: aitia instanceof Error ? aitia.message : String(aitia),
          });
        }
      });
    }, KATHYSTERISI_EPANAPROGRAMMATISMOU_MS);
    return () => {
      energo = false;
      clearTimeout(xronometro);
    };
    // Το `proodhos` αλλάζει ταυτότητα σε κάθε check-in, ολοκλήρωση, sync ή νέο χάρτη (`ananeose`).
  }, [pyli, periballon.apothiki, periballon.rologi, rytheseis, proodhos]);

  return null;
}
