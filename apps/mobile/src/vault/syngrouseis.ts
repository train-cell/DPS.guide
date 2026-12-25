import type { ApothikiPyli, Apotelesma } from '@dps/core';
import { apotyxia, ok } from '@dps/core';
import { VaultError, unlockVault } from './vault.js';

/** Εκεί κρατά η μεταφορά iOS (Documents → Library) όσα παλιά αρχεία διέφεραν από τα τρέχοντα. */
export const FAKELOS_SYNGROUSEON = '.dps-migration-conflicts';

/** Μητρώα που είναι λίστες με κλειδί: ενώνονται, ώστε τα ανακτημένα μαθήματα να φαίνονται στην εφαρμογή. */
const MITROA: Readonly<Record<string, { readonly lista: string | null; readonly kleidi: string }>> = {
  'mathimata.json': { lista: null, kleidi: 'kodikos' },
  'profila.json': { lista: 'profila', kleidi: 'id' },
};

export interface ApotelesmaAnaktisis {
  readonly prostethikan: number;
  readonly idia: number;
  /** Υπάρχουν και στις δύο εκδόσεις με άλλο περιεχόμενο· κρατήθηκε η τρέχουσα. */
  readonly diaforetika: readonly string[];
  readonly mi_anagnosima: number;
}

export async function lista_syngrouseon(syskevi: ApothikiPyli): Promise<readonly string[]> {
  const lista = await syskevi.lista(FAKELOS_SYNGROUSEON);
  if (lista.ok) return lista.timi;
  if (lista.sfalma.kodikos === 'DEN_VRETHIKE') return [];
  throw new VaultError('Δεν ήταν δυνατός ο έλεγχος για αρχεία παλαιότερης εγκατάστασης.');
}

/** Το παλιό vault όπως ήταν: κάθε αρχείο από τις συγκρούσεις και, αν δεν συγκρούστηκε, από τον κοινό φάκελο. */
function palia_opsi(syskevi: ApothikiPyli): ApothikiPyli {
  const palia = (diadromi: string): string => `${FAKELOS_SYNGROUSEON}/${diadromi}`;
  const mono_anagnosi = async (): Promise<Apotelesma<never>> =>
    apotyxia('MI_YPOSTIRIZOMENO', 'Τα παλιά αρχεία ανοίγουν μόνο για ανάγνωση.');
  return {
    diavase_keimeno: async (d) => (await syskevi.yparxei(palia(d))) ? syskevi.diavase_keimeno(palia(d)) : syskevi.diavase_keimeno(d),
    diavase_dyadiko: async (d) => (await syskevi.yparxei(palia(d))) ? syskevi.diavase_dyadiko(palia(d)) : syskevi.diavase_dyadiko(d),
    yparxei: async (d) => (await syskevi.yparxei(palia(d))) || syskevi.yparxei(d),
    lista: (f) => syskevi.lista(f),
    grapse_keimeno: mono_anagnosi,
    grapse_dyadiko: mono_anagnosi,
    diagrafi: mono_anagnosi,
  };
}

function enose_mitroo(onoma: string, trexon: Uint8Array, palio: Uint8Array): string | null {
  const kanonas = MITROA[onoma];
  if (kanonas === undefined) return null;
  try {
    const [a, b] = [trexon, palio].map((x) => JSON.parse(new TextDecoder().decode(x)) as unknown);
    const pare = (x: unknown): unknown => (kanonas.lista === null ? x : (x as Record<string, unknown>)[kanonas.lista]);
    const [la, lb] = [pare(a), pare(b)];
    if (!Array.isArray(la) || !Array.isArray(lb)) return null;
    const kleidi = (x: unknown): unknown => (x as Record<string, unknown>)[kanonas.kleidi];
    const yparxonta = new Set(la.map(kleidi));
    const enosi: unknown[] = [...(la as unknown[]), ...(lb as unknown[]).filter((x) => !yparxonta.has(kleidi(x)))];
    return JSON.stringify(kanonas.lista === null ? enosi : { ...(a as object), [kanonas.lista]: enosi }, null, 2);
  } catch {
    return null;
  }
}

/**
 * Φέρνει στο τρέχον vault όσα υπάρχουν μόνο στο παλιό. Δεν αντικαθιστά τίποτα τρέχον και δεν διαγράφει
 * τα διασωμένα αρχεία: η ενέργεια επαναλαμβάνεται με ασφάλεια.
 */
export async function anaktise_syngrouseis(
  syskevi: ApothikiPyli,
  trexon: ApothikiPyli,
  palios_kodikos: string,
): Promise<ApotelesmaAnaktisis> {
  const palio = (await unlockVault(palia_opsi(syskevi), palios_kodikos)).storage;
  const lista = await palio.lista('.');
  if (!lista.ok) throw new VaultError(lista.sfalma.minima);

  let prostethikan = 0;
  let idia = 0;
  let mi_anagnosima = 0;
  const diaforetika: string[] = [];
  for (const diadromi of lista.timi) {
    const paliaBytes = await palio.diavase_dyadiko(diadromi);
    if (!paliaBytes.ok) {
      mi_anagnosima += 1;
      continue;
    }
    let grapse: Apotelesma<void> = ok(undefined);
    if (!(await trexon.yparxei(diadromi))) {
      grapse = await trexon.grapse_dyadiko(diadromi, paliaBytes.timi);
      prostethikan += 1;
    } else {
      const neaBytes = await trexon.diavase_dyadiko(diadromi);
      if (!neaBytes.ok) throw new VaultError(neaBytes.sfalma.minima);
      const isa = neaBytes.timi.byteLength === paliaBytes.timi.byteLength &&
        neaBytes.timi.every((b, i) => b === paliaBytes.timi[i]);
      const enosi = isa ? null : enose_mitroo(diadromi.split('/').at(-1) ?? '', neaBytes.timi, paliaBytes.timi);
      if (isa) idia += 1;
      else if (enosi === null) diaforetika.push(diadromi);
      else {
        grapse = await trexon.grapse_keimeno(diadromi, enosi);
        prostethikan += 1;
      }
    }
    if (!grapse.ok) throw new VaultError(`Η ανάκτηση σταμάτησε: ${grapse.sfalma.minima} Μπορείς να την επαναλάβεις.`);
  }
  return { prostethikan, idia, diaforetika, mi_anagnosima };
}
