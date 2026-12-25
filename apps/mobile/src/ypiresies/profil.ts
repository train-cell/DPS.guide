import type { ApothikiPyli, Apotelesma, HttpPyli, MystikaPyli } from '@dps/core';
import { apotyxia, ok } from '@dps/core';
import { DIALOMI_RYTHMISEON, type Rytheseis } from '../apothiki/apothiki-typoi.js';

export type ConnectorLms = 'open-eclass' | 'moodle' | 'offline';
export type TroposAuthLms = 'password' | 'moodle_token' | 'none';

export interface KanonikosStoxosLms {
  readonly origin: string;
  readonly basePath: string;
  readonly canonicalUrl: string;
}

export interface ProfilLms {
  readonly ekdosi: 1;
  readonly id: string;
  readonly onoma: string;
  readonly panepistimioId: string;
  readonly origin: string;
  readonly basePath: string;
  readonly baseUrl: string;
  readonly connector: ConnectorLms;
  readonly troposAuth: TroposAuthLms;
  readonly logariasmosId: string;
  readonly apothikevmenaDiapistevtiria: boolean;
  readonly xreiazetaiEpivevaiosi?: boolean;
  readonly legacyRoot?: boolean;
  readonly dimiourgithike: string;
  readonly teleftaioSync?: string;
}

export interface ArxeioProfilon {
  readonly ekdosi: 1;
  readonly energoProfilId: string | null;
  readonly profila: readonly ProfilLms[];
}

export interface DiapistevtiriaSynedrias {
  readonly profilId: string;
  readonly origin: string;
  readonly basePath: string;
  readonly connector: 'open-eclass' | 'moodle';
  readonly panepistimioId: string;
  readonly troposAuth: 'password' | 'moodle_token';
  readonly onomaXristi: string;
  readonly kodikos: string;
  readonly webserviceToken: string;
}

export const DIADROMI_PROFILON = 'profila.json';

let energaDiapistevtiriaSynedrias: DiapistevtiriaSynedrias | null = null;

/** Αποθηκεύει διαπιστευτήρια LMS αποκλειστικά στη μνήμη για την τρέχουσα ξεκλείδωτη συνεδρία. */
export function thete_diapistevtiria_synedrias(stoixeia: DiapistevtiriaSynedrias | null): void {
  energaDiapistevtiriaSynedrias = stoixeia;
}

/** Επιστρέφει τα διαπιστευτήρια συνεδρίας μόνο αν ταιριάζουν ακριβώς με το ενεργό προφίλ. */
export function pare_diapistevtiria_synedrias(profilId?: string): DiapistevtiriaSynedrias | null {
  if (energaDiapistevtiriaSynedrias === null) return null;
  if (profilId !== undefined && energaDiapistevtiriaSynedrias.profilId !== profilId) return null;
  return energaDiapistevtiriaSynedrias;
}

/** Καθαρίζει άμεσα τα διαπιστευτήρια συνεδρίας από τη μνήμη (π.χ. κλείδωμα vault, αλλαγή προφίλ, ανάκληση). */
export function katharise_diapistevtiria_synedrias(): void {
  energaDiapistevtiriaSynedrias = null;
}

/** Κανονικοποιεί διεύθυνση LMS: απαιτεί HTTPS, χωρίς userinfo/query/hash, και εξάγει origin + basePath. */
export function kanonikopoiisi_lms_stoxou(rawUrl: string): KanonikosStoxosLms | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
    const origin = parsed.origin.toLowerCase();
    const basePath = parsed.pathname.replace(/\/+$/, '');
    const canonicalUrl = `${origin}${basePath}`;
    return { origin, basePath, canonicalUrl };
  } catch {
    return null;
  }
}

/** Ελέγχει αν ένα target URL ανήκει αυστηρά στο ίδιο HTTPS origin και basePath. */
export function tairiazei_origin_kai_basepath(target: URL, stoxos: KanonikosStoxosLms): boolean {
  if (target.protocol !== 'https:') return false;
  if (target.origin.toLowerCase() !== stoxos.origin) return false;
  if (stoxos.basePath === '') return true;
  return target.pathname === stoxos.basePath || target.pathname.startsWith(`${stoxos.basePath}/`);
}

/** Ασφαλές opaque τμήμα διαδρομής για αναγνωριστικά προφίλ ή μαθήματος. */
export function asfales_tmima_diadromis(value: string): string {
  const trimmed = value.trim();
  if (/^[a-zA-Z0-9_-]{1,64}$/.test(trimmed)) return trimmed;
  const bytes = new TextEncoder().encode(trimmed || '_unknown');
  return `h_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** Ντετερμινιστικό σταθερό 64-bit FNV-1a + DJB2 hash (χωρίς async WebCrypto overhead) για εσωτερικά IDs προφίλ. */
function stathero_hash_hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let h1 = 0xcbf29ce484222325n;
  let h2 = 0x84222325cbf29ce4n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (const byte of bytes) {
    const b = BigInt(byte);
    h1 = ((h1 ^ b) * prime) & mask;
    h2 = (((h2 << 5n) + h2 + b) ^ (h1 >> 7n)) & mask;
  }
  return `${h1.toString(16).padStart(16, '0')}${h2.toString(16).padStart(16, '0')}`.slice(0, 24);
}

/** Παράγει σταθερό εσωτερικό ID προφίλ από (connector, origin, basePath, ίδρυμα, λογαριασμός). */
export function ypologise_profil_id(params: {
  readonly connector: ConnectorLms;
  readonly origin: string;
  readonly basePath: string;
  readonly panepistimioId: string;
  readonly logariasmosId: string;
}): string {
  const canonical = JSON.stringify([
    params.connector,
    params.origin.toLowerCase(),
    params.basePath.replace(/\/+$/, ''),
    params.panepistimioId.trim().toLowerCase() || 'custom',
    params.logariasmosId.trim().toLowerCase() || 'anonymous',
  ]);
  return `p_${stathero_hash_hex(canonical)}`;
}

/** Παράγει αποτύπωμα λογαριασμού χωρίς να αποθηκεύει ποτέ ωμό token ή κωδικό. */
export function logariasmos_apo_stoixeia(
  troposAuth: TroposAuthLms,
  username: string,
  webserviceToken: string,
): string {
  if (troposAuth === 'moodle_token') {
    return `token:${stathero_hash_hex(webserviceToken.trim()).slice(0, 12)}`;
  }
  if (troposAuth === 'password') {
    return `user:${username.trim().toLowerCase()}`;
  }
  return 'offline';
}

/** Ρίζα αποθήκευσης για ένα προφίλ. Κενό string σημαίνει root (μόνο για legacy/μονο-προφίλ συμβατότητα). */
export function profil_riza(profilId?: string): string {
  const trimmed = profilId?.trim() ?? '';
  if (!trimmed || trimmed === 'legacy-root') return '';
  return `profila/${asfales_tmima_diadromis(trimmed)}`;
}

/** Ενώνει το namespace του προφίλ με μια σχετική διαδρομή αποθήκευσης. */
export function diadromi_sto_profil(sxetiki: string, profilId?: string): string {
  const riza = profil_riza(profilId);
  const kathari = sxetiki.replace(/^\/+/, '');
  return riza === '' ? kathari : `${riza}/${kathari}`;
}

/** Σταθερό σύνθετο αναγνωριστικό (προφίλ + μάθημα + ενότητα) για πρόγραμμα, πρόοδο και AI. */
export function syntheti_taftotita_enotitas(
  profilId: string,
  kodikosMathimatos: string,
  enotitaId: string,
): string {
  return `${asfales_tmima_diadromis(profilId || 'default')}::${kodikosMathimatos.trim()}::${enotitaId.trim()}`;
}

/** Αναλύει σύνθετο αναγνωριστικό ενότητας. */
export function analise_syntheti_taftotita(
  compositeId: string,
): { readonly profilId: string; readonly kodikosMathimatos: string; readonly enotitaId: string } | null {
  const parts = compositeId.split('::');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  return { profilId: parts[0], kodikosMathimatos: parts[1], enotitaId: parts[2] };
}

/** Διαβάζει το μητρώο προφίλ από το κρυπτογραφημένο vault. */
export async function fortose_profila(apothiki: ApothikiPyli): Promise<ArxeioProfilon> {
  const res = await apothiki.diavase_keimeno(DIADROMI_PROFILON);
  if (!res.ok) {
    return { ekdosi: 1, energoProfilId: null, profila: [] };
  }
  try {
    const parsed: unknown = JSON.parse(res.timi);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'ekdosi' in parsed &&
      parsed.ekdosi === 1 &&
      'profila' in parsed &&
      Array.isArray(parsed.profila)
    ) {
      const record = parsed as ArxeioProfilon;
      return {
        ekdosi: 1,
        energoProfilId: typeof record.energoProfilId === 'string' ? record.energoProfilId : null,
        profila: record.profila,
      };
    }
  } catch {
    // Κατεστραμμένο JSON επιστρέφει κενό μητρώο χωρίς διαγραφή δεδομένων.
  }
  return { ekdosi: 1, energoProfilId: null, profila: [] };
}

/** Αποθηκεύει το μητρώο προφίλ στο κρυπτογραφημένο vault. */
export async function grapse_profila(
  apothiki: ApothikiPyli,
  arxeio: ArxeioProfilon,
): Promise<Apotelesma<void>> {
  return apothiki.grapse_keimeno(DIADROMI_PROFILON, JSON.stringify(arxeio, null, 2));
}

/** Προσθέτει ή ενημερώνει ένα προφίλ και το θέτει ως ενεργό. */
export async function enimerose_kai_energopoiise_profil(
  apothiki: ApothikiPyli,
  profil: ProfilLms,
): Promise<Apotelesma<ArxeioProfilon>> {
  const current = await fortose_profila(apothiki);
  // Τα μόνιμα διαπιστευτήρια ανήκουν αποκλειστικά σε ένα προφίλ κάθε φορά (D02/D03).
  const filtered = current.profila
    .filter((p) => p.id !== profil.id)
    .map((p) => ({ ...p, apothikevmenaDiapistevtiria: false }));
  const updated: ArxeioProfilon = {
    ekdosi: 1,
    energoProfilId: profil.id,
    profila: [...filtered, profil],
  };
  const saved = await grapse_profila(apothiki, updated);
  return saved.ok ? ok(updated) : saved;
}

/** Επιστρέφει το τρέχον ενεργό προφίλ από το μητρώο. */
export async function pare_energo_profil(apothiki: ApothikiPyli): Promise<ProfilLms | null> {
  const arxeio = await fortose_profila(apothiki);
  if (arxeio.energoProfilId === null) return null;
  return arxeio.profila.find((p) => p.id === arxeio.energoProfilId) ?? null;
}

/**
 * Επαληθεύει ότι ο ζητούμενος προορισμός (URL, ίδρυμα, connector) ταιριάζει ΑΚΡΙΒΩΣ
 * με τη δέσμευση του αποθηκευμένου προφίλ πριν επιτραπεί επαναχρησιμοποίηση διαπιστευτηρίων.
 */
export function epalitheuse_desmeusi_lms(
  profil: ProfilLms,
  targetBaseUrl: string,
  targetPanepistimioId?: string,
  targetConnector?: ConnectorLms,
): Apotelesma<KanonikosStoxosLms> {
  if (profil.connector === 'offline') {
    return apotyxia('AUTH_APOTYXIA', 'Το ενεργό προφίλ είναι offline. Απαιτείται νέα σύνδεση LMS.');
  }
  const normalized = kanonikopoiisi_lms_stoxou(targetBaseUrl);
  if (normalized === null) {
    return apotyxia('MI_EGKYRO_SXIMA', 'Το LMS πρέπει να έχει έγκυρη διεύθυνση HTTPS.');
  }
  if (normalized.origin !== profil.origin || normalized.basePath !== profil.basePath) {
    return apotyxia(
      'AUTH_APOTYXIA',
      'Η διεύθυνση LMS στις ρυθμίσεις άλλαξε σε σχέση με τα αποθηκευμένα στοιχεία. Απαιτείται νέα είσοδος.',
    );
  }
  if (
    targetPanepistimioId !== undefined &&
    targetPanepistimioId.trim() !== '' &&
    targetPanepistimioId.trim() !== profil.panepistimioId
  ) {
    return apotyxia(
      'AUTH_APOTYXIA',
      'Το επιλεγμένο ίδρυμα άλλαξε σε σχέση με τα αποθηκευμένα στοιχεία. Απαιτείται νέα είσοδος.',
    );
  }
  if (targetConnector !== undefined && targetConnector !== profil.connector) {
    return apotyxia(
      'AUTH_APOTYXIA',
      'Ο συνδετήρας LMS άλλαξε σε σχέση με τα αποθηκευμένα στοιχεία. Απαιτείται νέα είσοδος.',
    );
  }
  return ok(normalized);
}

/**
 * Ανακαλεί όλα τα αποθηκευμένα και προσωρινά LMS διαπιστευτήρια και καθαρίζει cookies,
 * διατηρώντας άθικτα όλα τα τοπικά αρχεία, οδηγούς και πρόοδο για ανάγνωση offline.
 */
export async function anakalese_apothikevmena_diapistevtiria(
  apothiki: ApothikiPyli,
  mystika: MystikaPyli,
  http?: HttpPyli,
): Promise<Apotelesma<void>> {
  katharise_diapistevtiria_synedrias();
  http?.katharise_cookies?.();
  await Promise.all([
    mystika.svise('eclass_onoma_xristi'),
    mystika.svise('eclass_kodikos'),
    mystika.svise('moodle_webservice_token'),
    mystika.svise('eclass_base_url'),
    mystika.svise('eclass_panepistimio_id'),
  ]);
  const arxeio = await fortose_profila(apothiki);
  if (arxeio.profila.length > 0) {
    const updated: ArxeioProfilon = {
      ...arxeio,
      profila: arxeio.profila.map((p) => ({ ...p, apothikevmenaDiapistevtiria: false })),
    };
    const saved = await grapse_profila(apothiki, updated);
    if (!saved.ok) return saved;
  }
  return ok(undefined);
}

/**
 * Επαναλήψιμη, μη καταστροφική μετάβαση παλαιού vault (με root `mathimata.json` χωρίς `profila.json`):
 * διατηρεί όλα τα υπάρχοντα δεδομένα ανέπαφα, εντοπίζει αμφίβολη αντιστοίχιση και κρατά το cloud opt-in κλειστό.
 */
export async function metavasi_palaiou_vault_se_profil(
  apothiki: ApothikiPyli,
  mystika: MystikaPyli,
  nowIso: string = new Date().toISOString(),
): Promise<ProfilLms | null> {
  const existing = await fortose_profila(apothiki);
  if (existing.profila.length > 0) {
    return existing.profila.find((p) => p.id === existing.energoProfilId) ?? existing.profila[0] ?? null;
  }

  const hasLegacyCourses = await apothiki.yparxei('mathimata.json');
  const [savedUser, savedBaseUrl, savedUni, savedToken] = await Promise.all([
    mystika.pare('eclass_onoma_xristi'),
    mystika.pare('eclass_base_url'),
    mystika.pare('eclass_panepistimio_id'),
    mystika.pare('moodle_webservice_token'),
  ]);

  let settingsBaseUrl = '';
  let settingsUni = '';
  let settingsConnector: ConnectorLms | undefined;
  const rawSettings = await apothiki.diavase_keimeno(DIALOMI_RYTHMISEON);
  if (rawSettings.ok) {
    try {
      const parsed = JSON.parse(rawSettings.timi) as Partial<Rytheseis>;
      settingsBaseUrl = typeof parsed.baseUrl === 'string' ? parsed.baseUrl.trim() : '';
      settingsUni = typeof parsed.panepistimioId === 'string' ? parsed.panepistimioId.trim() : '';
      if (parsed.syndedemenoConnector === 'open-eclass' || parsed.syndedemenoConnector === 'moodle') {
        settingsConnector = parsed.syndedemenoConnector;
      }
    } catch {
      // Αγνοείται χαλασμένο JSON ρυθμίσεων — αντιμετωπίζεται ως αμφίβολη αντιστοίχιση.
    }
  }

  if (!hasLegacyCourses && !savedBaseUrl && !settingsBaseUrl && !savedUser && !savedToken) {
    return null;
  }

  const normalizedSecretUrl = savedBaseUrl ? kanonikopoiisi_lms_stoxou(savedBaseUrl) : null;
  const normalizedSettingsUrl = settingsBaseUrl ? kanonikopoiisi_lms_stoxou(settingsBaseUrl) : null;
  const urlMismatch =
    normalizedSecretUrl !== null &&
    normalizedSettingsUrl !== null &&
    normalizedSecretUrl.canonicalUrl !== normalizedSettingsUrl.canonicalUrl;
  const effectiveTarget = normalizedSecretUrl ?? normalizedSettingsUrl;
  const troposAuth: TroposAuthLms = savedToken?.trim()
    ? 'moodle_token'
    : savedUser?.trim()
      ? 'password'
      : 'none';
  const ambiguous = urlMismatch || effectiveTarget === null || troposAuth === 'none';

  const connector: ConnectorLms = settingsConnector ?? (troposAuth === 'moodle_token' ? 'moodle' : 'open-eclass');
  const panepistimioId = savedUni?.trim() || settingsUni || 'custom';
  const logariasmosId = logariasmos_apo_stoixeia(troposAuth, savedUser ?? '', savedToken ?? '');

  // Για συμβατότητα χωρίς μετακίνηση/διαγραφή παλιών δεδομένων, το legacy profile
  // κρατά `id: 'legacy-root'` (ώστε να διαβάζει τα υπάρχοντα αρχεία του root),
  // ενώ σε αμφίβολη αντιστοίχιση απενεργοποιεί όλα τα παλιά cloud opt-ins και ζητά επιβεβαίωση!
  if (ambiguous) {
    const listed = await apothiki.lista('.');
    if (listed.ok) {
      for (const file of listed.timi) {
        if (file.endsWith('/.spoudes/rytheseis-ai.json')) {
          await apothiki.grapse_keimeno(
            file,
            JSON.stringify({ version: 1, geminiOptIn: false, updatedAt: nowIso, resetReason: 'ambiguous-legacy-migration' }),
          );
        }
      }
    }
  }

  const legacyProfile: ProfilLms = {
    ekdosi: 1,
    id: 'legacy-root',
    onoma: effectiveTarget ? `${panepistimioId} · ${effectiveTarget.origin}` : 'Υπάρχον τοπικό προφίλ',
    panepistimioId,
    origin: effectiveTarget?.origin ?? '',
    basePath: effectiveTarget?.basePath ?? '',
    baseUrl: effectiveTarget?.canonicalUrl ?? '',
    connector: effectiveTarget ? connector : 'offline',
    troposAuth,
    logariasmosId,
    apothikevmenaDiapistevtiria: !ambiguous,
    xreiazetaiEpivevaiosi: ambiguous,
    legacyRoot: true,
    dimiourgithike: nowIso,
  };

  await enimerose_kai_energopoiise_profil(apothiki, legacyProfile);
  return legacyProfile;
}

/** Η απάντηση του χρήστη για δεδομένα που δεν αντιστοιχίστηκαν με βεβαιότητα σε LMS. */
export type ApantisiEpivevaiosis = 'anikei' | 'topiko';

/**
 * Κλείνει την εκκρεμή επιβεβαίωση του ενεργού προφίλ. «anikei»: τα δεδομένα είναι όντως του LMS που αναγράφεται.
 * «topiko»: αποσυνδέονται από κάθε διεύθυνση και μένουν διαθέσιμα μόνο για ανάγνωση στη συσκευή.
 * Σε καμία περίπτωση δεν μετακινούνται ή διαγράφονται αρχεία.
 */
export async function epivevaiose_energo_profil(
  apothiki: ApothikiPyli,
  apantisi: ApantisiEpivevaiosis,
): Promise<Apotelesma<ProfilLms>> {
  const arxeio = await fortose_profila(apothiki);
  const energo = arxeio.profila.find((p) => p.id === arxeio.energoProfilId);
  if (energo === undefined) return apotyxia('DEN_VRETHIKE', 'Δεν βρέθηκε ενεργό προφίλ για επιβεβαίωση.');
  if (apantisi === 'anikei' && energo.origin === '') {
    return apotyxia('MI_EGKYRO_SXIMA', 'Δεν υπάρχει διεύθυνση LMS για επιβεβαίωση. Σύνδεσε ξανά το ίδρυμά σου.');
  }
  const neo: ProfilLms = apantisi === 'anikei'
    ? { ...energo, xreiazetaiEpivevaiosi: false }
    : {
        ...energo,
        xreiazetaiEpivevaiosi: false,
        onoma: 'Τοπικό αρχείο μαθημάτων',
        origin: '',
        basePath: '',
        baseUrl: '',
        connector: 'offline',
        troposAuth: 'none',
        apothikevmenaDiapistevtiria: false,
      };
  const saved = await grapse_profila(apothiki, {
    ...arxeio,
    profila: arxeio.profila.map((p) => (p.id === neo.id ? neo : p)),
  });
  return saved.ok ? ok(neo) : saved;
}
