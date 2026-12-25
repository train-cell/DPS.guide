/** Αγνός βρόχος ανακατευθύνσεων: μηδενικό δίκτυο, μηδενικό I/O.
 *  Παίρνει μια «εκδότρια» αιτημάτων (function) και αναπαράγει χειροκίνητα τη ροή
 *  των 30x, ώστε να συλλέγονται τα `Set-Cookie` ΟΛΩΝ των ενδιάμεσων αποκρίσεων
 *  πριν από την επόμενη ανακατεύθυνση — απαραίτητο για τη ροή CAS.
 *  Το επόμενο αίτημα στέλνει τα cookies του jar για τον ίδιο (ή υπο-)domain.
 *  Δεν καταπίνει errors: κάθε αποτυχία επιστρέφει `apotyxia` με ανάλογο κωδικό. */

import type { Apotelesma, HttpApantisi } from '@dps/core';
import { ok, apotyxia } from '@dps/core';
import { CookieJar, parse_set_cookies } from './cookie-jar.js';

export const MEGISTES_ANAKATEUTHINSEIS = 10;

const KODIKI_301 = 301;
const KODIKI_302 = 302;
const KODIKI_303 = 303;
const KODIKI_307 = 307;
const KODIKI_308 = 308;

/** 301/302/303: με GET/HEAD διατηρείται η μέθοδο, με POST γίνεται GET και χάνεται το σώμα. */
const ANAKATEUTHINSEIS_ME_METHODO_GET: readonly number[] = [KODIKI_301, KODIKI_302, KODIKI_303];
/** 307/308: διατηρείται η μέθοδος ΚΑΙ το σώμα του αιτήματος. */
const ANAKATEUTHINSEIS_ME_MONIMO_METHODO: readonly number[] = [KODIKI_307, KODIKI_308];

/** Κεφαλίδες που εκθέτουν διαπιστευτήρια· ΔΕΝ διαβιβάζονται σε διαφορετικό
 *  origin, όπως ακριβώς κάνει και το native fetch στα cross-origin redirects. */
const KEFALIDES_EYAISTHITES_STIN_TAYTOTITA: readonly string[] = [
  'authorization',
  'proxy-authorization',
  'cookie',
  'x-goog-api-key',
];

/** Κατώφλι χρονικού ορίου σε ms. Τιμή `0` (ή μικρότερη) ΣΗΜΑΙΝΕΙ «χωρίς όριο»:
 *  το αίτημα περιμένει επ' αόριστον μέχρι να απαντήσει ο εκδότης ή να ακυρωθεί
 *  εξωτερικά. Οποιαδήποτε τιμή > 0 ενεργοποιεί όριο που τερματίζει το αίτημα. */
const TOULAXISTON_XRONOS_ORIOU_MS = 0;

export type MethodosAitimatos = 'GET' | 'POST' | 'HEAD';

export type TyposApantisisLoop = 'keimeno' | 'dyadiko';

export interface AitimaProsEkdoti {
  readonly methodos: MethodosAitimatos;
  readonly url: string;
  readonly kefalides: Record<string, string>;
  readonly soma: BodyInit | null;
}

export interface ApantisiEkdoti {
  readonly url: string;
  readonly katastasi: number;
  /** Κεφαλίδες ως multi-map· πολλαπλές τιμές (π.χ. Set-Cookie) διατηρούνται. */
  readonly kefalides: Record<string, readonly string[]>;
  keimeno(): Promise<string>;
  dyadiko(): Promise<Uint8Array>;
}

export type EkdotisAitimaton = (
  aitima: AitimaProsEkdoti,
  sima: AbortSignal
) => Promise<ApantisiEkdoti>;

export interface BasikaAnakateuthinsis {
  readonly methodos: MethodosAitimatos;
  readonly url: string;
  readonly kefalides: Record<string, string>;
  readonly soma: BodyInit | null;
  readonly akolouthise: boolean;
  readonly xronos_orio_ms: number;
  readonly typos: TyposApantisisLoop;
  readonly simatodotis: AbortSignal | undefined;
}

export type ApofasiAnakateuthinsis =
  | { readonly eidos: 'telos' }
  | {
      readonly eidos: 'senenxisi';
      readonly methodos: MethodosAitimatos;
      readonly url: string;
      readonly kratima_somatos: boolean;
    };

/** Πίνακας αποφάσεων ανακατεύθυνσης (καθαρή συνάρτηση, χωρίς δίκτυο). */
export function apofasi_anakateuthinsis(
  methodos: MethodosAitimatos,
  katastasi: number,
  thesi: string | null,
  vasi: string
): ApofasiAnakateuthinsis {
  if (thesi === null) {
    return { eidos: 'telos' };
  }
  let stoxos: URL;
  try {
    stoxos = new URL(thesi, vasi);
  } catch {
    return { eidos: 'telos' };
  }
  if (ANAKATEUTHINSEIS_ME_MONIMO_METHODO.includes(katastasi)) {
    return { eidos: 'senenxisi', methodos, url: stoxos.href, kratima_somatos: true };
  }
  if (ANAKATEUTHINSEIS_ME_METHODO_GET.includes(katastasi)) {
    const nea_methodos: MethodosAitimatos =
      methodos === 'GET' || methodos === 'HEAD' ? methodos : 'GET';
    return { eidos: 'senenxisi', methodos: nea_methodos, url: stoxos.href, kratima_somatos: false };
  }
  return { eidos: 'telos' };
}

interface SinedrioSimatos {
  readonly sima: AbortSignal;
  readonly exei_apotyxei_timeout: () => boolean;
  readonly exei_akyrothei: () => boolean;
  apodesmeusi(): void;
}

/** Συνδυάζει το εξωτερικό σήμα ακύρωσης με το εσωτερικό χρονικό όριο:
 *  οποιοδήποτε abort νωρίτερα τερματίζει το τρέχον αίτημα. */
function syndyasmos_simaton(
  exoteriko: AbortSignal | undefined,
  xronos_orio_ms: number
): SinedrioSimatos {
  const elegktis = new AbortController();
  let time_out = false;
  let akyrothike = false;
  const xronometris =
    xronos_orio_ms > TOULAXISTON_XRONOS_ORIOU_MS
      ? setTimeout(() => {
          time_out = true;
          elegktis.abort();
        }, xronos_orio_ms)
      : undefined;

  const se_akyrosi_exoterikou = (): void => {
    akyrothike = true;
    elegktis.abort();
  };

  if (exoteriko !== undefined) {
    exoteriko.addEventListener('abort', se_akyrosi_exoterikou, { once: true });
  }

  return {
    sima: elegktis.signal,
    exei_apotyxei_timeout: () => time_out,
    exei_akyrothei: () => akyrothike,
    apodesmeusi: () => {
      if (xronometris !== undefined) {
        clearTimeout(xronometris);
      }
      if (exoteriko !== undefined) {
        exoteriko.removeEventListener('abort', se_akyrosi_exoterikou);
      }
    },
  };
}

function pare_kefalida(kefalides: Record<string, string>, onoma: string): string | undefined {
  const stoxos = onoma.toLowerCase();
  for (const [kleidi, timi] of Object.entries(kefalides)) {
    if (kleidi.toLowerCase() === stoxos) {
      return timi;
    }
  }
  return undefined;
}

/** Ανάγνωση όλων των τιμών μιας multi-map κεφαλίδας με ανεξάρτητη κεφαλαία:
 *  τρίτοι `EkdotisAitimaton` μπορεί να επιστρέφουν `Set-Cookie`/`Location` με
 *  διαφορετικό casing από το αναμενόμενο πεζό. */
function pare_times_kefalidas(
  kefalides: Record<string, readonly string[]>,
  onoma: string
): readonly string[] {
  const stoxos = onoma.toLowerCase();
  for (const [kleidi, times] of Object.entries(kefalides)) {
    if (kleidi.toLowerCase() === stoxos) {
      return times;
    }
  }
  return [];
}

/** Διαγραφή κεφαλίδας με ανεξάρτητη κεφαλαία (σβήνει όλες τις παραλλαγές). */
function diagrapse_kefalida(kefalides: Record<string, string>, onoma: string): void {
  const stoxos = onoma.toLowerCase();
  for (const kleidi of Object.keys(kefalides)) {
    if (kleidi.toLowerCase() === stoxos) {
      delete kefalides[kleidi];
    }
  }
}

/** Θέση κεφαλίδας με ανεξάρτητη κεφαλαία: σβήνει τυχόν παραλλαγές πριν γράψει,
 *  ώστε να μην καταλήξουν ΔΥΟ κεφαλίδες Cookie (π.χ. `cookie` + `Cookie`). */
function thesei_kefalida(kefalides: Record<string, string>, onoma: string, timi: string): void {
  diagrapse_kefalida(kefalides, onoma);
  kefalides[onoma] = timi;
}

/** Συνθέτει τις κεφαλίδες του τρέχοντος hop: βασικές κεφαλίδες (ενδεχομένως με
 *  κομμένες τις auth-sensitive) + τα cookies του jar, σε ΕΝΑ `Cookie` χωρίς διπλότυπα. */
function dimiourgise_kefalides(
  kefalides_vasis: Record<string, string>,
  zakari: CookieJar,
  trexon: URL
): Record<string, string> {
  const kefalides: Record<string, string> = { ...kefalides_vasis };
  const zakari_cookies = zakari.kefalida_gia(trexon);
  if (zakari_cookies !== '') {
    const yparxon = pare_kefalida(kefalides, 'cookie');
    const enomena = new Map<string, string>();
    for (const part of `${yparxon ?? ''}; ${zakari_cookies}`.split(';')) {
      const trimmed = part.trim();
      const eq = trimmed.indexOf('=');
      if (eq > 0) {
        enomena.set(trimmed.slice(0, eq).trim(), trimmed.slice(eq + 1).trim());
      }
    }
    const teliko = [...enomena.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    thesei_kefalida(kefalides, 'Cookie', teliko);
  }
  return kefalides;
}

async function dimiourgise_teliki_apantisi(
  apantisi: ApantisiEkdoti,
  trexon: URL,
  kefalides: Record<string, string>,
  typos: TyposApantisisLoop
): Promise<Apotelesma<HttpApantisi>> {
  const teliko_url = apantisi.url === '' ? trexon.href : apantisi.url;
  try {
    if (typos === 'dyadiko') {
      return ok({
        katastasi: apantisi.katastasi,
        kefalides,
        teliko_url,
        dyadiko: await apantisi.dyadiko(),
      });
    }
    return ok({
      katastasi: apantisi.katastasi,
      kefalides,
      teliko_url,
      keimeno: await apantisi.keimeno(),
    });
  } catch (sfalma) {
    return apotyxia('DIKTYO', 'Αποτυχία ανάγνωσης του σώματος της απάντησης', sfalma);
  }
}

/** Αδειάζει (drain) το σώμα μιας απορριπτέας απάντησης — ενδιάμεσο 30x ή
 *  απάντηση μετά την υπέρβαση ορίου — πριν από το επόμενο hop, ώστε να μην
 *  παραμένουν ανοιχτά/αδιάβαστα sockets του transport. Τυχόν σφάλμα αγνοείται. */
async function adeiaze_soma(apantisi: ApantisiEkdoti): Promise<void> {
  try {
    await apantisi.keimeno();
  } catch {
    // Το σώμα είναι απορριπτέο· κανένα σφάλμα ανάγνωσης δεν έχει σημασία.
  }
}

export async function anakateuthinsi(
  basika: BasikaAnakateuthinsis,
  ekdotis: EkdotisAitimaton,
  zakari: CookieJar
): Promise<Apotelesma<HttpApantisi>> {
  if (basika.simatodotis?.aborted === true) {
    return apotyxia('AKYROTHIKE', 'Το αίτημα ακυρώθηκε πριν από την εκτέλεσή του');
  }

  let trexon: URL;
  try {
    trexon = new URL(basika.url);
  } catch {
    return apotyxia('MI_EGKYRO_SXIMA', 'Το URL του αιτήματος δεν είναι έγκυρο');
  }

  const arxiko_origin = trexon.origin;
  const syllegmena_set_cookies: string[] = [];
  let methodos = basika.methodos;
  let soma = basika.soma;
  // Οι κεφαλίδες που διαβιβάζονται σταδιακά· αρχικά του καλούντα, με τις
  // auth-sensitive να κόβονται μόλις η ανακατεύθυνση αλλάξει origin.
  const kefalides_trexouses: Record<string, string> = { ...basika.kefalides };

  for (let ana = 0; ; ana += 1) {
    const sinero = syndyasmos_simaton(basika.simatodotis, basika.xronos_orio_ms);
    try {
      const apantisi = await ekdotis(
        {
          methodos,
          url: trexon.href,
          kefalides: dimiourgise_kefalides(kefalides_trexouses, zakari, trexon),
          soma,
        },
        sinero.sima
      );

      // Τα ενδιάμεσα Set-Cookie συλλέγονται ΠΑΝΤΑ πριν την επόμενη ανακατεύθυνση
      // ως ΞΕΧΩΡΙΣΤΕΣ τιμές (χωρίς join) — αλλιώς κόμματα σε `Expires` τις χαλάνε.
      const hop_set_cookies = pare_times_kefalidas(apantisi.kefalides, 'set-cookie');
      zakari.val_se_ola(parse_set_cookies(hop_set_cookies, trexon));
      if (trexon.origin === arxiko_origin && hop_set_cookies.length > 0) {
        syllegmena_set_cookies.push(...hop_set_cookies);
      }

      const kefalides_sen_morphi_record: Record<string, string> = {};
      for (const [kleidi, times] of Object.entries(apantisi.kefalides)) {
        // Ο καλών δεν ξέρει από ποιο origin ήρθε κάθε cookie και τα στέλνει όλα στο
        // αρχικό· γι' αυτό επιστρέφονται ΜΟΝΟ όσα έθεσε το αρχικό origin.
        if (kleidi.toLowerCase() === 'set-cookie') continue;
        kefalides_sen_morphi_record[kleidi] = times.join(', ');
      }
      if (syllegmena_set_cookies.length > 0) {
        kefalides_sen_morphi_record['set-cookie'] = syllegmena_set_cookies.join(', ');
      }

      const apofasi = apofasi_anakateuthinsis(
        methodos,
        apantisi.katastasi,
        pare_times_kefalidas(apantisi.kefalides, 'location')[0] ?? null,
        trexon.href
      );

      if (!basika.akolouthise || apofasi.eidos === 'telos') {
        return await dimiourgise_teliki_apantisi(
          apantisi,
          trexon,
          kefalides_sen_morphi_record,
          basika.typos
        );
      }

      if (ana >= MEGISTES_ANAKATEUTHINSEIS) {
        await adeiaze_soma(apantisi);
        return apotyxia(
          'DIKTYO',
          `Υπέρβαση μέγιστου αριθμού ανακατευθύνσεων (${MEGISTES_ANAKATEUTHINSEIS})`
        );
      }

      const nea_trexousa = new URL(apofasi.url);
      if (nea_trexousa.origin !== trexon.origin) {
        for (const onoma of KEFALIDES_EYAISTHITES_STIN_TAYTOTITA) {
          diagrapse_kefalida(kefalides_trexouses, onoma);
        }
        if (apofasi.kratima_somatos && soma !== null) {
          await adeiaze_soma(apantisi);
          return apotyxia(
            'MI_YPOSTIRIZOMENO',
            'Αποκλείστηκε ανακατεύθυνση αιτήματος με δεδομένα (307/308) προς διαφορετικό origin.'
          );
        }
      }

      await adeiaze_soma(apantisi);

      methodos = apofasi.methodos;
      trexon = nea_trexousa;
      if (!apofasi.kratima_somatos) {
        soma = null;
      }
    } catch (sfalma) {
      if (sinero.exei_apotyxei_timeout()) {
        return apotyxia('TIMEOUT', 'Το αίτημα υπέρβαγε το επιτρεπτό χρονικό όριο');
      }
      if (sinero.exei_akyrothei()) {
        return apotyxia('AKYROTHIKE', 'Το αίτημα ακυρώθηκε από τον καλούντα');
      }
      return apotyxia('DIKTYO', 'Αποτυχία δικτύου κατά την εκτέλεση του αιτήματος', sfalma);
    } finally {
      sinero.apodesmeusi();
    }
  }
}
