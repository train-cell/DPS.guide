/**
 * Βήμα 2 (§4): ανακάλυψη μαθημάτων → `mathimata.json`.
 *
 * Idempotent: η επιλογή του χρήστη (`epilegmeno`) διατηρείται ανάμεσα στους
 * γύρους — το eClass δεν γνωρίζει τι διάλεξε ο χρήστης στην εφαρμογή.
 */

import type { Apotelesma, Mathima } from '@dps/core';
import type { EisodosPipeline } from '../porte.js';
import { ARXEIO_MATHIMATON, me_riza } from '../statheroi.js';
import { grapse_json, parade_json } from '../grammata/apothiki-json.js';
import { apotyxia, ok } from '@dps/core';

/** Το υπάρχον αρχείο αυτούσιο ή `null` αν δεν υπάρχει· σφάλμα ανάγνωσης υπαρκτού αρχείου ΔΕΝ είναι «κενό». */
async function diavase_yparxon(p: EisodosPipeline, diadromi: string): Promise<Apotelesma<string | null>> {
  const gram = await p.apothiki.diavase_keimeno(diadromi);
  if (gram.ok) {
    return gram;
  }
  if (!(await p.apothiki.yparxei(diadromi))) {
    return ok(null);
  }
  p.katagrafi.sfalma('anakalypsi: δεν διαβάστηκε το υπάρχον mathimata.json');
  return gram;
}

/** Οι προηγούμενες επιλογές του χρήστη· η απουσία αρχείου είναι φυσιολογική κατάσταση. */
function proigoumenes_epiloges(palio: string | null): Apotelesma<Map<string, boolean>> {
  if (palio === null) {
    return ok(new Map<string, boolean>());
  }
  let anagnosmeno: unknown;
  try {
    anagnosmeno = JSON.parse(palio);
  } catch (aitia) {
    return apotyxia('MI_EGKYRO_SXIMA', 'Το mathimata.json δεν είναι έγκυρο JSON', aitia);
  }
  if (!Array.isArray(anagnosmeno)) {
    return apotyxia('MI_EGKYRO_SXIMA', 'Το mathimata.json δεν είναι λίστα μαθημάτων');
  }
  const epiloges = new Map<string, boolean>();
  for (const stoixeio of anagnosmeno) {
    if (
      typeof stoixeio === 'object' &&
      stoixeio !== null &&
      'kodikos' in stoixeio &&
      typeof stoixeio.kodikos === 'string' &&
      'epilegmeno' in stoixeio &&
      typeof stoixeio.epilegmeno === 'boolean'
    ) {
      epiloges.set(stoixeio.kodikos, stoixeio.epilegmeno);
    }
  }
  return ok(epiloges);
}

/** Βήμα 2: `fere_mathimata()` → `mathimata.json`. */
export async function anakalypsi(p: EisodosPipeline): Promise<Apotelesma<Mathima[]>> {
  const mathimata = await p.eclass.fere_mathimata();
  if (!mathimata.ok) {
    p.katagrafi.sfalma('anakalypsi: το eClass δεν επέστρεψε μαθήματα', {
      kodikos: mathimata.sfalma.kodikos,
    });
    return mathimata;
  }

  const diadromi = me_riza(p.riza, ARXEIO_MATHIMATON);
  const palio = await diavase_yparxon(p, diadromi);
  if (!palio.ok) {
    return palio;
  }
  const proigoumenes = proigoumenes_epiloges(palio.timi);
  if (!proigoumenes.ok) {
    return proigoumenes;
  }
  if (mathimata.timi.length === 0) {
    // Κενή απάντηση (π.χ. αλλαγή σελίδας, λήξη συνεδρίας) δεν σβήνει τη λίστα και τις επιλογές του χρήστη.
    p.katagrafi.sfalma('anakalypsi: κενή λίστα μαθημάτων, το mathimata.json δεν άλλαξε');
    return apotyxia('DEN_VRETHIKE', 'Δεν βρέθηκαν εγγεγραμμένα μαθήματα στο LMS.');
  }

  const apotelestes: Mathima[] = mathimata.timi.map((mathima) => ({
    ...mathima,
    epilegmeno: proigoumenes.timi.get(mathima.kodikos) ?? mathima.epilegmeno,
  }));

  if (palio.timi === parade_json(apotelestes)) {
    p.katagrafi.pliroforia('anakalypsi: το mathimata.json είναι ήδη ενημερωμένο');
    return ok(apotelestes);
  }

  const grapse = await grapse_json(p.apothiki, diadromi, apotelestes);
  if (!grapse.ok) {
    p.katagrafi.sfalma('anakalypsi: απέτυχε η εγγραφή του mathimata.json', {
      kodikos: grapse.sfalma.kodikos,
    });
    // Rollback: μια εγγραφή που διακόπηκε στη μέση δεν αφήνει κομμένη λίστα.
    const epanafora = palio.timi === null
      ? await p.apothiki.diagrafi(diadromi)
      : await p.apothiki.grapse_keimeno(diadromi, palio.timi);
    if (!epanafora.ok && palio.timi !== null) {
      p.katagrafi.sfalma('anakalypsi: απέτυχε και η επαναφορά του προηγούμενου mathimata.json');
    }
    return grapse;
  }

  p.katagrafi.pliroforia('anakalypsi: η λίστα μαθημάτων ενημερώθηκε', { plithos: apotelestes.length });
  return ok(apotelestes);
}