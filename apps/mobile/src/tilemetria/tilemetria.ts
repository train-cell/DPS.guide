/**
 * Ενοποιημένη Μηχανή Τηλεμετρίας & Structured Logging για το DPS.guide.
 * Υποστηρίζει Zero-Backend privacy, τοπικό κυκλικό buffer και αυτόματο scrubbing ευαίσθητων δεδομένων.
 */

export type EpipedoLog = 'debug' | 'info' | 'warn' | 'error';

export interface TilemetriaEggrafi {
  readonly id: string;
  readonly timestamp: string;
  readonly epipedo: EpipedoLog;
  readonly minima: string;
  readonly metadedomena?: Readonly<Record<string, unknown>> | undefined;
  readonly diarkeiaMs?: number | undefined;
}

/** Μέγιστος αριθμός καταγεγραμμένων συμβάντων στη μνήμη πριν την κυκλική αντικατάσταση. */
export const MEGISTO_ORIO_EGGRAFON = 500;

/**
 * Αυστηρή allowlist κλειδιών (D14): ό,τι δεν αναφέρεται εδώ γίνεται `[REDACTED]`, ώστε ένα νέο πεδίο
 * να μη διαρρέει επειδή κανείς δεν θυμήθηκε να το απαγορεύσει. Κωδικοί μαθημάτων, ονόματα αρχείων,
 * διαδρομές και στοιχεία χρήστη λείπουν σκόπιμα.
 */
const EPITREPTA_KEIMENA: ReadonlySet<string> = new Set([
  'sfalma', 'sfalmaStack', 'minima', 'spanId', 'katastasi', 'vhima',
  'montelo', 'selectedModel', 'selectedProvider', 'ergaleio',
  'leitourgia', 'onomaLeitourgias', 'onoma_leitourgias',
  'arxeio_id', 'enotita_id', 'enotitaId', // αδιαφανή τοπικά αναγνωριστικά
]);

/** Μετρητές και διάρκειες: περνούν ΜΟΝΟ ως αριθμός ή boolean, ποτέ ως κείμενο ή λίστα. */
const EPITREPTOI_METRITES: ReadonlySet<string> = new Set([
  'diarkeiaMs', 'latency', 'plithos', 'synolo', 'olokliromena', 'megaliteres', 'paraleifthikan', 'nea',
  'allagmena', 'ametavlita', 'apotyxhmena', 'epanalipseis', 'epanalipsi', 'anamonos_ms', 'orio', 'selida',
  'parapompes', 'enotites', 'meres', 'mathimata', 'monades', 'themata', 'antistoixiseis',
  'kalles_ergaleion', 'arithmosThematon',
]);

const REDACTED = '[REDACTED]';

/** Αφαιρεί query strings, fragments, API keys, JWTs, emails και ενσωματωμένα μυστικά από ελεύθερα κείμενα/URLs (D14). */
export function scrub_keimeno_log(keimeno: string): string {
  return keimeno
    .replace(/(https?:\/\/[^\s"'<>?#]+)[?#][^\s"'<>)]*/gi, '$1?[REDACTED_QUERY]')
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, '$1[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED]')
    .replace(/\bsk-[0-9A-Za-z_-]{16,}\b/g, '[REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[REDACTED]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]')
    .replace(
      /\b(password|kodikos|wstoken|token|api[_-]?key|secret|pass|ticket|code)\s*[:=]\s*[^\s&"',;)}\]]+/gi,
      '$1=[REDACTED]',
    );
}

let eggrafes: TilemetriaEggrafi[] = [];
let metritisId = 0;

/** Συνάρτηση ακροατή για άμεση ειδοποίηση νέων εγγραφών τηλεμετρίας. */
export type TilemetriaAkroatis = (eggrafi: TilemetriaEggrafi) => void;
const akroates = new Set<TilemetriaAkroatis>();

/** Εγγράφει έναν ακροατή για ζωντανή ροή καταγραφών τηλεμετρίας. */
export function eggrafi_akroati_tilemetrias(akroatis: TilemetriaAkroatis): () => void {
  akroates.add(akroatis);
  return () => {
    akroates.delete(akroatis);
  };
}

/** Αφαιρεί ευαίσθητες πληροφορίες από αντικείμενα πριν την καταγραφή στα logs. */
export function scrub_eyaisthita_dedomena(dedomena: unknown): unknown {
  if (typeof dedomena === 'string') {
    return scrub_keimeno_log(dedomena);
  }
  if (dedomena === null || typeof dedomena !== 'object') {
    return dedomena;
  }

  if (Array.isArray(dedomena)) {
    return dedomena.map((stoixeio) => scrub_eyaisthita_dedomena(stoixeio));
  }

  const katharismeno: Record<string, unknown> = {};
  for (const [kleidi, timi] of Object.entries(dedomena as Record<string, unknown>)) {
    katharismeno[scrub_keimeno_log(kleidi)] = scrub_pedio(kleidi, timi);
  }
  return katharismeno;
}

function scrub_pedio(kleidi: string, timi: unknown): unknown {
  if (timi === null || timi === undefined) {
    return timi;
  }
  if (Array.isArray(timi)) {
    return timi.map((stoixeio) => scrub_pedio(kleidi, stoixeio));
  }
  if (typeof timi === 'object') {
    // Το περιεχόμενο ελέγχεται πεδίο-πεδίο με την ίδια allowlist, όποιο κι αν είναι το εξωτερικό κλειδί.
    return scrub_eyaisthita_dedomena(timi);
  }
  if (EPITREPTA_KEIMENA.has(kleidi)) {
    return typeof timi === 'string' ? scrub_keimeno_log(timi) : timi;
  }
  return EPITREPTOI_METRITES.has(kleidi) && (typeof timi === 'number' || typeof timi === 'boolean') ? timi : REDACTED;
}

/** Καταγράφει ένα structured συμβάν στην τηλεμετρία. */
export function katagrapse_tilemetria(
  epipedo: EpipedoLog,
  minima: string,
  metadedomena?: Record<string, unknown>,
  diarkeiaMs?: number
): TilemetriaEggrafi {
  metritisId++;
  const katharaMetadedomena = metadedomena
    ? (scrub_eyaisthita_dedomena(metadedomena) as Record<string, unknown>)
    : undefined;

  const eggrafi: TilemetriaEggrafi = {
    id: `log-${metritisId}-${Date.now()}`,
    timestamp: new Date().toISOString(),
    epipedo,
    minima: scrub_keimeno_log(minima),
    metadedomena: katharaMetadedomena ? Object.freeze(katharaMetadedomena) : undefined,
    diarkeiaMs,
  };

  eggrafes.push(eggrafi);
  if (eggrafes.length > MEGISTO_ORIO_EGGRAFON) {
    eggrafes = eggrafes.slice(-MEGISTO_ORIO_EGGRAFON);
  }

  for (const akroatis of akroates) {
    try {
      akroatis(eggrafi);
    } catch {
      // Ignored to prevent telemetry listener crashes from affecting business logic
    }
  }

  return eggrafi;
}

/** Χρονομετράει την εκτέλεση μίας σύγχρονης ή ασύγχρονης συνάρτησης και καταγράφει το runtime. */
export async function xronometrise<T>(
  onomaLeitourgias: string,
  energeia: () => Promise<T> | T,
  epipedo: EpipedoLog = 'info'
): Promise<{ apotelesma: T; diarkeiaMs: number }> {
  const arxi = performance.now();
  try {
    const apotelesma = await energeia();
    const diarkeiaMs = Math.round((performance.now() - arxi) * 100) / 100;
    katagrapse_tilemetria(
      epipedo,
      `[Telemetry] Ολοκληρώθηκε: ${onomaLeitourgias} (${diarkeiaMs}ms)`,
      undefined,
      diarkeiaMs
    );
    return { apotelesma, diarkeiaMs };
  } catch (sfalma) {
    const diarkeiaMs = Math.round((performance.now() - arxi) * 100) / 100;
    katagrapse_tilemetria(
      'error',
      `[Telemetry] Αποτυχία: ${onomaLeitourgias} (${diarkeiaMs}ms) - ${sfalma instanceof Error ? sfalma.message : String(sfalma)}`,
      { sfalma: sfalma instanceof Error ? sfalma.stack : String(sfalma) },
      diarkeiaMs
    );
    throw sfalma;
  }
}

/** Επιστρέφει το τρέχον αρχείο καταγραφών. */
export function pare_tilemetria_arxeio(): readonly TilemetriaEggrafi[] {
  return Object.freeze([...eggrafes]);
}

/** Καθαρίζει το αρχείο καταγραφών (χρήσιμο για tests). */
export function katharise_tilemetria(): void {
  eggrafes = [];
  metritisId = 0;
}

/** Εξάγει το ιστορικό τηλεμετρίας σε μορφή JSON. */
export function eksagoge_tilemetrias_json(): string {
  return JSON.stringify(eggrafes, null, 2);
}

/** Παράγει ένα μοναδικό αναγνωριστικό span (spanId) για συσχέτιση καταγραφών. */
export function paragogi_span_id(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `span-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Εκτελεί μία ασύγχρονη λειτουργία περιβάλλοντάς την με αναλυτική τηλεμετρία.
 * Καταγράφει [START], [SUCCESS] και [FAIL] με υπολογισμό diarkeiaMs,
 * ενιαίο spanId συσχέτισης και αυτόματο καθαρισμό ευαίσθητων δεδομένων.
 */
export async function me_tilemetria<T>(
  onoma_leitourgias: string,
  ektelesi: () => Promise<T>,
  metadedomena?: Record<string, unknown>
): Promise<T> {
  const spanId = paragogi_span_id();
  const katharaMetadedomena = metadedomena
    ? (scrub_eyaisthita_dedomena(metadedomena) as Record<string, unknown>)
    : {};

  katagrapse_tilemetria(
    'info',
    `[START] ${onoma_leitourgias}`,
    { ...katharaMetadedomena, spanId }
  );

  const arxi = performance.now();
  try {
    const apotelesma = await ektelesi();
    const diarkeiaMs = Math.round((performance.now() - arxi) * 100) / 100;
    katagrapse_tilemetria(
      'info',
      `[SUCCESS] ${onoma_leitourgias}`,
      { ...katharaMetadedomena, spanId, diarkeiaMs },
      diarkeiaMs
    );
    return apotelesma;
  } catch (sfalma) {
    const diarkeiaMs = Math.round((performance.now() - arxi) * 100) / 100;
    const sfalmaMinima = sfalma instanceof Error ? sfalma.message : String(sfalma);
    const sfalmaStack = sfalma instanceof Error ? sfalma.stack : undefined;
    katagrapse_tilemetria(
      'error',
      `[FAIL] ${onoma_leitourgias}`,
      {
        ...katharaMetadedomena,
        spanId,
        diarkeiaMs,
        sfalma: sfalmaMinima,
        ...(sfalmaStack ? { sfalmaStack } : {}),
      },
      diarkeiaMs
    );
    throw sfalma;
  }
}
