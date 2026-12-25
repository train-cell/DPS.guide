import type { ApothikiPyli, Apotelesma, Arxeio, Selida } from '@dps/core';
import { apotyxia, ok } from '@dps/core';
import { arxeio_manifest_periexomenou } from '@dps/pipeline';
import { diadromi_sto_profil } from '../ypiresies/profil.js';
import { PROTI_SELIDA } from './parapompi.js';

/** Διαδρομή του ευρετηρίου αρχείων ενός μαθήματος, απομονωμένη ανά προφίλ. */
export function diadromi_eurethriou(kodikos_mathimatos: string, profilId?: string): string {
  return diadromi_sto_profil(`${kodikos_mathimatos}/.spoudes/eurethrio-arxeion.json`, profilId);
}

/** Διαβάζει το ευρετήριο αρχείων ενός μαθήματος· αν δεν υπάρχει, επιστρέφει κενή λίστα. */
export async function fortose_eurethrio(
  apothiki: ApothikiPyli,
  kodikos_mathimatos: string,
  profilId?: string,
): Promise<Apotelesma<readonly Arxeio[]>> {
  const diavase = await apothiki.diavase_keimeno(diadromi_eurethriou(kodikos_mathimatos, profilId));
  if (!diavase.ok) {
    return ok([]);
  }
  try {
    const anagnose: unknown = JSON.parse(diavase.timi);
    if (!Array.isArray(anagnose)) {
      return apotyxia('MI_EGKYRO_SXIMA', 'Το ευρετήριο αρχείων δεν είναι λίστα.');
    }
    return ok(anagnose as Arxeio[]);
  } catch {
    return apotyxia('MI_EGKYRO_SXIMA', 'Το ευρετήριο αρχείων δεν είναι έγκυρο JSON.');
  }
}

/** Γιατί ένα συγχρονισμένο αρχείο δεν μπήκε στην ανάλυση. */
export interface SimeiosiArxeiou {
  readonly katastasi: 'apotyxia' | 'paraleifthike';
  readonly aitia: string;
}

/**
 * Σημειώσεις ανά `arxeio_id` για όσα αρχεία δεν έδωσαν κείμενο, από το manifest της εξαγωγής.
 * Παλιά vaults χωρίς manifest (ή χαλασμένο manifest) δεν έχουν σημειώσεις· η λίστα αρχείων μένει ως έχει.
 */
export async function fortose_simeioseis_arxeion(
  apothiki: ApothikiPyli,
  kodikos_mathimatos: string,
  profilId?: string,
): Promise<ReadonlyMap<string, SimeiosiArxeiou>> {
  const simeioseis = new Map<string, SimeiosiArxeiou>();
  const diavase = await apothiki.diavase_keimeno(
    diadromi_sto_profil(arxeio_manifest_periexomenou(kodikos_mathimatos), profilId),
  );
  if (!diavase.ok) return simeioseis;
  try {
    const manifest = JSON.parse(diavase.timi) as { arxeia?: Record<string, Partial<SimeiosiArxeiou> | null> } | null;
    for (const [id, eggrafi] of Object.entries(manifest?.arxeia ?? {})) {
      if (eggrafi?.katastasi === 'apotyxia' || eggrafi?.katastasi === 'paraleifthike') {
        simeioseis.set(id, {
          katastasi: eggrafi.katastasi,
          aitia: typeof eggrafi.aitia === 'string' ? eggrafi.aitia : '',
        });
      }
    }
  } catch {
    return new Map();
  }
  return simeioseis;
}

/** Ψάχνει στο ευρετήριο τη διαδρομή ενός αρχείου· άγνωστο id δίνει DEN_VRETHIKE, όχι κενή οθόνη. */
export async function diadromi_arxeiou(
  apothiki: ApothikiPyli,
  kodikos_mathimatos: string,
  arxeio_id: string,
  profilId?: string,
): Promise<Apotelesma<string>> {
  const eurethrio = await fortose_eurethrio(apothiki, kodikos_mathimatos, profilId);
  if (!eurethrio.ok) {
    return eurethrio;
  }
  const arxeio = eurethrio.timi.find((k) => k.id === arxeio_id);
  if (arxeio === undefined || arxeio.diadromi.length === 0) {
    return apotyxia('DEN_VRETHIKE', `Δεν βρέθηκε το αρχείο ${arxeio_id} στο ευρετήριο του μαθήματος.`);
  }
  return ok(arxeio.diadromi);
}

/** Φορτώνει τα byteof ενός αρχείου του μαθήματος (PDF, Office ή TXT). */
export async function fortose_pdf(
  apothiki: ApothikiPyli,
  kodikos_mathimatos: string,
  arxeio_id: string,
  profilId?: string,
): Promise<Apotelesma<Uint8Array>> {
  const diadromi = await diadromi_arxeiou(apothiki, kodikos_mathimatos, arxeio_id, profilId);
  if (!diadromi.ok) {
    return diadromi;
  }
  const kathari = diadromi.timi.replace(/^\/+/, '');
  const prothema = `${kodikos_mathimatos}/arxeia/`;
  const sxetiki = kathari.startsWith(prothema)
    ? kathari
    : `${prothema}${kathari.startsWith('arxeia/') ? kathari.slice('arxeia/'.length) : kathari}`;
  const diadromi_apothikis = diadromi_sto_profil(sxetiki, profilId);
  let dyadiko = await apothiki.diavase_dyadiko(diadromi_apothikis);
  if (!dyadiko.ok) {
    const fallback = await apothiki.diavase_dyadiko(diadromi_sto_profil(diadromi.timi, profilId));
    if (fallback.ok) {
      dyadiko = fallback;
    }
  }
  if (!dyadiko.ok) {
    return apotyxia(
      dyadiko.sfalma.kodikos,
      `Το αρχείο ${arxeio_id} δεν ανοίγει: ${dyadiko.sfalma.minima}`
    );
  }
  return ok(dyadiko.timi);
}

/** Φορτώνει τις εξαγμένες σελίδες/διαφάνειες ενός αρχείου (`keimeno/<arxeio_id>.json`) για προβολή μη-PDF πηγών (D08). */
export async function fortose_exagmenes_selides(
  apothiki: ApothikiPyli,
  kodikos_mathimatos: string,
  arxeio_id: string,
  profilId?: string,
): Promise<Apotelesma<readonly Selida[]>> {
  const path = diadromi_sto_profil(`${kodikos_mathimatos}/.spoudes/keimeno/${arxeio_id}.json`, profilId);
  const raw = await apothiki.diavase_keimeno(path);
  if (!raw.ok) return raw;
  try {
    const parsed: unknown = JSON.parse(raw.timi);
    if (!Array.isArray(parsed)) {
      return apotyxia('MI_EGKYRO_SXIMA', 'Το εξαγμένο κείμενο του αρχείου δεν είναι έγκυρη λίστα σελίδων.');
    }
    const selides = parsed.filter(
      (item): item is Selida =>
        typeof item === 'object' &&
        item !== null &&
        'arithmos' in item &&
        'keimeno' in item &&
        typeof item.arithmos === 'number' &&
        typeof item.keimeno === 'string'
    );
    return ok(selides);
  } catch {
    return apotyxia('MI_EGKYRO_SXIMA', 'Το εξαγμένο κείμενο του αρχείου δεν είναι έγκυρο JSON.');
  }
}

/** Περιορίζει έναν αριθμό σελίδας στα όρια [1, synolo] του εγγράφου. */
export function kilise_selida(zitoumeni: number, synoloSelidon: number): number {
  if (!Number.isFinite(synoloSelidon) || synoloSelidon < PROTI_SELIDA) {
    return PROTI_SELIDA;
  }
  const akeraia = Math.trunc(zitoumeni);
  if (!Number.isFinite(akeraia) || akeraia < PROTI_SELIDA) {
    return PROTI_SELIDA;
  }
  return Math.min(akeraia, synoloSelidon);
}
