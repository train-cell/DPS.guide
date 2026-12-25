import type { ApothikiPyli, Apotelesma, Checkin, KatastasiMathisis } from '@dps/core';
import { add_imeres, apotyxia, arxikopoiisi_mathisis, katagrafe_apotelesma, ok, parse_meri } from '@dps/core';
import type { Rytheseis, Proodhos, ProgrammaProfil } from './apothiki-typoi.js';
import { DIALOMI_RYTHMISEON, dialomos_proodhou } from './apothiki-typoi.js';
import { PROEDAFO_TEMPLATE } from '../programma/programma-vohthia.js';
import { migrateGeminiModel, PROEPILOGI_GEMINI_MONTELO } from '../ypiresies/ai-models.js';
import { entopise_paroxo_montelou } from '../ypiresies/ai-providers.js';
import { YFOS_EXIGISIS_PROEPILOGI } from '@dps/ai';

/** Προσωρινές προεπιλογές όσο δεν υπάρχει αποθηκευμένο αρχείο — τιμές παραδείγματος, όχι hardcoded μέσα στην οθόνη. */
export function proedapes_rytheseis(): Rytheseis {
  return {
    baseUrl: '',
    themaId: 'midnight',
    mathimataSynch: [],
    onomaMontelou: PROEPILOGI_GEMINI_MONTELO,
    paroxosLlm: 'gemini',
    urlOllama: 'http://localhost:11434',
    exeiKleidiLlm: false,
    einaiEidopoieseis: true,
    exetaseis: [],
    arxiExetastikis: null,
    templateLepton: PROEDAFO_TEMPLATE,
    overridesLepton: [],
    tropos: 'kleista_vivlia',
    yfos_exigisis: YFOS_EXIGISIS_PROEPILOGI,
  };
}

/** Προσωρινή πρόοδος (κενή) για μάθημα χωρίς αποθηκευμένο αρχείο. */
export function proedapes_proodhou(): Proodhos {
  return { aristeiesEnotiton: [] };
}

function anagnose_json<T>(keimeno: string): T | null {
  try {
    return JSON.parse(keimeno) as T;
  } catch {
    return null;
  }
}

function kanonikopoiise_rytheseis(anagnose: Partial<Rytheseis>): Rytheseis {
  const defaults = proedapes_rytheseis();
  const onomaMontelou =
    typeof anagnose.onomaMontelou === 'string' && anagnose.onomaMontelou.trim()
      ? migrateGeminiModel(anagnose.onomaMontelou.trim())
      : PROEPILOGI_GEMINI_MONTELO;
  return {
    ...defaults,
    ...anagnose,
    onomaMontelou,
    paroxosLlm:
      anagnose.paroxosLlm === 'gemini' || anagnose.paroxosLlm === 'ollama'
        ? anagnose.paroxosLlm
        : entopise_paroxo_montelou(onomaMontelou),
  };
}

/**
 * Διαβάζει τις ρυθμίσεις με ρητή διάκριση ανύπαρκτου αρχείου (πρώτη εκτέλεση → defaults)
 * από σφάλμα ανάγνωσης ή κατεστραμμένο JSON (MI_EGKYRO_SXIMA / I/O error - D11).
 */
export async function diavase_rytheseis_me_katastasi(
  apothiki: ApothikiPyli,
): Promise<Apotelesma<Rytheseis>> {
  const diavase = await apothiki.diavase_keimeno(DIALOMI_RYTHMISEON);
  if (!diavase.ok) {
    if (diavase.sfalma.kodikos === 'DEN_VRETHIKE') {
      return ok(proedapes_rytheseis());
    }
    return diavase;
  }
  const anagnose = anagnose_json<unknown>(diavase.timi);
  if (anagnose === null || typeof anagnose !== 'object' || Array.isArray(anagnose)) {
    return apotyxia('MI_EGKYRO_SXIMA', 'Το αρχείο ρυθμίσεων (rythmiseis.json) είναι κατεστραμμένο.');
  }
  return ok(kanonikopoiise_rytheseis(anagnose as Partial<Rytheseis>));
}

/** Διαβάζει τις ρυθμίσεις από τη θύρα αποθήκευσης· αν λείπουν ή είναι χαλασμένες, δίνει τις προεπιλογές. */
export async function fortose_rytheseis(apothiki: ApothikiPyli): Promise<Rytheseis> {
  const res = await diavase_rytheseis_me_katastasi(apothiki);
  return res.ok ? res.timi : proedapes_rytheseis();
}

/** Αποθηκεύει τις ρυθμίσεις στη θύρα αποθήκευσης. */
export async function grapse_rytheseis(apothiki: ApothikiPyli, rytheseis: Rytheseis): Promise<Apotelesma<void>> {
  return apothiki.grapse_keimeno(DIALOMI_RYTHMISEON, JSON.stringify(rytheseis, null, 2));
}

/**
 * Συγχωνεύει επιμέρους πεδία στις αποθηκευμένες ρυθμίσεις χωρίς να χάνει ανεξάρτητες αλλαγές
 * άλλων οθονών (D11). Αποτυγχάνει κλειστά αν το υπάρχον αρχείο είναι κατεστραμμένο.
 */
export function enimerose_rytheseis(
  apothiki: ApothikiPyli,
  patch: Partial<Rytheseis>,
): Promise<Apotelesma<Rytheseis>> {
  // Σειριακά ανά vault: δύο ταυτόχρονες αλλαγές (π.χ. θέμα + ειδοποιήσεις) δεν σβήνουν η μία την άλλη.
  const seira = (OURES_RYTHMISEON.get(apothiki) ?? Promise.resolve()).then(() => syghonefse_rytheseis(apothiki, patch));
  OURES_RYTHMISEON.set(apothiki, seira.catch(() => undefined));
  return seira;
}

const OURES_RYTHMISEON = new WeakMap<ApothikiPyli, Promise<unknown>>();

async function syghonefse_rytheseis(
  apothiki: ApothikiPyli,
  patch: Partial<Rytheseis>,
): Promise<Apotelesma<Rytheseis>> {
  const trexouses = await diavase_rytheseis_me_katastasi(apothiki);
  if (!trexouses.ok) {
    return trexouses;
  }
  const nees: Rytheseis = { ...trexouses.timi, ...patch };
  const saved = await grapse_rytheseis(apothiki, nees);
  if (!saved.ok) {
    return saved;
  }
  return ok(nees);
}

/**
 * Διαβάζει την πρόοδο μαθήματος με διάκριση ανύπαρκτου αρχείου (κενή πρόοδος)
 * από κατεστραμμένο JSON ή σφάλμα αποθήκευσης (D11).
 */
export async function diavase_proodho_me_katastasi(
  apothiki: ApothikiPyli,
  kodikos: string,
  profilId?: string,
): Promise<Apotelesma<Proodhos>> {
  if (!kodikos.trim()) {
    return ok(proedapes_proodhou());
  }
  const diadromi = dialomos_proodhou(kodikos, profilId);
  const diavase = await apothiki.diavase_keimeno(diadromi);
  if (!diavase.ok) {
    if (diavase.sfalma.kodikos === 'DEN_VRETHIKE') {
      return ok(proedapes_proodhou());
    }
    return diavase;
  }
  const anagnose = anagnose_json<unknown>(diavase.timi);
  if (anagnose === null || typeof anagnose !== 'object' || Array.isArray(anagnose)) {
    return apotyxia('MI_EGKYRO_SXIMA', `Το αρχείο προόδου (${diadromi}) είναι κατεστραμμένο.`);
  }
  const obj = anagnose as Partial<Proodhos>;
  return ok({
    ...obj,
    aristeiesEnotiton: Array.isArray(obj.aristeiesEnotiton) ? obj.aristeiesEnotiton : [],
  });
}

/** Διαβάζει την πρόοδο ενός μαθήματος· αν λείπει, δίνει κενή πρόοδο. */
export async function fortose_proodho(
  apothiki: ApothikiPyli,
  kodikos: string,
  profilId?: string,
): Promise<Proodhos> {
  const res = await diavase_proodho_me_katastasi(apothiki, kodikos, profilId);
  return res.ok ? res.timi : proedapes_proodhou();
}

/** Γράφει την πρόοδο ενός μαθήματος. */
export async function grapse_proodho(
  apothiki: ApothikiPyli,
  kodikos: string,
  proodhos: Proodhos,
  profilId?: string,
): Promise<Apotelesma<void>> {
  if (!kodikos.trim()) {
    return apotyxia('MI_EGKYRO_SXIMA', 'Απαιτείται έγκυρος κωδικός μαθήματος για αποθήκευση προόδου.');
  }
  return apothiki.grapse_keimeno(dialomos_proodhou(kodikos, profilId), JSON.stringify(proodhos, null, 2));
}

/**
 * Επιστρέφει τις εξετάσεις, την αρχή εξεταστικής και τις εξαιρέσεις λεπτών για το ενεργό προφίλ,
 * αποτρέποντας διαρροή ημερομηνιών εξέτασης μεταξύ ιδρυμάτων με ίδιο κωδικό μαθήματος (D03).
 */
export function pare_programma_profil(rytheseis: Rytheseis, profilId?: string): ProgrammaProfil {
  const id = (profilId ?? rytheseis.energoProfilId ?? '').trim();
  const map = rytheseis.programmaAnaProfil;
  if (id && map) {
    if (map[id]) {
      return {
        exetaseis: map[id].exetaseis ?? [],
        arxiExetastikis: map[id].arxiExetastikis ?? null,
        overridesLepton: map[id].overridesLepton ?? [],
      };
    }
    if (Object.keys(map).length > 0) {
      // Άλλο προφίλ έχει ήδη δικό του ημερολόγιο· δεν διαρρέουμε top-level εξετάσεις στο νέο προφίλ.
      return { exetaseis: [], arxiExetastikis: null, overridesLepton: [] };
    }
  }
  return {
    exetaseis: rytheseis.exetaseis ?? [],
    arxiExetastikis: rytheseis.arxiExetastikis ?? null,
    overridesLepton: rytheseis.overridesLepton ?? [],
  };
}

/** Επιστρέφει την ενημερωμένη πρόοδο αφού προστεθεί ή αφαιρεθεί μια ενότητα· αποτυγχάνει κλειστά σε σφάλμα ανάγνωσης/εγγραφής (D11). */
export async function allaxe_aristeia(
  apothiki: ApothikiPyli,
  kodikos: string,
  enotitaId: string,
  telia: boolean,
  profilId?: string,
): Promise<Proodhos> {
  const trexousaRes = await diavase_proodho_me_katastasi(apothiki, kodikos, profilId);
  if (!trexousaRes.ok) {
    throw new Error(trexousaRes.sfalma.minima);
  }
  const trexousa = trexousaRes.timi;
  const yparxei = trexousa.aristeiesEnotiton.includes(enotitaId);
  let nees: string[];
  if (telia && !yparxei) {
    nees = [...trexousa.aristeiesEnotiton, enotitaId];
  } else if (!telia && yparxei) {
    nees = trexousa.aristeiesEnotiton.filter((id) => id !== enotitaId);
  } else {
    nees = [...trexousa.aristeiesEnotiton];
  }
  const neosProodhos: Proodhos = { ...trexousa, aristeiesEnotiton: nees };
  const saved = await grapse_proodho(apothiki, kodikos, neosProodhos, profilId);
  if (!saved.ok) {
    throw new Error(saved.sfalma.minima);
  }
  return neosProodhos;
}

/** Καταγράφει ημερομηνία παγώματος streak (Streak Freeze Token) στο proodhos.json (D10). */
export async function katagrapse_pagoma_streak(
  apothiki: ApothikiPyli,
  kodikosMathimatos: string,
  imerominia: string,
  profilId?: string,
): Promise<Apotelesma<Proodhos>> {
  if (!kodikosMathimatos.trim() || parse_meri(imerominia) === null) {
    return apotyxia('MI_EGKYRO_SXIMA', 'Μη έγκυρο μάθημα ή ημερομηνία για πάγωμα σερί.');
  }
  const trexousa = await diavase_proodho_me_katastasi(apothiki, kodikosMathimatos, profilId);
  if (!trexousa.ok) return trexousa;
  const yparxouses = trexousa.timi.pagomenesImerominies ?? [];
  const nees = yparxouses.includes(imerominia) ? yparxouses : [...yparxouses, imerominia];
  const neaProodhos: Proodhos = { ...trexousa.timi, pagomenesImerominies: nees };
  const saved = await grapse_proodho(apothiki, kodikosMathimatos, neaProodhos, profilId);
  if (!saved.ok) return saved;
  return ok(neaProodhos);
}

/**
 * Καταγράφει απάντηση Leitner για μία έννοια μαθήματος και αποθηκεύει την πρόοδο στο proodhos.json.
 */
export async function katagrapse_leitner_apantisi(
  apothiki: ApothikiPyli,
  kodikosMathimatos: string,
  ennoia: string,
  sosto: boolean,
  simera: string,
  profilId?: string,
): Promise<Apotelesma<KatastasiMathisis[]>> {
  const trexousaRes = await diavase_proodho_me_katastasi(apothiki, kodikosMathimatos, profilId);
  if (!trexousaRes.ok) {
    return trexousaRes;
  }
  const trexousa = trexousaRes.timi;
  let katastaseis: KatastasiMathisis[] = trexousa.katastasiMathisis
    ? [...trexousa.katastasiMathisis]
    : [];

  if (!katastaseis.some((k) => k.ennoia === ennoia)) {
    const arxiko = arxikopoiisi_mathisis([ennoia], simera);
    if (!arxiko.ok) {
      return arxiko;
    }
    katastaseis = [...katastaseis, ...arxiko.timi];
  }

  const apotelesma = katagrafe_apotelesma(katastaseis, ennoia, sosto, simera);
  if (!apotelesma.ok) {
    return apotelesma;
  }

  const neaProodhos: Proodhos = {
    ...trexousa,
    katastasiMathisis: apotelesma.timi,
  };
  const grapse = await grapse_proodho(apothiki, kodikosMathimatos, neaProodhos, profilId);
  if (!grapse.ok) {
    return grapse;
  }

  return apotelesma;
}

/**
 * Καταγράφει ένα check-in μελέτης για μία ενότητα μαθήματος στο proodhos.json
 * και ενημερώνει τις αριστείες ενοτήτων αν η μελέτη ολοκληρώθηκε.
 */
export async function katagrapse_checkin(
  apothiki: ApothikiPyli,
  kodikosMathimatos: string,
  enotitaId: string,
  lepta: number,
  oloklirothike: boolean,
  imerominia: string,
  profilId?: string,
): Promise<Proodhos> {
  if (!enotitaId.trim()) {
    throw new Error('Απαιτείται έγκυρο αναγνωριστικό ενότητας για καταγραφή check-in.');
  }
  const trexousaRes = await diavase_proodho_me_katastasi(apothiki, kodikosMathimatos, profilId);
  if (!trexousaRes.ok) {
    throw new Error(trexousaRes.sfalma.minima);
  }
  const trexousa = trexousaRes.timi;
  const neoCheckin: Checkin = {
    enotita_id: enotitaId,
    imerominia,
    pragmatika_lepta: lepta,
    oloklirothike,
  };
  const checkins: Checkin[] = [...(trexousa.checkins ?? []), neoCheckin];

  let aristeiesEnotiton = [...trexousa.aristeiesEnotiton];
  if (oloklirothike && !aristeiesEnotiton.includes(enotitaId)) {
    aristeiesEnotiton = [...aristeiesEnotiton, enotitaId];
  }

  const neaProodhos: Proodhos = {
    ...trexousa,
    aristeiesEnotiton,
    checkins,
  };

  const saved = await grapse_proodho(apothiki, kodikosMathimatos, neaProodhos, profilId);
  if (!saved.ok) {
    throw new Error(saved.sfalma.minima);
  }
  return neaProodhos;
}

/**
 * Υπολογίζει το τρέχον συνεχόμενο σερί ημερών μελέτης (streak) βάσει των check-ins.
 * Καθαρή, ντετερμινιστική συνάρτηση (50/50 boundary).
 */
export function ypologismos_seri_meletis(
  checkins: readonly Checkin[],
  simera: string
): number {
  if (!checkins || checkins.length === 0) {
    return 0;
  }
  const meri = parse_meri(simera);
  if (meri === null) {
    return 0;
  }

  const imerominies = new Set<string>();
  for (const c of checkins) {
    if (c.imerominia) {
      imerominies.add(c.imerominia);
    }
  }

  let arxiOffset = 0;
  if (imerominies.has(simera)) {
    arxiOffset = 0;
  } else {
    const xthes = add_imeres(meri, -1);
    if (imerominies.has(xthes)) {
      arxiOffset = 1;
    } else {
      return 0;
    }
  }

  let seri = 0;
  let offset = arxiOffset;
  while (true) {
    const imera = add_imeres(meri, -offset);
    if (imerominies.has(imera)) {
      seri++;
      offset++;
    } else {
      break;
    }
  }

  return seri;
}
