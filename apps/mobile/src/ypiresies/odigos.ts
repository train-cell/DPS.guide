import type { ApothikiPyli } from '@dps/core';
import { adeio, etimo, sfalma, type Katastasi } from '../kathstasi/index.js';
import { diadromi_sto_profil } from './profil.js';

/** Οι επτά υποχρεωτικές ενότητες ενός οδηγού μελέτης, με τη σειρά του προϊόντος (§7.1 P3). */
export const LEKIKIA_TMIMATON = [
  'stoxoi',
  'eli5',
  'theoria',
  'paradeigma',
  'pagides',
  'syndeseis',
  'autoelegchos',
] as const;

/** Κωδικός μιας υποχρεωτικής ενότητας οδηγού. */
export type KleidiTmimatos = (typeof LEKIKIA_TMIMATON)[number];

/** Ιδιότητες μιας ενότητας οδηγού: παράγραφοι και παραπομπή στην πηγή. */
export interface TmimaOdigou {
  readonly keimena: readonly string[];
  readonly parapompi: string;
}

/** Ιδιότητες του οδηγού μιας ενότητας μελέτης. */
export interface OdigosEnotitas {
  readonly enotita_id: string;
  readonly titlos: string;
  readonly tmimata: Readonly<Record<KleidiTmimatos, TmimaOdigou>>;
}

/** Οι επικεφαλίδες των υποχρεωτικών ενοτήτων, όπως τις γράφει ο οδηγός στο Markdown. */
export const EPKEFALIDES_TMIMATON: Readonly<Record<KleidiTmimatos, string>> = {
  stoxoi: '🎯 Στόχοι',
  eli5: '👶 ELI5',
  theoria: '🔬 Θεωρία',
  paradeigma: '🧪 Λυμένο παράδειγμα',
  pagides: '⚠️ Παγίδες',
  syndeseis: '🔗 Συνδέσεις',
  autoelegchos: '✅ Αυτοέλεγχος',
};

/** Πρόθεμμα υποεπικεφαλίδας, της οποίας το περιεχόμενο είναι δευτερεύον και αγνοείται. */
const PROTHEMA_YPOKEFALIDAS = '###';

/** Αντίστροφος χάρτης: επικεφαλίδα Markdown → κωδικός τμήματος. */
const KLEIDIA_APO_EPKEFALIDA: Readonly<Record<string, KleidiTmimatos>> = Object.freeze(
  Object.fromEntries(
    LEKIKIA_TMIMATON.map((kleidi) => [EPKEFALIDES_TMIMATON[kleidi], kleidi] as const)
  ) as Record<string, KleidiTmimatos>
);

/** Μοτίβο παραπομπής μέσα σε γραμμή ή αυτόνομα (ενιαίο με prompt_odigou και epikyrose_odigo - D08). */
const MOTIVO_PARAPOMPIS_ODIGOU =
  /\[\[\s*[^:[\]]+?\s*:\s*(?:(?:σελ\.?|σ\.?)\s*)?\d+(?:\s*[\u2013\u2014-]\s*\d+)?\s*\]\]/;

const LEKSEIS_KLEIDIA_TMIMATON: readonly (readonly [KleidiTmimatos, string])[] = [
  ['stoxoi', 'Στόχοι'],
  ['eli5', 'ELI5'],
  ['theoria', 'Θεωρία'],
  ['paradeigma', 'Λυμένο παράδειγμα'],
  ['pagides', 'Παγίδες'],
  ['syndeseis', 'Συνδέσεις'],
  ['autoelegchos', 'Αυτοέλεγχος'],
];

function entopise_kleidi_epkefalidas(epkefalida: string): KleidiTmimatos | null {
  const kathari = epkefalida.trim();
  const akribes = KLEIDIA_APO_EPKEFALIDA[kathari];
  if (akribes !== undefined) return akribes;
  for (const [kleidi, lexi] of LEKSEIS_KLEIDIA_TMIMATON) {
    if (kathari.includes(lexi)) return kleidi;
  }
  return null;
}

/** Αναλύει το Markdown ενός οδηγού στα επτά υποχρεωμένα τμήματα· null αν δεν είναι πλήρης. */
export function analise_odigo_md(enotita_id: string, md: string): OdigosEnotitas | null {
  const grammes = md.split(/\r?\n/);
  const titlos = grammes.find((grammi) => grammi.startsWith('# '))?.slice(2).trim() ?? enotita_id;

  const tmimata: Partial<Record<KleidiTmimatos, TmimaOdigou>> = {};
  let trexon: KleidiTmimatos | null = null;
  const keimena: string[] = [];
  let parapompi: string | null = null;

  const kleise_trexon = (): void => {
    if (trexon === null || parapompi === null || keimena.length === 0) {
      return;
    }
    tmimata[trexon] = { keimena: [...keimena], parapompi };
  };

  for (const arxikiGrammi of grammes) {
    const grammi = arxikiGrammi.trim();
    if (grammi.length === 0) {
      continue;
    }
    if (grammi.startsWith(PROTHEMA_YPOKEFALIDAS)) {
      continue;
    }
    if (grammi.startsWith('## ')) {
      kleise_trexon();
      trexon = entopise_kleidi_epkefalidas(grammi.slice(3));
      keimena.length = 0;
      parapompi = null;
      continue;
    }
    if (trexon === null) {
      continue;
    }

    const tairiasmaParapompis = MOTIVO_PARAPOMPIS_ODIGOU.exec(grammi);
    if (tairiasmaParapompis !== null && parapompi === null) {
      parapompi = tairiasmaParapompis[0].trim();
    }

    // Αυτόνομη γραμμή παραπομπής (π.χ. "[[arx-1: σ. 3]]") — δεν προστίθεται ως παράγραφος κειμένου.
    const xorisParapompes = grammi
      .replace(new RegExp(MOTIVO_PARAPOMPIS_ODIGOU, 'g'), '')
      .replace(/^[-*•]\s+/, '')
      .replace(/^\d+[.)]\s+/, '')
      .trim();
    if (xorisParapompes.length === 0) {
      if (grammi.includes('[[') && parapompi === null) {
        parapompi = grammi;
      }
      continue;
    }

    // Αν η γραμμή είναι bullet (- / *), αριθμημένη λίστα (1. ) ή κανονική παράγραφος P3, κρατάμε το καθαρό περιεχόμενο.
    const katharoKeimeno = grammi
      .replace(/^[-*•]\s+/, '')
      .replace(/^\d+[.)]\s+/, '')
      .trim();
    if (katharoKeimeno.length > 0) {
      keimena.push(katharoKeimeno);
    }
  }
  kleise_trexon();

  if (!LEKIKIA_TMIMATON.every((kleidi) => tmimata[kleidi] !== undefined)) {
    return null;
  }
  return { enotita_id, titlos, tmimata: tmimata as Readonly<Record<KleidiTmimatos, TmimaOdigou>> };
}

/** Διαδρομή του οδηγού μιας ενότητας, απομονωμένη ανά προφίλ. */
export function diadromi_odigou(
  kodikos_mathimatos: string,
  enotita_id: string,
  profilId?: string,
): string {
  return diadromi_sto_profil(`${kodikos_mathimatos}/.spoudes/odigoi/${enotita_id}.md`, profilId);
}

/**
 * Φορτώνει τον οδηγό μιας ενότητας από τα αρχεία του §5.3. Οι οδηγοί παράγονται lazily,
 * άρα η απουσία αρχείου είναι κανονική κενή κατάσταση· μόνο το χαλασμένο αρχείο είναι σφάλμα.
 */
export async function fortose_odigo_apo_apothiki(
  apothiki: ApothikiPyli,
  kodikos_mathimatos: string,
  enotita_id: string,
  profilId?: string,
): Promise<Katastasi<OdigosEnotitas>> {
  const diavase = await apothiki.diavase_keimeno(diadromi_odigou(kodikos_mathimatos, enotita_id, profilId));
  if (!diavase.ok) {
    return adeio<OdigosEnotitas>();
  }
  const odigos = analise_odigo_md(enotita_id, diavase.timi);
  if (odigos === null) {
    return sfalma<OdigosEnotitas>({
      kodikos: 'MI_EGKYRO_SXIMA',
      minima: 'Ο οδηγός δεν έχει όλα τα επτά υποχρεωμένα τμήματα.',
    });
  }
  return etimo(odigos);
}
