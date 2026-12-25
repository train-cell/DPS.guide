import type { ApothikiPyli, RologiPyli } from '@dps/core';
import type { Rytheseis } from '../apothiki/apothiki-typoi.js';
import { draft_apo_rytheseis } from '../programma/programma.js';
import { fortose_dedomena_planou, ypologise_koino_programma } from '../programma/koino-programma.js';
import { pare_proedries } from './eidopoiiseis-ypiresies.js';
import type { AitimaEidopoiisisPlanou, EidopoiisiYpiresies } from './eidopoiiseis-typoi.js';
import { ftiaxe_aitimata_eidopoiseon_planou } from './rythisies-eidopoiseon.js';

/** Τι έκανε ένας γύρος αυτόματου επαναπρογραμματισμού. */
export type ApotelesmaEpanaprogrammatismou =
  | { readonly katastasi: 'choris_adeia' | 'amives' | 'akyrothikan' }
  | { readonly katastasi: 'programmatistikan'; readonly plithos: number }
  | { readonly katastasi: 'apotyxia'; readonly minima: string };

/** Κλειδί της χειροκίνητης δοκιμαστικής ειδοποίησης· δεν ανήκει στο πλάνο. */
const KLEIDI_DOKIMIS = 'dps-dokimi';

function ypografi(e: { kleidiEnotitas: string; titlos: string; soma: string; otan: Date | null }): string {
  return JSON.stringify([e.kleidiEnotitas, e.titlos, e.soma, e.otan?.getTime() ?? null]);
}

/**
 * Φέρνει τις υπενθυμίσεις της συσκευής στο ΤΡΕΧΟΝ πλάνο και τις ΤΡΕΧΟΥΣΕΣ ρυθμίσεις.
 * Δεν ζητά ποτέ άδεια μόνη της και δεν αγγίζει τίποτα όταν οι εκκρεμείς είναι ήδη σωστές.
 */
export async function epanaprogrammatise_ypenthymiseis(eisodos: {
  readonly ypiresies: EidopoiisiYpiresies;
  readonly apothiki: ApothikiPyli;
  readonly rologi: RologiPyli;
  readonly rytheseis: Rytheseis;
}): Promise<ApotelesmaEpanaprogrammatismou> {
  const { ypiresies, apothiki, rologi, rytheseis } = eisodos;
  const adia = await ypiresies.zitise_adia();
  if (!adia.ok) return { katastasi: 'apotyxia', minima: adia.sfalma.minima };
  if (adia.timi !== 'granted' || ypiresies.programmatise_planou === undefined) return { katastasi: 'choris_adeia' };

  let aitimata: readonly AitimaEidopoiisisPlanou[] = [];
  if (rytheseis.einaiEidopoieseis) {
    const dedomena = await fortose_dedomena_planou(apothiki, rytheseis);
    const plano = ypologise_koino_programma(dedomena, draft_apo_rytheseis(rytheseis), rologi);
    // Αποτυχία υπολογισμού ≠ άδειο πλάνο: οι υπάρχουσες υπενθυμίσεις μένουν.
    if (plano.sfalmaProgrammatos !== null) return { katastasi: 'apotyxia', minima: plano.sfalmaProgrammatos };
    aitimata = ftiaxe_aitimata_eidopoiseon_planou(
      plano.programma,
      pare_proedries(rytheseis.leptaEidopoiseon ?? Number.NaN),
      rytheseis.idiotikoiTitloiEidopoiseon === true,
      rologi.tora(),
    );
  }

  const lista = await ypiresies.lista();
  if (!lista.ok) return { katastasi: 'apotyxia', minima: lista.sfalma.minima };
  const ekkremeis = lista.timi.filter((e) => e.kleidiEnotitas !== KLEIDI_DOKIMIS).map(ypografi).sort();
  const epithymites = [...new Set(aitimata.map(ypografi))].sort();
  if (ekkremeis.length === epithymites.length && ekkremeis.every((e, i) => e === epithymites[i])) {
    return { katastasi: 'amives' };
  }

  const res = await ypiresies.programmatise_planou(aitimata);
  if (!res.ok) return { katastasi: 'apotyxia', minima: res.sfalma.minima };
  return aitimata.length === 0
    ? { katastasi: 'akyrothikan' }
    : { katastasi: 'programmatistikan', plithos: res.timi.length };
}
