import type {
  ApothikiPyli,
  Checkin,
  EisodosProgrammatos,
  Enotita,
  ErgasiaImaras,
  KatastasiMathisis,
  Mathima,
  MathimaProgrammatos,
  Programma,
  RologiPyli,
} from '@dps/core';
import { ftiaxe_programma, topiki_imerominia_iso } from '@dps/core';
import type { Rytheseis } from '../apothiki/apothiki-typoi.js';
import { fortose_proodho } from '../apothiki/apothiki-ypiresies.js';
import { fortose_mathimata_apo_apothiki } from '../ypiresies/mathimata.js';
import { fortose_xartis_apo_apothiki } from '../ypiresies/xartis.js';
import { fortose_apodosi } from '../ypiresies/themata.js';
import type { ExetasiP1, TemplateLepton } from './programma-typoi.js';
import { kilise_lepta, stilise_imerominia } from './programma-vohthia.js';

/** Ενιαία δεδομένα μαθήματος για τον κοινό planner (Σήμερα, Πρόγραμμα, ICS, Ειδοποιήσεις - D12). */
export interface DedomenaMathimatosPlanou {
  readonly kodikos: string;
  readonly titlos: string;
  readonly enotites: readonly Enotita[];
  readonly aristeiesEnotiton: readonly string[];
  readonly checkins: readonly Checkin[];
  readonly katastasiMathisis: readonly KatastasiMathisis[];
  readonly apodosi: Readonly<Record<string, number>>;
}

export interface EpilogesKoinouPlanou {
  readonly exetaseis: readonly ExetasiP1[];
  readonly arxiExetastikis: string;
  readonly templateLepton: TemplateLepton;
  readonly overrides: readonly { readonly imerominia: string; readonly lepta: string | number }[];
}

export interface ApotelesmaKoinouPlanou {
  readonly simeraImerominia: string;
  readonly programma: Programma | null;
  readonly sfalmaProgrammatos: string | null;
  readonly simerinesErgasies: readonly ErgasiaImaras[];
}

/** Επιστρέφει τα συγχρονισμένα/επιλεγμένα μαθήματα με το ίδιο φίλτρο σε όλες τις οθόνες (D12). */
export function filtrarisma_mathimaton_planou(
  mathimata: readonly Mathima[],
  rytheseis: Rytheseis,
): readonly Mathima[] {
  const sygxronismena = mathimata.filter(
    (m) =>
      rytheseis.mathimataSynch.includes(m.kodikos) ||
      m.katastasi_sygxronismou === 'Συγχρονισμένο' ||
      m.epilegmeno,
  );
  return sygxronismena.length > 0 ? sygxronismena : mathimata;
}

/** Φορτώνει όλα τα δεδομένα μαθημάτων για τον κοινό planner με profile scoping (D12). */
export async function fortose_dedomena_planou(
  apothiki: ApothikiPyli,
  rytheseis: Rytheseis,
): Promise<readonly DedomenaMathimatosPlanou[]> {
  const profilId = rytheseis.energoProfilId;
  const mathimataRes = await fortose_mathimata_apo_apothiki(apothiki, profilId);
  const lista = mathimataRes.katastasi === 'etimo' ? mathimataRes.dedomena : [];
  const epilegmena = filtrarisma_mathimaton_planou(lista, rytheseis);

  const dedomena: DedomenaMathimatosPlanou[] = [];
  for (const m of epilegmena) {
    const [xartisRes, proodhos, apodosiRecord] = await Promise.all([
      fortose_xartis_apo_apothiki(apothiki, m.kodikos, profilId),
      fortose_proodho(apothiki, m.kodikos, profilId),
      fortose_apodosi(apothiki, m.kodikos, profilId),
    ]);
    if (xartisRes.katastasi === 'etimo' && xartisRes.dedomena.enotites.length > 0) {
      const enotitesMeApodosi: Enotita[] = xartisRes.dedomena.enotites.map((en) => ({
        ...en,
        apodosi_exetasis: apodosiRecord[en.id] ?? en.apodosi_exetasis ?? null,
      }));
      dedomena.push({
        kodikos: m.kodikos,
        titlos: m.titlos,
        enotites: enotitesMeApodosi,
        aristeiesEnotiton: proodhos.aristeiesEnotiton ?? [],
        checkins: proodhos.checkins ?? [],
        katastasiMathisis: proodhos.katastasiMathisis ?? [],
        apodosi: apodosiRecord,
      });
    }
  }
  return dedomena;
}

/**
 * Υπολογίζει το κοινό πρόγραμμα (EDF + τοπολογική σειρά + σύνθετα IDs + Leitner + local calendar day)
 * ώστε «Σήμερα», «Πρόγραμμα», ICS και Ειδοποιήσεις να δίνουν το ίδιο ακριβώς πλάνο (D12).
 */
export function ypologise_koino_programma(
  mathimataMeletis: readonly DedomenaMathimatosPlanou[],
  epiloges: EpilogesKoinouPlanou,
  rologi?: RologiPyli,
): ApotelesmaKoinouPlanou {
  const simeraImerominia = topiki_imerominia_iso(rologi ? rologi.tora() : new Date());
  if (mathimataMeletis.length === 0) {
    return {
      simeraImerominia,
      programma: null,
      sfalmaProgrammatos: null,
      simerinesErgasies: [],
    };
  }

  const arxiKathari = epiloges.arxiExetastikis.trim();
  const arxiExetastikis =
    arxiKathari.length > 0 && stilise_imerominia(arxiKathari) !== null ? arxiKathari : null;

  const mathimataProgrammatos: MathimaProgrammatos[] = [];
  const checkins: Checkin[] = [];

  for (const m of mathimataMeletis) {
    const exetasi = epiloges.exetaseis.find((e) => e.kodikos === m.kodikos);
    const imerominiaExetasis =
      exetasi &&
      exetasi.imerominia.trim().length > 0 &&
      stilise_imerominia(exetasi.imerominia.trim()) !== null
        ? exetasi.imerominia.trim()
        : null;

    if (imerominiaExetasis === null && arxiExetastikis === null) {
      continue;
    }

    const enotites: Enotita[] = m.enotites.map((en) => ({
      ...en,
      apodosi_exetasis: m.apodosi?.[en.id] ?? en.apodosi_exetasis ?? null,
      lepta_ektimisi:
        en.lepta_ektimisi !== null && Number.isFinite(en.lepta_ektimisi) && en.lepta_ektimisi >= 0
          ? en.lepta_ektimisi
          : 30,
    }));

    const enotitaIds = new Set(enotites.map((e) => e.id));
    // Ενσωμάτωση check-ins με κωδικό μαθήματος + φιλτράρισμα για έγκυρα ids/ημερομηνίες <= σήμερα
    const completedViaCheckin = new Set<string>();
    for (const c of m.checkins) {
      if (!enotitaIds.has(c.enotita_id)) continue;
      if (!c.imerominia || c.imerominia > simeraImerominia) continue;
      if (c.oloklirothike) completedViaCheckin.add(c.enotita_id);
      checkins.push({
        ...c,
        kodikos_mathimatos: m.kodikos,
      });
    }
    // Ενότητες που σημειώθηκαν ολοκληρωμένες από το κουμπί «Ολοκληρώθηκε» χωρίς ρητό check-in
    for (const doneId of m.aristeiesEnotiton) {
      if (enotitaIds.has(doneId) && !completedViaCheckin.has(doneId)) {
        const en = enotites.find((e) => e.id === doneId);
        checkins.push({
          kodikos_mathimatos: m.kodikos,
          enotita_id: doneId,
          imerominia: simeraImerominia,
          pragmatika_lepta: en?.lepta_ektimisi ?? 30,
          oloklirothike: true,
        });
      }
    }

    mathimataProgrammatos.push({
      kodikos_mathimatos: m.kodikos,
      enotites,
      imerominia_exetasis: imerominiaExetasis,
      ...(m.katastasiMathisis.length > 0 ? { katastasi_mathisis: m.katastasiMathisis } : {}),
    });
  }

  if (mathimataProgrammatos.length === 0) {
    return {
      simeraImerominia,
      programma: null,
      sfalmaProgrammatos: null,
      simerinesErgasies: [],
    };
  }

  const ana_imera_evdomadas = [1, 2, 3, 4, 5, 6, 7].map((imeraNum) => {
    const grammi = epiloges.templateLepton.find((g) => g.imera === imeraNum);
    return grammi ? kilise_lepta(grammi.lepta) : 0;
  });

  const overrides: Record<string, number> = {};
  for (const o of epiloges.overrides) {
    const key = o.imerominia.trim();
    if (key.length > 0 && stilise_imerominia(key) !== null) {
      overrides[key] = kilise_lepta(Number(o.lepta));
    }
  }

  const eisodos: EisodosProgrammatos = {
    mathimata: mathimataProgrammatos,
    diathesimotita: { ana_imera_evdomadas, overrides },
    checkins,
    simera: simeraImerominia,
    arxi_exetastikis: arxiExetastikis,
  };

  const apotelesma = ftiaxe_programma(eisodos);
  if (!apotelesma.ok) {
    return {
      simeraImerominia,
      programma: null,
      sfalmaProgrammatos: apotelesma.sfalma.minima,
      simerinesErgasies: [],
    };
  }

  const simeriniMera = apotelesma.timi.meres.find((m) => m.imerominia === simeraImerominia);
  return {
    simeraImerominia,
    programma: apotelesma.timi,
    sfalmaProgrammatos: null,
    simerinesErgasies: simeriniMera?.ergasies ?? [],
  };
}
