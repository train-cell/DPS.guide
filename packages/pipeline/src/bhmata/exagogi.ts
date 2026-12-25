/**
 * Βήμα 4 (§4): εξαγωγή κειμένου ανά αρχείο → `keimeno/<arxeio_id>.json` (`Selida[]`).
 *
 * Η εξαγωγή είναι deterministic και περνά από το `@dps/extract` (L05/L06).
 * Παρακολουθεί `sha256` + `EKDOSI_EXTRACTOR` στο `manifest-periexomenou.json`:
 * - αν το περιεχόμενο δεν άλλαξε, παραλείπεται (idempotent),
 * - αν το `sha256` ή ο extractor άλλαξαν, επανεξάγεται και ακυρώνονται παρωχημένα περιγράμματα,
 * - σε ανάμεικτα αρχεία (D07), μη-εξαγώγιμα ή κατεστραμμένα αρχεία καταγράφονται με αιτία
 *   χωρίς να μπλοκάρουν τα υπόλοιπα έγκυρα αρχεία. Αν ΟΛΑ τα εξαγώγιμα αρχεία αποτύχουν,
 *   επιστρέφεται το πρώτο σφάλμα.
 */

import type { Apotelesma, Selida } from '@dps/core';
import { EXAGOGESIMES_EPEKTASEIS, ok } from '@dps/core';
import type { AnaforaArxeiouExagogis, EisodosPipeline, Metriti } from '../porte.js';
import {
  EKDOSI_EXTRACTOR,
  arxeio_keimenou,
  arxeio_manifest_periexomenou,
  arxeio_perigrammatos,
  diadromi_arxeiou,
  me_riza,
} from '../statheroi.js';
import { diavase_arxeia, grapse_json } from '../grammata/apothiki-json.js';
import { ektekseven_arxeio } from '../grammata/diadromes.js';

/** Επεκτάσεις με πραγματική εξαγωγή κειμένου από το `@dps/extract` (D07). */
const EXAGOGESIMES_EPITEKSEIS: ReadonlySet<string> = new Set(EXAGOGESIMES_EPEKTASEIS);

interface EggrafiManifest {
  readonly arxeio_id: string;
  readonly diadromi: string;
  readonly sha256: string | null;
  readonly ekdosi_extractor: string;
  readonly katastasi: 'epityxia' | 'paraleifthike' | 'apotyxia';
  readonly aitia?: string;
  readonly selides?: number;
}

interface ManifestPeriexomenou {
  readonly ekdosi: 1;
  readonly arxeia: Record<string, EggrafiManifest>;
}

async function diavase_manifest(
  p: EisodosPipeline,
  kodikos_mathimatos: string,
): Promise<ManifestPeriexomenou> {
  const path = me_riza(p.riza, arxeio_manifest_periexomenou(kodikos_mathimatos));
  const raw = await p.apothiki.diavase_keimeno(path);
  if (!raw.ok) return { ekdosi: 1, arxeia: {} };
  try {
    const parsed = JSON.parse(raw.timi) as Partial<ManifestPeriexomenou>;
    if (parsed && typeof parsed === 'object' && parsed.arxeia && typeof parsed.arxeia === 'object') {
      return { ekdosi: 1, arxeia: { ...parsed.arxeia } };
    }
  } catch {
    // Κατεστραμμένο manifest: ξαναχτίζεται με ασφάλεια.
  }
  return { ekdosi: 1, arxeia: {} };
}

/** Επιστρέφει τις σελίδες ενός αρχείου ή το σφάλμα του extract, ποτέ εξαίρεση. */
async function exagage_arxeio(
  dedomena: Uint8Array,
  arxeio_id: string,
  epiteksi: string,
): Promise<Apotelesma<Selida[]>> {
  const extract = await import('@dps/extract');
  switch (epiteksi) {
    case 'pdf':
      return extract.exagage_pdf(dedomena, arxeio_id);
    case 'pptx':
      return extract.exagage_pptx(dedomena, arxeio_id);
    case 'txt':
      return extract.exagage_txt(dedomena, arxeio_id);
    default:
      return extract.exagage_docx(dedomena, arxeio_id);
  }
}

/** Βήμα 4: εξαγωγή κειμένου για κάθε αρχείο ενός μαθήματος με έκδοση περιεχομένου (D06/D07). */
export async function exagogi(
  p: EisodosPipeline,
  kodikos_mathimatos: string
): Promise<Apotelesma<Metriti>> {
  const eurethrio = await diavase_arxeia(p.apothiki, p.riza, kodikos_mathimatos);
  if (!eurethrio.ok) {
    p.katagrafi.sfalma('exagogi: το ευρετήριο αρχείων δεν διαβάστηκε', {
      kodikos: eurethrio.sfalma.kodikos,
      kodikos_mathimatos,
    });
    return eurethrio;
  }

  const arxeia = eurethrio.timi;
  const palioManifest = await diavase_manifest(p, kodikos_mathimatos);
  const neoManifestArxeia: Record<string, EggrafiManifest> = {};
  const anafora: AnaforaArxeiouExagogis[] = [];

  let megaliteres = 0;
  let paraleifthikan = 0;
  let apotyxhmena = 0;
  let egkyraSynolo = 0;
  let prwtoSfalma: Apotelesma<Metriti> | null = null;

  for (const arxeio of arxeia) {
    const epiteksi = ektekseven_arxeio(arxeio.diadromi);
    if (!EXAGOGESIMES_EPITEKSEIS.has(epiteksi)) {
      const aitia = `Δεν υποστηρίζεται εξαγωγή κειμένου για αρχεία .${epiteksi || 'άγνωστο'}.`;
      p.katagrafi.proeidopoiisi(
        `exagogi: παραλείφθηκε το «${arxeio.diadromi}»· δεν υπάρχει εξαγωγή κειμένου για «${epiteksi}»`,
        { kodikos_mathimatos, arxeio_id: arxeio.id }
      );
      paraleifthikan += 1;
      const entry: EggrafiManifest = {
        arxeio_id: arxeio.id,
        diadromi: arxeio.diadromi,
        sha256: arxeio.sha256,
        ekdosi_extractor: EKDOSI_EXTRACTOR,
        katastasi: 'paraleifthike',
        aitia,
      };
      neoManifestArxeia[arxeio.id] = entry;
      anafora.push({
        arxeio_id: arxeio.id,
        diadromi: arxeio.diadromi,
        katastasi: 'paraleifthike',
        aitia,
      });
      continue;
    }

    const keimena = me_riza(p.riza, arxeio_keimenou(kodikos_mathimatos, arxeio.id));
    const yparxeiKeimeno = await p.apothiki.yparxei(keimena);
    const paliaEggrafi = palioManifest.arxeia[arxeio.id];
    const idioPeriexomeno =
      yparxeiKeimeno &&
      paliaEggrafi !== undefined &&
      paliaEggrafi.katastasi === 'epityxia' &&
      paliaEggrafi.sha256 === arxeio.sha256 &&
      paliaEggrafi.ekdosi_extractor === EKDOSI_EXTRACTOR;

    if (idioPeriexomeno) {
      egkyraSynolo += 1;
      neoManifestArxeia[arxeio.id] = {
        arxeio_id: arxeio.id,
        diadromi: arxeio.diadromi,
        sha256: arxeio.sha256,
        ekdosi_extractor: EKDOSI_EXTRACTOR,
        katastasi: 'epityxia',
        ...(paliaEggrafi?.selides !== undefined ? { selides: paliaEggrafi.selides } : {}),
      };
      anafora.push({
        arxeio_id: arxeio.id,
        diadromi: arxeio.diadromi,
        katastasi: 'epityxia',
        ...(paliaEggrafi?.selides !== undefined ? { selides: paliaEggrafi.selides } : {}),
      });
      continue;
    }

    const diadromi_arxeio = me_riza(
      p.riza,
      diadromi_arxeiou(kodikos_mathimatos, arxeio.diadromi)
    );
    const dedomena = await p.apothiki.diavase_dyadiko(diadromi_arxeio);
    if (!dedomena.ok) {
      p.katagrafi.sfalma('exagogi: το αρχείο δεν διαβάστηκε', {
        kodikos: dedomena.sfalma.kodikos,
        kodikos_mathimatos,
        arxeio_id: arxeio.id,
      });
      apotyxhmena += 1;
      prwtoSfalma ??= dedomena;
      neoManifestArxeia[arxeio.id] = {
        arxeio_id: arxeio.id,
        diadromi: arxeio.diadromi,
        sha256: arxeio.sha256,
        ekdosi_extractor: EKDOSI_EXTRACTOR,
        katastasi: 'apotyxia',
        aitia: dedomena.sfalma.minima,
      };
      anafora.push({
        arxeio_id: arxeio.id,
        diadromi: arxeio.diadromi,
        katastasi: 'apotyxia',
        aitia: dedomena.sfalma.minima,
      });
      continue;
    }

    const extraction = await exagage_arxeio(dedomena.timi, arxeio.id, epiteksi);
    if (!extraction.ok) {
      p.katagrafi.sfalma('exagogi: η εξαγωγή κειμένου απέτυχε', {
        kodikos: extraction.sfalma.kodikos,
        kodikos_mathimatos,
        arxeio_id: arxeio.id,
        minima: extraction.sfalma.minima,
      });
      apotyxhmena += 1;
      prwtoSfalma ??= extraction;
      // Μην αφήσεις παλιό/μισό keimeno αν το νέο αρχείο είναι κατεστραμμένο
      if (yparxeiKeimeno) await p.apothiki.diagrafi(keimena);
      neoManifestArxeia[arxeio.id] = {
        arxeio_id: arxeio.id,
        diadromi: arxeio.diadromi,
        sha256: arxeio.sha256,
        ekdosi_extractor: EKDOSI_EXTRACTOR,
        katastasi: 'apotyxia',
        aitia: extraction.sfalma.minima,
      };
      anafora.push({
        arxeio_id: arxeio.id,
        diadromi: arxeio.diadromi,
        katastasi: 'apotyxia',
        aitia: extraction.sfalma.minima,
      });
      continue;
    }

    let pages = extraction.timi;
    let ocrFailed: Apotelesma<Metriti> | null = null;
    if (epiteksi === 'pdf' && p.ocr !== undefined) {
      const recovered: Selida[] = [];
      for (const page of pages) {
        if (!page.xoris_keimeno) {
          recovered.push(page);
          continue;
        }
        const recognized = await p.ocr.anagnorise_pdf_selida(dedomena.timi, page.arithmos);
        if (!recognized.ok) {
          p.katagrafi.sfalma('exagogi: το τοπικό OCR απέτυχε', {
            kodikos: recognized.sfalma.kodikos,
            kodikos_mathimatos,
            arxeio_id: arxeio.id,
            selida: page.arithmos,
          });
          ocrFailed = recognized;
          break;
        }
        const text = recognized.timi.normalize('NFC').replace(/\s+/g, ' ').trim();
        const words = text.length === 0 ? 0 : text.split(' ').length;
        recovered.push({ ...page, keimeno: text, lekseis: words, xoris_keimeno: words < 2 });
      }
      pages = recovered;
    }

    if (ocrFailed !== null) {
      apotyxhmena += 1;
      prwtoSfalma ??= ocrFailed;
      const aitia = !ocrFailed.ok ? ocrFailed.sfalma.minima : 'Αποτυχία τοπικού OCR';
      neoManifestArxeia[arxeio.id] = {
        arxeio_id: arxeio.id,
        diadromi: arxeio.diadromi,
        sha256: arxeio.sha256,
        ekdosi_extractor: EKDOSI_EXTRACTOR,
        katastasi: 'apotyxia',
        aitia,
      };
      anafora.push({
        arxeio_id: arxeio.id,
        diadromi: arxeio.diadromi,
        katastasi: 'apotyxia',
        aitia,
      });
      continue;
    }

    const grapse = await grapse_json(p.apothiki, keimena, pages);
    if (!grapse.ok) {
      p.katagrafi.sfalma('exagogi: απέτυχε η εγγραφή του εξαγόμενου κειμένου', {
        kodikos: grapse.sfalma.kodikos,
        kodikos_mathimatos,
        arxeio_id: arxeio.id,
      });
      return grapse;
    }

    // Αν το αρχείο επανεξήχθη λόγω νέας έκδοσης, ακυρώνουμε παρωχημένο περίγραμμα (όχι proodhos.json)
    if (paliaEggrafi !== undefined && (paliaEggrafi.sha256 !== arxeio.sha256 || paliaEggrafi.ekdosi_extractor !== EKDOSI_EXTRACTOR)) {
      const staleOutline = me_riza(p.riza, arxeio_perigrammatos(kodikos_mathimatos, arxeio.id));
      if (await p.apothiki.yparxei(staleOutline)) await p.apothiki.diagrafi(staleOutline);
    }

    megaliteres += 1;
    egkyraSynolo += 1;
    neoManifestArxeia[arxeio.id] = {
      arxeio_id: arxeio.id,
      diadromi: arxeio.diadromi,
      sha256: arxeio.sha256,
      ekdosi_extractor: EKDOSI_EXTRACTOR,
      katastasi: 'epityxia',
      selides: pages.length,
    };
    anafora.push({
      arxeio_id: arxeio.id,
      diadromi: arxeio.diadromi,
      katastasi: 'epityxia',
      selides: pages.length,
    });
  }

  // Αποθήκευση ενημερωμένου manifest περιεχομένου (αποτυχημένη εγγραφή δεν κρύβεται αν δεν υπάρχει άλλο σφάλμα)
  const manifestPath = me_riza(p.riza, arxeio_manifest_periexomenou(kodikos_mathimatos));
  const savedManifest = await grapse_json(p.apothiki, manifestPath, {
    ekdosi: 1,
    arxeia: neoManifestArxeia,
  } satisfies ManifestPeriexomenou);
  if (!savedManifest.ok && prwtoSfalma === null) {
    return savedManifest;
  }

  // Αν ΚΑΝΕΝΑ εξαγώγιμο αρχείο δεν εξήχθη επιτυχώς και υπήρξαν σφάλματα, επιστρέφουμε το σφάλμα.
  if (egkyraSynolo === 0 && prwtoSfalma !== null) {
    return prwtoSfalma;
  }

  p.katagrafi.pliroforia('exagogi: ο εξαγόμενος κείμενος ενημερώθηκε', {
    kodikos_mathimatos,
    megaliteres,
    paraleifthikan,
    apotyxhmena,
    synolo: arxeia.length,
  });
  return ok({ megaliteres, paraleifthikan, apotyxhmena, anafora });
}
