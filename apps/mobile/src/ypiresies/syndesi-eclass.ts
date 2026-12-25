import type {
  Apotelesma,
  HttpAitima,
  KatevasmaPyli,
  KodikosSfalmatos,
  Mathima,
} from '@dps/core';
import { MEGISTO_MEGETHOS_ARXEIOU_MB, apotyxia, ok } from '@dps/core';
import { DpsEclassPyli, MoodlePyli, TopikiSyndesi } from '@dps/eclass';
import { anakalypsi, exagogi, syndesi, sygxronismos } from '@dps/pipeline';
import { createLocalOcrPort } from './topiko-ocr.js';
import type { Periballon } from '../periballon/periballon.js';
import { fortose_rytheseis, grapse_rytheseis } from '../apothiki/apothiki-ypiresies.js';
import {
  enimerose_kai_energopoiise_profil,
  epalitheuse_desmeusi_lms,
  kanonikopoiisi_lms_stoxou,
  katharise_diapistevtiria_synedrias,
  logariasmos_apo_stoixeia,
  pare_diapistevtiria_synedrias,
  pare_energo_profil,
  profil_riza,
  tairiazei_origin_kai_basepath,
  thete_diapistevtiria_synedrias,
  ypologise_profil_id,
  type KanonikosStoxosLms,
  type ProfilLms,
} from './profil.js';

export interface ProodosSygxronismouEvent {
  readonly stadio: 1 | 2 | 3;
  readonly trexon: number;
  readonly synolo: number;
  readonly minima: string;
}

export interface ParametroiSyndesisEclass {
  readonly periballon: Periballon;
  readonly base_url: string;
  readonly onoma_xristi: string;
  readonly kodikos: string;
  readonly panepistimio_id: string;
  readonly lms?: 'auto' | 'open-eclass' | 'moodle' | 'unsupported';
  readonly webservice_token?: string;
  /** Ρητή επιλογή αποθήκευσης διαπιστευτηρίων στο vault· προεπιλογή false (μόνο για τη συνεδρία). */
  readonly apothikeusi_diapistevtirion?: boolean;
  /** Προαιρετικό ρητό ID προφίλ (π.χ. legacy-root κατά τον επανασυγχρονισμό). */
  readonly profil_id?: string;
  /** Προαιρετικό υποσύνολο κωδικών μαθημάτων για στοχευμένο sync / retry (D04). */
  readonly epilegmenoi_kodikoi?: readonly string[];
  /** Σήμα ακύρωσης της διαδικασίας συγχρονισμού (D04). */
  readonly simatodotis?: AbortSignal;
  /** Πραγματικά γεγονότα προόδου (όχι χρονοδιακόπτης) για το UI (D04). */
  readonly onProodos?: (proodos: ProodosSygxronismouEvent) => void;
}

const DOWNLOAD_TIMEOUT_MS = 60_000;
const MAX_DOWNLOAD_BYTES = MEGISTO_MEGETHOS_ARXEIOU_MB * 1024 * 1024;

function einai_selida_html(kefalides: Record<string, string>): boolean {
  return Object.entries(kefalides).some(
    ([kleidi, timi]) => kleidi.toLowerCase() === 'content-type' && /^\s*(?:text\/html|application\/xhtml\+xml)\b/i.test(timi),
  );
}

/** Κατεβάζει ένα αρχείο από το LMS, με αυστηρό έλεγχο origin/basePath και προαιρετικό σήμα ακύρωσης. */
export function ftiaxe_katevasma(
  input: ParametroiSyndesisEclass,
  normalizedBase: URL,
  connectorType: string,
): KatevasmaPyli {
  const stoxos: KanonikosStoxosLms = {
    origin: normalizedBase.origin.toLowerCase(),
    basePath: normalizedBase.pathname.replace(/\/+$/, ''),
    canonicalUrl: `${normalizedBase.origin.toLowerCase()}${normalizedBase.pathname.replace(/\/+$/, '')}`,
  };
  return {
    async katevase(url, destination, headers, signal) {
      let fileUrl: URL;
      try {
        fileUrl = new URL(url);
        if (!tairiazei_origin_kai_basepath(fileUrl, stoxos)) {
          return apotyxia('MI_YPOSTIRIZOMENO', 'Το LMS επέστρεψε αρχείο εκτός της ασφαλούς διεύθυνσής του.');
        }
      } catch {
        return apotyxia('MI_EGKYRO_SXIMA', 'Το LMS επέστρεψε μη έγκυρη διεύθυνση αρχείου.');
      }
      const downloadUrl = new URL(fileUrl.href);
      if (
        connectorType === 'moodle' && input.webservice_token?.trim() &&
        /(?:^|\/)webservice\/pluginfile\.php(?:\/|$)/i.test(downloadUrl.pathname)
      ) {
        // Moodle's dedicated file endpoint requires `token`; add it only to this
        // in-memory download URL, while the encrypted course index keeps the clean URL.
        downloadUrl.searchParams.set('token', input.webservice_token.trim());
      }
      const request: HttpAitima = {
        methodos: 'GET',
        url: downloadUrl.href,
        kefalides: headers,
        akolouthise_anakateuthinseis: true,
        xronos_orio_ms: DOWNLOAD_TIMEOUT_MS,
        typos_apantisis: 'dyadiko',
        ...(signal ? { simatodotis: signal } : {}),
      };
      const response = await input.periballon.http.aitima(request);
      if (!response.ok) return response;
      const bytes = response.timi.dyadiko;
      if (response.timi.katastasi < 200 || response.timi.katastasi >= 300 || bytes === undefined) {
        return apotyxia('DIKTYO', 'Το LMS δεν επέστρεψε το αρχείο.');
      }
      if (einai_selida_html(response.timi.kefalides) && !/\.html?$/i.test(destination)) {
        // Λήξη συνεδρίας: το LMS δίνει 200 με τη σελίδα login. Αν γραφόταν, θα έσβηνε το καλό τοπικό αρχείο.
        return apotyxia(
          'AUTH_APOTYXIA',
          'Το LMS επέστρεψε σελίδα HTML (πιθανή λήξη συνεδρίας) αντί για το ζητούμενο αρχείο.',
        );
      }
      if (bytes.byteLength > MAX_DOWNLOAD_BYTES) {
        return apotyxia('MI_EGKYRO_SXIMA', 'Το ληφθέν αρχείο ξεπερνά το όριο των 100 MB.');
      }
      const saved = await input.periballon.apothiki.grapse_dyadiko(destination, bytes);
      return saved.ok ? ok({ megethos: bytes.byteLength }) : saved;
    },
  };
}

function parseUrlOrNull(rawUrl: string): URL | null {
  try {
    return new URL(rawUrl);
  } catch {
    return null;
  }
}

/** Signs in, discovers real courses, downloads supported files and indexes them via @dps/pipeline. */
export async function syndesi_kai_anaktisi_mathimaton(
  input: ParametroiSyndesisEclass,
): Promise<Apotelesma<readonly Mathima[]>> {
  const username = input.onoma_xristi.trim();
  const password = input.kodikos;
  const webserviceToken = input.webservice_token?.trim() ?? '';
  const stoxos = kanonikopoiisi_lms_stoxou(input.base_url);
  if (stoxos === null) {
    return apotyxia('MI_EGKYRO_SXIMA', 'Το LMS πρέπει να έχει έγκυρη διεύθυνση HTTPS.');
  }
  const baseUrl = stoxos.canonicalUrl;
  const normalizedBase = new URL(baseUrl);

  if (!username && !password && !webserviceToken) {
    return apotyxia('AUTH_APOTYXIA', 'Συμπλήρωσε διαπιστευτήρια LMS ή ένα Moodle Web Services token.');
  }

  // Καθαρισμός προηγούμενων cookies συνεδρίας πριν από κάθε σύνδεση (αποτροπή διαρροής σε άλλο ίδρυμα/λογαριασμό).
  input.periballon.http.katharise_cookies?.();

  let connectorType = input.lms ?? 'auto';
  if (connectorType === 'auto') {
    const openEclass = await input.periballon.http.aitima({
      methodos: 'GET', url: `${baseUrl}/main/login_form.php`, akolouthise_anakateuthinseis: true,
      xronos_orio_ms: 15_000, typos_apantisis: 'keimeno',
    });
    const eclassFinalUrl = openEclass.ok ? parseUrlOrNull(openEclass.timi.teliko_url) : null;
    if (openEclass.ok && openEclass.timi.katastasi >= 200 && openEclass.timi.katastasi < 400 &&
        openEclass.timi.keimeno?.length && /(?:login_form\.php|name\s*=\s*["'](?:uname|username)["'])/i.test(openEclass.timi.keimeno) &&
        eclassFinalUrl !== null && tairiazei_origin_kai_basepath(eclassFinalUrl, stoxos)) {
      connectorType = 'open-eclass';
    } else {
      const moodle = await input.periballon.http.aitima({
        methodos: 'GET', url: `${baseUrl}/login/index.php`, akolouthise_anakateuthinseis: true,
        xronos_orio_ms: 15_000, typos_apantisis: 'keimeno',
      });
      const moodleFinalUrl = moodle.ok ? parseUrlOrNull(moodle.timi.teliko_url) : null;
      if (moodle.ok && moodle.timi.katastasi >= 200 && moodle.timi.katastasi < 400 &&
          moodle.timi.keimeno?.length && /(?:logintoken|page-login-index|moodle|name\s*=\s*["']username["'])/i.test(moodle.timi.keimeno) &&
          moodleFinalUrl !== null && tairiazei_origin_kai_basepath(moodleFinalUrl, stoxos)) {
        connectorType = 'moodle';
      } else {
        return apotyxia('MI_YPOSTIRIZOMENO', 'Δεν αναγνωρίστηκε Open eClass ή Moodle standard login. Το SSO και τα custom portals δεν υποστηρίζονται.');
      }
    }
  }
  if (connectorType === 'unsupported') {
    return apotyxia('MI_YPOSTIRIZOMENO', 'Αυτό το portal δεν έχει υποστηριζόμενο Moodle ή Open eClass connector.');
  }
  if (connectorType !== 'moodle' && (!username || !password.trim())) {
    return apotyxia('AUTH_APOTYXIA', 'Συμπλήρωσε όνομα χρήστη και κωδικό πρόσβασης.');
  }
  if (connectorType === 'moodle' && !webserviceToken && (!username || !password.trim())) {
    return apotyxia('AUTH_APOTYXIA', 'Συμπλήρωσε Moodle username/password ή ένα προαιρετικό Web Services token.');
  }

  const troposAuth = connectorType === 'moodle' && webserviceToken ? 'moodle_token' : 'password';
  const logariasmosId = logariasmos_apo_stoixeia(troposAuth, username, webserviceToken);
  const profilId = input.profil_id ?? ypologise_profil_id({
    connector: connectorType,
    origin: stoxos.origin,
    basePath: stoxos.basePath,
    panepistimioId: input.panepistimio_id,
    logariasmosId,
  });
  const riza = profil_riza(profilId);

  let paraleifthentesFakeloiTrexontos = 0;
  const rawEclass = connectorType === 'moodle'
    ? new MoodlePyli({
      http: input.periballon.http,
      base_url: baseUrl,
      username,
      password,
      ...(webserviceToken ? { webservice_token: webserviceToken } : {}),
    })
    : new DpsEclassPyli({
      http: input.periballon.http,
      stratigiki: new TopikiSyndesi({ onoma_xristi: username, kodikos: password, base_url: baseUrl }),
      base_url: baseUrl,
      ...(input.simatodotis ? { simatodotis: input.simatodotis } : {}),
      onParaleipsiFakelou: () => {
        paraleifthentesFakeloiTrexontos += 1;
      },
    });
  const katevasma = ftiaxe_katevasma(input, normalizedBase, connectorType);
  const pipeline = {
    eclass: rawEclass,
    apothiki: input.periballon.apothiki,
    katevasma,
    ocr: createLocalOcrPort(),
    llm: input.periballon.llm,
    mystika: input.periballon.mystika,
    rologi: input.periballon.rologi,
    katagrafi: input.periballon.katagrafi,
    riza,
  };

  input.onProodos?.({
    stadio: 1,
    trexon: 0,
    synolo: 1,
    minima: 'Σύνδεση στο LMS & ανάκτηση λίστας μαθημάτων...',
  });

  // Ανάγνωση προηγούμενων μαθημάτων/καταστάσεων πριν το anakalypsi για διατήρηση σε μερικό sync/retry ή rollback (D04)
  const diadromiMathimaton = riza ? `${riza}/mathimata.json` : 'mathimata.json';
  const proigoumenaMathimata = new Map<string, Mathima>();
  const rawPrevCourses = await input.periballon.apothiki.diavase_keimeno(diadromiMathimaton);
  const hadPrevCourses = rawPrevCourses.ok;
  const prevCoursesSnapshot = rawPrevCourses.ok ? rawPrevCourses.timi : null;
  if (rawPrevCourses.ok) {
    try {
      const parsed: unknown = JSON.parse(rawPrevCourses.timi);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item === 'object' && 'kodikos' in item && typeof item.kodikos === 'string') {
            proigoumenaMathimata.set(item.kodikos, item as Mathima);
          }
        }
      }
    } catch {
      // Κατεστραμμένο παλιό mathimata.json δεν εμποδίζει νέο discovery
    }
  }

  const epanafereMathimataSeApotyxia = async (): Promise<void> => {
    if (hadPrevCourses && prevCoursesSnapshot !== null) {
      await input.periballon.apothiki.grapse_keimeno(diadromiMathimaton, prevCoursesSnapshot);
    } else {
      await input.periballon.apothiki.diagrafi(diadromiMathimaton);
    }
  };

  const auth = await syndesi(pipeline);
  if (!auth.ok) return auth;
  const discovery = await anakalypsi(pipeline);
  if (!discovery.ok) return discovery;

  const targetFilter =
    input.epilegmenoi_kodikoi && input.epilegmenoi_kodikoi.length > 0
      ? new Set(input.epilegmenoi_kodikoi)
      : null;
  const targetCourses = targetFilter
    ? discovery.timi.filter((course) => targetFilter.has(course.kodikos))
    : discovery.timi;

  if (targetCourses.length === 0) {
    await epanafereMathimataSeApotyxia();
    return apotyxia('DEN_VRETHIKE', 'Κανένα από τα επιλεγμένα μαθήματα δεν βρέθηκε στο LMS.');
  }

  const epityxies: string[] = [];
  const apotyxies = new Map<string, { readonly kodikos: KodikosSfalmatos; readonly minima: string }>();
  const merika = new Map<string, string>();
  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  if (input.simatodotis) {
    if (input.simatodotis.aborted) {
      controller.abort();
    } else {
      input.simatodotis.addEventListener('abort', forwardAbort, { once: true });
    }
  }

  try {
    for (let i = 0; i < targetCourses.length; i += 1) {
      const course = targetCourses[i]!;
      if (controller.signal.aborted) {
        apotyxies.set(course.kodikos, { kodikos: 'AKYROTHIKE', minima: 'Ακυρώθηκε από τον χρήστη.' });
        continue;
      }
      input.onProodos?.({
        stadio: 2,
        trexon: i + 1,
        synolo: targetCourses.length,
        minima: `Συγχρονισμός ${course.kodikos} (${i + 1} από ${targetCourses.length})...`,
      });
      paraleifthentesFakeloiTrexontos = 0;
      const result = await sygxronismos(pipeline, course.kodikos, controller.signal);
      if (!result.ok) {
        apotyxies.set(course.kodikos, {
          kodikos: result.sfalma.kodikos,
          minima: result.sfalma.minima,
        });
        continue;
      }
      const extracted = await exagogi(pipeline, course.kodikos);
      if (!extracted.ok) {
        apotyxies.set(course.kodikos, {
          kodikos: extracted.sfalma.kodikos,
          minima: `Τα αρχεία αποθηκεύτηκαν, αλλά η εξαγωγή κειμένου απέτυχε: ${extracted.sfalma.minima}`,
        });
        continue;
      }
      epityxies.push(course.kodikos);
      const partialParts: string[] = [];
      if (paraleifthentesFakeloiTrexontos > 0) {
        partialParts.push(`${paraleifthentesFakeloiTrexontos} φάκελοι παραλείφθηκαν`);
      }
      const adiavasta = extracted.timi.apotyxhmena ?? 0;
      if (adiavasta > 0) {
        partialParts.push(adiavasta === 1 ? '1 αρχείο δεν διαβάστηκε' : `${adiavasta} αρχεία δεν διαβάστηκαν`);
      }
      if (partialParts.length > 0) {
        merika.set(course.kodikos, partialParts.join(', '));
      }
    }
  } finally {
    input.simatodotis?.removeEventListener('abort', forwardAbort);
  }

  // Αν όλα τα στοχευμένα μαθήματα απέτυχαν, επαναφέρουμε το προηγούμενο mathimata.json (χωρίς πρόωρη εγγραφή - D04)
  if (epityxies.length === 0 && apotyxies.size > 0) {
    await epanafereMathimataSeApotyxia();
    const firstEntry = apotyxies.entries().next().value;
    if (firstEntry) {
      const [failedCode, sf] = firstEntry;
      return apotyxia(
        sf.kodikos,
        `Ο συγχρονισμός του μαθήματος ${failedCode} απέτυχε: ${sf.minima}`,
      );
    }
  }

  input.onProodos?.({
    stadio: 3,
    trexon: targetCourses.length,
    synolo: targetCourses.length,
    minima: 'Κρυπτογράφηση & αποθήκευση στο vault...',
  });

  const settings = await fortose_rytheseis(input.periballon.apothiki);
  const discoveredCodes = new Set(discovery.timi.map((c) => c.kodikos));
  const mergedSynced = new Set<string>(
    settings.energoProfilId === profilId
      ? settings.mathimataSynch.filter((code) => discoveredCodes.has(code) && !apotyxies.has(code))
      : [],
  );
  for (const code of epityxies) {
    mergedSynced.add(code);
  }
  const synced = [...mergedSynced];

  const updatedCourses: Mathima[] = discovery.timi.map((course) => {
    const failed = apotyxies.get(course.kodikos);
    const partialReason = merika.get(course.kodikos);
    const prev = proigoumenaMathimata.get(course.kodikos);
    let katastasi_sygxronismou: string;
    if (failed) {
      katastasi_sygxronismou = `Αποτυχία: ${failed.minima}`;
    } else if (partialReason) {
      katastasi_sygxronismou = `Μερικός συγχρονισμός (${partialReason})`;
    } else if (epityxies.includes(course.kodikos)) {
      katastasi_sygxronismou = 'Συγχρονισμένο';
    } else if (mergedSynced.has(course.kodikos)) {
      katastasi_sygxronismou = prev?.katastasi_sygxronismou ?? 'Συγχρονισμένο';
    } else {
      katastasi_sygxronismou = prev?.katastasi_sygxronismou ?? 'Ανακαλύφθηκε';
    }
    return {
      ...course,
      katastasi_sygxronismou,
    };
  });

  const savedCourses = await input.periballon.apothiki.grapse_keimeno(
    diadromiMathimaton,
    `${JSON.stringify(updatedCourses, null, 2)}\n`,
  );
  if (!savedCourses.ok) return savedCourses;

  const savePersistent = input.apothikeusi_diapistevtirion === true;
  const nowIso = input.periballon.rologi.tora().toISOString();
  const profil: ProfilLms = {
    ekdosi: 1,
    id: profilId,
    onoma: `${input.panepistimio_id} · ${troposAuth === 'moodle_token' ? 'Moodle token' : username}`,
    panepistimioId: input.panepistimio_id,
    origin: stoxos.origin,
    basePath: stoxos.basePath,
    baseUrl,
    connector: connectorType,
    troposAuth,
    logariasmosId,
    apothikevmenaDiapistevtiria: savePersistent,
    dimiourgithike: nowIso,
    teleftaioSync: nowIso,
  };

  const savedProfile = await enimerose_kai_energopoiise_profil(input.periballon.apothiki, profil);
  if (!savedProfile.ok) return savedProfile;

  const savedSettings = await grapse_rytheseis(input.periballon.apothiki, {
    ...settings,
    energoProfilId: profilId,
    syndedemenoConnector: connectorType,
    baseUrl,
    panepistimioId: input.panepistimio_id,
    mathimataSynch: synced,
  });
  if (!savedSettings.ok) return savedSettings;

  // Διατήρηση διαπιστευτηρίων στη μνήμη για την τρέχουσα συνεδρία
  thete_diapistevtiria_synedrias({
    profilId,
    origin: stoxos.origin,
    basePath: stoxos.basePath,
    connector: connectorType,
    panepistimioId: input.panepistimio_id,
    troposAuth,
    onomaXristi: troposAuth === 'password' ? username : '',
    kodikos: troposAuth === 'password' ? password : '',
    webserviceToken: troposAuth === 'moodle_token' ? webserviceToken : '',
  });

  // Μετάβαση password ↔ token & συντηρητική προεπιλογή (μόνο συνεδρία εκτός αν δοθεί ρητή συναίνεση)
  if (savePersistent) {
    await input.periballon.mystika.vale('eclass_base_url', baseUrl);
    await input.periballon.mystika.vale('eclass_panepistimio_id', input.panepistimio_id);
    if (troposAuth === 'moodle_token') {
      await Promise.all([
        input.periballon.mystika.svise('eclass_onoma_xristi'),
        input.periballon.mystika.svise('eclass_kodikos'),
        input.periballon.mystika.vale('moodle_webservice_token', webserviceToken),
      ]);
    } else {
      await Promise.all([
        input.periballon.mystika.svise('moodle_webservice_token'),
        input.periballon.mystika.vale('eclass_onoma_xristi', username),
        input.periballon.mystika.vale('eclass_kodikos', password),
      ]);
    }
  } else {
    // Συντηρητική προεπιλογή: καθάρισε ΟΛΑ τα προηγούμενα μόνιμα μυστικά ώστε να μην παραμείνουν στο backup.
    await Promise.all([
      input.periballon.mystika.svise('eclass_onoma_xristi'),
      input.periballon.mystika.svise('eclass_kodikos'),
      input.periballon.mystika.svise('moodle_webservice_token'),
      input.periballon.mystika.svise('eclass_base_url'),
      input.periballon.mystika.svise('eclass_panepistimio_id'),
    ]);
  }
  return ok(updatedCourses);
}

export interface EpilogesEpanasygxronismou {
  readonly epilegmenoi_kodikoi?: readonly string[];
  readonly simatodotis?: AbortSignal;
  readonly onProodos?: (proodos: ProodosSygxronismouEvent) => void;
}

/** Re-authenticates ONLY against the exact bound LMS destination (origin, basePath, connector, institution). */
export async function epanasygxronise_mathimata_apo_apothiki(
  periballon: Periballon,
  epiloges: EpilogesEpanasygxronismou = {},
): Promise<Apotelesma<readonly Mathima[]>> {
  const settings = await fortose_rytheseis(periballon.apothiki);
  const activeProfile = await pare_energo_profil(periballon.apothiki);
  const commonOpts = {
    ...(epiloges.epilegmenoi_kodikoi ? { epilegmenoi_kodikoi: epiloges.epilegmenoi_kodikoi } : {}),
    ...(epiloges.simatodotis ? { simatodotis: epiloges.simatodotis } : {}),
    ...(epiloges.onProodos ? { onProodos: epiloges.onProodos } : {}),
  };

  if (activeProfile !== null) {
    const requestedUrl = settings.baseUrl.trim() || activeProfile.baseUrl;
    const requestedUni = settings.panepistimioId?.trim() || activeProfile.panepistimioId;
    const requestedConnector = settings.syndedemenoConnector ?? activeProfile.connector;
    const binding = epalitheuse_desmeusi_lms(
      activeProfile,
      requestedUrl,
      requestedUni,
      requestedConnector,
    );
    if (!binding.ok) {
      katharise_diapistevtiria_synedrias();
      periballon.http.katharise_cookies?.();
      return binding;
    }
    if (activeProfile.connector === 'offline') {
      return apotyxia('AUTH_APOTYXIA', 'Το προφίλ είναι offline. Συνδέσου πρώτα στο LMS.');
    }

    const sessionCreds = pare_diapistevtiria_synedrias(activeProfile.id);
    if (
      sessionCreds !== null &&
      sessionCreds.origin === binding.timi.origin &&
      sessionCreds.basePath === binding.timi.basePath &&
      sessionCreds.connector === activeProfile.connector &&
      sessionCreds.panepistimioId === activeProfile.panepistimioId
    ) {
      return syndesi_kai_anaktisi_mathimaton({
        periballon,
        base_url: binding.timi.canonicalUrl,
        onoma_xristi: sessionCreds.onomaXristi,
        kodikos: sessionCreds.kodikos,
        panepistimio_id: activeProfile.panepistimioId,
        lms: activeProfile.connector,
        apothikeusi_diapistevtirion: activeProfile.apothikevmenaDiapistevtiria,
        profil_id: activeProfile.id,
        ...commonOpts,
        ...(sessionCreds.webserviceToken ? { webservice_token: sessionCreds.webserviceToken } : {}),
      });
    }

    if (!activeProfile.apothikevmenaDiapistevtiria) {
      return apotyxia(
        'AUTH_APOTYXIA',
        'Τα στοιχεία σύνδεσης δεν αποθηκεύτηκαν μόνιμα (λειτουργία συνεδρίας). Συνδέσου ξανά για νέο συγχρονισμό.',
      );
    }

    const [username, password, savedBaseUrl, savedUniId, webserviceToken] = await Promise.all([
      periballon.mystika.pare('eclass_onoma_xristi'),
      periballon.mystika.pare('eclass_kodikos'),
      periballon.mystika.pare('eclass_base_url'),
      periballon.mystika.pare('eclass_panepistimio_id'),
      periballon.mystika.pare('moodle_webservice_token'),
    ]);
    const normalizedSecretUrl = savedBaseUrl ? kanonikopoiisi_lms_stoxou(savedBaseUrl) : null;
    if (
      normalizedSecretUrl === null ||
      normalizedSecretUrl.origin !== binding.timi.origin ||
      normalizedSecretUrl.basePath !== binding.timi.basePath
    ) {
      return apotyxia(
        'AUTH_APOTYXIA',
        'Η αποθηκευμένη διεύθυνση διαπιστευτηρίων δεν ταιριάζει με το ενεργό προφίλ. Απαιτείται νέα σύνδεση.',
      );
    }
    if (
      savedUniId &&
      activeProfile.panepistimioId &&
      savedUniId.trim() !== activeProfile.panepistimioId.trim()
    ) {
      return apotyxia(
        'AUTH_APOTYXIA',
        'Το αποθηκευμένο ίδρυμα διαπιστευτηρίων δεν ταιριάζει με το ενεργό προφίλ. Απαιτείται νέα σύνδεση.',
      );
    }
    if (activeProfile.troposAuth === 'moodle_token') {
      if (!webserviceToken?.trim()) {
        return apotyxia('AUTH_APOTYXIA', 'Δεν βρέθηκε αποθηκευμένο Moodle token. Συνδέσου ξανά.');
      }
      const secretAccountId = logariasmos_apo_stoixeia('moodle_token', '', webserviceToken.trim());
      if (
        activeProfile.logariasmosId &&
        activeProfile.logariasmosId !== 'legacy' &&
        secretAccountId !== activeProfile.logariasmosId
      ) {
        return apotyxia(
          'AUTH_APOTYXIA',
          'Το αποθηκευμένο Moodle token δεν ανήκει στον λογαριασμό του ενεργού προφίλ. Απαιτείται νέα σύνδεση.',
        );
      }
      return syndesi_kai_anaktisi_mathimaton({
        periballon,
        base_url: binding.timi.canonicalUrl,
        onoma_xristi: '',
        kodikos: '',
        panepistimio_id: activeProfile.panepistimioId,
        lms: 'moodle',
        webservice_token: webserviceToken.trim(),
        apothikeusi_diapistevtirion: true,
        profil_id: activeProfile.id,
        ...commonOpts,
      });
    }
    if (!username?.trim() || !password?.trim()) {
      return apotyxia('AUTH_APOTYXIA', 'Δεν υπάρχουν αποθηκευμένα στοιχεία σύνδεσης. Συνδέσου ξανά από την αρχική οθόνη.');
    }
    const secretAccountId = logariasmos_apo_stoixeia('password', username.trim(), '');
    if (
      activeProfile.logariasmosId &&
      activeProfile.logariasmosId !== 'legacy' &&
      secretAccountId !== activeProfile.logariasmosId
    ) {
      return apotyxia(
        'AUTH_APOTYXIA',
        'Τα αποθηκευμένα διαπιστευτήρια ανήκουν σε διαφορετικό λογαριασμό του ίδιου ιδρύματος. Απαιτείται νέα σύνδεση.',
      );
    }
    return syndesi_kai_anaktisi_mathimaton({
      periballon,
      base_url: binding.timi.canonicalUrl,
      onoma_xristi: username,
      kodikos: password,
      panepistimio_id: activeProfile.panepistimioId,
      lms: activeProfile.connector,
      apothikeusi_diapistevtirion: true,
      profil_id: activeProfile.id,
      ...commonOpts,
    });
  }

  // Legacy συμβατότητα (παλαιά vaults χωρίς profila.json): απαιτείται αυστηρή ταύτιση URL/ιδρύματος!
  const [username, password, savedBaseUrl, universityId, webserviceToken] = await Promise.all([
    periballon.mystika.pare('eclass_onoma_xristi'),
    periballon.mystika.pare('eclass_kodikos'),
    periballon.mystika.pare('eclass_base_url'),
    periballon.mystika.pare('eclass_panepistimio_id'),
    periballon.mystika.pare('moodle_webservice_token'),
  ]);
  const normalizedSaved = savedBaseUrl ? kanonikopoiisi_lms_stoxou(savedBaseUrl) : null;
  const normalizedSettings = settings.baseUrl.trim() ? kanonikopoiisi_lms_stoxou(settings.baseUrl) : null;

  if (normalizedSaved === null) {
    return apotyxia('AUTH_APOTYXIA', 'Δεν υπάρχει αποθηκευμένη διεύθυνση LMS. Συνδέσου ξανά από την αρχική οθόνη.');
  }
  if (settings.baseUrl.trim() && normalizedSettings === null) {
    return apotyxia(
      'AUTH_APOTYXIA',
      'Η διεύθυνση LMS στις ρυθμίσεις δεν είναι έγκυρη HTTPS διεύθυνση. Απαιτείται νέα σύνδεση.',
    );
  }
  if (
    normalizedSettings !== null &&
    (normalizedSettings.origin !== normalizedSaved.origin ||
      normalizedSettings.basePath !== normalizedSaved.basePath)
  ) {
    return apotyxia(
      'AUTH_APOTYXIA',
      'Η διεύθυνση LMS στις ρυθμίσεις άλλαξε σε σχέση με τα αποθηκευμένα στοιχεία. Απαιτείται νέα σύνδεση.',
    );
  }
  if (
    settings.panepistimioId &&
    universityId &&
    settings.panepistimioId.trim() !== universityId.trim()
  ) {
    return apotyxia(
      'AUTH_APOTYXIA',
      'Το επιλεγμένο ίδρυμα άλλαξε σε σχέση με τα αποθηκευμένα στοιχεία. Απαιτείται νέα σύνδεση.',
    );
  }
  if ((!username?.trim() || !password?.trim()) && !webserviceToken?.trim()) {
    return apotyxia('AUTH_APOTYXIA', 'Δεν υπάρχουν αποθηκευμένα στοιχεία σύνδεσης. Συνδέσου ξανά από την αρχική οθόνη.');
  }
  return syndesi_kai_anaktisi_mathimaton({
    periballon,
    base_url: normalizedSaved.canonicalUrl,
    onoma_xristi: username ?? '',
    kodikos: password ?? '',
    panepistimio_id: universityId?.trim() || settings.panepistimioId?.trim() || 'custom',
    lms: settings.syndedemenoConnector && settings.syndedemenoConnector !== 'offline'
      ? settings.syndedemenoConnector
      : 'auto',
    apothikeusi_diapistevtirion: true,
    profil_id: 'legacy-root',
    ...commonOpts,
    ...(webserviceToken?.trim() ? { webservice_token: webserviceToken.trim() } : {}),
  });
}
