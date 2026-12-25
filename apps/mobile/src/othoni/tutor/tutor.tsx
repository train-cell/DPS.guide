import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { IonButton, IonSpinner } from '@ionic/react';
import type { Enotita, Mathima, Selida } from '@dps/core';
import { Karta, Pilegma, ProskelesioOmonimas } from '../../koinima/index.js';
import { xrisiApothekisis } from '../../apothiki/index.js';
import { xrisiPeriballontos } from '../../periballon/index.js';
import type { Periballon } from '../../periballon/index.js';
import {
  fortose_synomilia_apo_apothiki,
  fortose_xartis_apo_apothiki,
  diadromi_synomilias,
} from '../../ypiresies/index.js';
import { fortose_mathimata_apo_apothiki } from '../../ypiresies/mathimata.js';
import { useCourseAiPrivacy } from '../../ypiresies/ai-generation-approval.js';
import { PROEPILOGI_GEMINI_MONTELO } from '../../ypiresies/ai-models.js';
import { entopise_paroxo_montelou } from '../../ypiresies/ai-providers.js';
import { createAuthorizedCourseLlm } from '../../ypiresies/pipeline-analisis.js';
import { katagrapse_tilemetria } from '../../tilemetria/tilemetria.js';
import { diadromi_sto_profil } from '../../ypiresies/profil.js';
import { DEFAULT_OLLAMA_ENDPOINT, GEMINI_ENDPOINT } from '../../vault/runtime.js';

export const APANTISI_YPARXEIS_STO_YLIKO = 'Δεν υπάρχει στο υλικό.';

export interface GrammiImerrologiou {
  readonly rolos: 'xristis' | 'tutor';
  readonly keimeno: string;
}

export interface KontekstoTutor {
  readonly enotita: Enotita | null;
  readonly arxikes_grammata: readonly GrammiImerrologiou[];
}

export interface TutorCourseContext {
  readonly course: Mathima;
  readonly section: Enotita | null;
  readonly pages: readonly Selida[];
  readonly promptContext: string;
}

export const DRASEIS_TUTOR = [
  { titlos: '🎯 Κάνε μου ερωτήσεις', prompt: 'Δημιούργησε ένα σύντομο quiz από το υλικό που δόθηκε. Περίμενε την απάντησή μου πριν εξηγήσεις.' },
  { titlos: '💡 Εξήγησε την ύλη', prompt: 'Εξήγησε τα βασικά σημεία του υλικού που δόθηκε, ξεκινώντας από τα θεμέλια.' },
  { titlos: '⚠️ Σημεία προσοχής', prompt: 'Εντόπισε τις παρανοήσεις ή τα δύσκολα σημεία που τεκμηριώνονται στο υλικό.' },
  { titlos: '🧪 Πρότεινε άσκηση', prompt: 'Πρότεινε μία άσκηση βασισμένη στο υλικό. Μην εμφανίσεις λύση μέχρι να απαντήσω.' },
] as const;

const MAX_CONTEXT_CHARACTERS = 24_000;
const MAX_HISTORY_MESSAGES = 10;
const GREETING = 'Έχω φορτώσει τοπικά το κείμενο των αρχείων αυτού του μαθήματος. Ρώτησέ με κάτι που τεκμηριώνεται σε αυτό.';
const REGEX_PARAPOMPIS_TUTOR =
  /\[\[\s*([^:[\]]+?)\s*:\s*(?:(?:σελ\.?|σ\.?)\s*)?(\d+)(?:\s*[\u2013\u2014-]\s*(\d+))?\s*\]\]/g;

/**
 * Μετατρέπει τις παραπομπές τύπου [[arxeio_id:selida]] σε διαδραστικούς συνδέσμους προβολής PDF.
 */
export function apodhosi_keimenou_me_parapompes(keimeno: string): (string | ReactNode)[] {
  const stoixeia: (string | ReactNode)[] = [];
  let teleftaioIndex = 0;
  const regex = new RegExp(REGEX_PARAPOMPIS_TUTOR);
  let tairiasma: RegExpExecArray | null;

  while ((tairiasma = regex.exec(keimeno)) !== null) {
    const arxi = tairiasma.index;
    if (arxi > teleftaioIndex) {
      stoixeia.push(keimeno.slice(teleftaioIndex, arxi));
    }
    const arxeioId = tairiasma[1]?.trim() ?? '';
    const selida = tairiasma[2]?.trim() ?? '1';
    const keimenoParapompis = tairiasma[0];
    stoixeia.push(
      <Link
        key={`parapompi-${arxi}-${arxeioId}-${selida}`}
        to={`/provoli/${encodeURIComponent(arxeioId)}/${selida}`}
        className="tutor-parapompi"
        data-testid="tutor-parapompi"
      >
        {keimenoParapompis}
      </Link>
    );
    teleftaioIndex = regex.lastIndex;
  }

  if (teleftaioIndex < keimeno.length) {
    stoixeia.push(keimeno.slice(teleftaioIndex));
  }

  return stoixeia.length > 0 ? stoixeia : [keimeno];
}

function safeCourseSegment(value: string): string {
  return encodeURIComponent(value).replaceAll('%', '_');
}

export function pagesForSection(pages: readonly Selida[], section: Enotita | null): Selida[] {
  if (section === null || section.piges.length === 0) return [...pages];
  // Ένωση ΟΛΩΝ των διαστημάτων ανά arxeio_id (όχι επικάλυψη του προηγούμενου διαστήματος - D06).
  const rangesByFile = new Map<string, Array<{ readonly apo: number; readonly eos: number }>>();
  for (const source of section.piges) {
    const existing = rangesByFile.get(source.arxeio_id);
    if (existing) {
      existing.push({ apo: source.apo, eos: source.eos });
    } else {
      rangesByFile.set(source.arxeio_id, [{ apo: source.apo, eos: source.eos }]);
    }
  }
  return pages.filter((page) => {
    const ranges = rangesByFile.get(page.arxeio_id);
    if (!ranges) return false;
    return ranges.some((range) => page.arithmos >= range.apo && page.arithmos <= range.eos);
  });
}

/**
 * Φιλτράρει τις παραπομπές της απάντησης του Tutor ώστε να παραμένουν ΜΟΝΟ όσες
 * αντιστοιχούν σε (arxeio_id, σελίδα) που πράγματι στάλθηκαν στο `courseText` (D06).
 */
export function epikyrose_parapompes_tutor(apantisi: string, courseText: string): string {
  const epitrepomenes = new Set<string>();
  const ctxRegex = new RegExp(REGEX_PARAPOMPIS_TUTOR);
  let match: RegExpExecArray | null;
  while ((match = ctxRegex.exec(courseText)) !== null) {
    const arxeioId = match[1]?.trim() ?? '';
    const selida = Number(match[2]);
    if (arxeioId && Number.isFinite(selida)) {
      epitrepomenes.add(`${arxeioId}:${selida}`);
    }
  }

  let afairesan = false;
  const katharismeno = apantisi.replace(
    new RegExp(REGEX_PARAPOMPIS_TUTOR),
    (olokliro, rawId: string, rawApo: string, rawEos?: string) => {
      const id = rawId.trim();
      const apo = Number(rawApo);
      const eos = rawEos !== undefined ? Number(rawEos) : apo;
      if (!Number.isFinite(apo) || !Number.isFinite(eos) || eos < apo || eos - apo > 200) {
        afairesan = true;
        return '';
      }
      for (let sel = apo; sel <= eos; sel += 1) {
        if (!epitrepomenes.has(`${id}:${sel}`)) {
          afairesan = true;
          return '';
        }
      }
      return olokliro;
    },
  );
  if (!afairesan) return apantisi;
  return katharismeno
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

export async function loadCourseContext(
  periballon: Periballon,
  course: Mathima,
  sectionId: string,
  profilId?: string,
): Promise<TutorCourseContext> {
  const chartState = await fortose_xartis_apo_apothiki(periballon.apothiki, course.kodikos, profilId);
  const chart = chartState.katastasi === 'etimo' ? chartState.dedomena : null;
  const section = chart?.enotites.find((entry) => entry.id === sectionId) ?? null;
  const directory = diadromi_sto_profil(`${course.kodikos}/.spoudes/keimeno`, profilId);
  const indexPath = diadromi_sto_profil(`${course.kodikos}/.spoudes/eurethrio-arxeion.json`, profilId);

  // Αν υπάρχει τρέχον eurethrio-arxeion.json, φορτώνουμε ΑΠΟΚΛΕΙΣΤΙΚΑ τα ενεργά αρχεία του
  // (αποκλείοντας ορφανά keimeno/*.json από διαγραμμένα/μετονομασμένα αρχεία - D06).
  let candidatePaths: string[] = [];
  const rawIndex = await periballon.apothiki.diavase_keimeno(indexPath);
  if (rawIndex.ok) {
    try {
      const parsedIndex: unknown = JSON.parse(rawIndex.timi);
      if (Array.isArray(parsedIndex)) {
        const activeIds = parsedIndex
          .filter((item): item is { id: string } =>
            typeof item === 'object' && item !== null && 'id' in item && typeof item.id === 'string' && item.id.trim().length > 0)
          .map((item) => item.id.trim());
        candidatePaths = [...new Set(activeIds)].sort().map((id) => `${directory}/${id}.json`);
      }
    } catch {
      candidatePaths = [];
    }
  } else {
    // Χωρίς eurethrio-arxeion.json, δεν φορτώνουμε ορφανά keimeno/*.json (D06).
    return { course, section, pages: [], promptContext: '' };
  }

  const pages: Selida[] = [];
  for (const path of candidatePaths) {
    const loaded = await periballon.apothiki.diavase_keimeno(path);
    if (!loaded.ok) continue;
    try {
      const parsed: unknown = JSON.parse(loaded.timi);
      if (Array.isArray(parsed)) {
        for (const page of parsed) {
          if (typeof page === 'object' && page !== null && 'keimeno' in page &&
              'arithmos' in page && 'arxeio_id' in page && typeof page.keimeno === 'string' &&
              typeof page.arithmos === 'number' && typeof page.arxeio_id === 'string' &&
              page.keimeno.trim().length > 0) {
            pages.push(page as Selida);
          }
        }
      }
    } catch (sfalma) {
      katagrapse_tilemetria('warn', 'Apotyxia parsing exaxthimenou keimenou selidon tutor', {
        path,
        sfalma: sfalma instanceof Error ? sfalma.message : String(sfalma),
      });
      // One damaged extraction is skipped; no content is invented to replace it.
    }
  }
  const selectedPages = pagesForSection(pages, section);
  let length = 0;
  const citations: string[] = [];
  for (const page of selectedPages) {
    const text = page.keimeno.trim();
    if (!text) continue;
    const citation = `[[${page.arxeio_id}: σ. ${page.arithmos}]]`;
    const entry = `${citation}\n${text}`;
    if (length + entry.length > MAX_CONTEXT_CHARACTERS) break;
    citations.push(entry);
    length += entry.length;
  }
  return { course, section, pages: selectedPages, promptContext: citations.join('\n\n') };
}

export function xairetisma_tutor(section: Enotita | null, courseCode?: string): GrammiImerrologiou {
  const title = section === null ? 'το υλικό του μαθήματος' : `την ενότητα «${section.titlos}»`;
  const course = courseCode ? ` ${courseCode}` : '';
  return { rolos: 'tutor', keimeno: `Γεια σου. Συζητάμε για${course} και ${title}. ${GREETING}` };
}

/** Runs a real provider against locally extracted course pages; no sample answer or fallback exists. */
export async function apantisi_me_llm_i_topika(
  question: string,
  periballon: Periballon,
  courseCode: string,
  section: Enotita | null,
  history: readonly GrammiImerrologiou[],
  courseText: string,
): Promise<{ readonly keimeno: string }> {
  if (courseText.trim() === '') return { keimeno: APANTISI_YPARXEIS_STO_YLIKO };
  const output = await periballon.llm.parage_keimeno({
    systima: [
      `Είσαι tutor για το μάθημα ${courseCode}${section ? `, ενότητα «${section.titlos}»` : ''}.`,
      'Χρησιμοποίησε αποκλειστικά τις αποσπάσεις πηγών που ακολουθούν.',
      'Μην επινοείς παραπομπές ή πληροφορίες. Κάθε τεκμηριωμένη απάντηση να παραπέμπει με την ακριβή ετικέτα πηγής.',
      `Αν η ερώτηση δεν τεκμηριώνεται στις αποσπάσεις, απάντησε ακριβώς: «${APANTISI_YPARXEIS_STO_YLIKO}».`,
      '',
      'Υλικό πηγών:',
      courseText,
    ].join('\n'),
    minimata: [
      ...history.slice(-MAX_HISTORY_MESSAGES).map((entry) => ({
        rolos: entry.rolos === 'tutor' ? ('montelo' as const) : ('xristis' as const),
        keimeno: entry.keimeno,
      })),
      { rolos: 'xristis', keimeno: question },
    ],
    ekdosi_prompt: 'tutor-course-material-v1',
    thermokrasia: 0.2,
  });
  if (!output.ok) throw new Error(output.sfalma.minima);
  const rawAnswer = output.timi.trim();
  if (!rawAnswer) return { keimeno: APANTISI_YPARXEIS_STO_YLIKO };
  const validated = epikyrose_parapompes_tutor(rawAnswer, courseText);
  return { keimeno: validated || APANTISI_YPARXEIS_STO_YLIKO };
}

type PendingQuestion = { readonly text: string };

export default function TutorChat() {
  const [searchParams] = useSearchParams();
  const sectionId = searchParams.get('enotita') ?? '';
  const periballon = xrisiPeriballontos();
  const { kodikosMathimatos, rytheseis, proodhos } = xrisiApothekisis();
  const [course, setCourse] = useState<Mathima | null>(null);
  const [courseContext, setCourseContext] = useState<TutorCourseContext | null>(null);
  const [history, setHistory] = useState<readonly GrammiImerrologiou[]>([]);
  const [extraMessages, setExtraMessages] = useState<readonly GrammiImerrologiou[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState<PendingQuestion | null>(null);
  const selectedModel = rytheseis.onomaMontelou || PROEPILOGI_GEMINI_MONTELO;
  const selectedProvider = entopise_paroxo_montelou(selectedModel, rytheseis.paroxosLlm);
  const selectedEndpoint = selectedProvider === 'gemini'
    ? GEMINI_ENDPOINT
    : (rytheseis.urlOllama || DEFAULT_OLLAMA_ENDPOINT);
  const profilId = rytheseis.energoProfilId ?? '';
  const geminiSelected = selectedProvider === 'gemini';
  const privacy = useCourseAiPrivacy(
    periballon.apothiki,
    course?.kodikos ?? '',
    course?.titlos ?? '',
    profilId,
  );
  const activeSection = courseContext?.section ?? null;
  const allMessages = useMemo(() => [...history, ...extraMessages], [history, extraMessages]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
      // Ακυρωμένη ή ανεπιβεβαίωτη ερώτηση δεν κλειδώνει ούτε μεταφέρεται στο επόμενο μάθημα.
      setSending(false);
      setPendingQuestion(null);
    };
  }, [kodikosMathimatos, sectionId, profilId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [allMessages, sending]);

  // Νέο υλικό ή χάρτης από άλλη καρτέλα: ξαναφορτώνει, εκτός αν ο φοιτητής βρίσκεται μέσα σε συζήτηση.
  const [ekdosiYlikou, setEkdosiYlikou] = useState(0);
  const teleftaiaProodhos = useRef(proodhos);
  const seSyzitisi = useRef(false);
  seSyzitisi.current =
    sending || pendingQuestion !== null || input.trim() !== '' || extraMessages.some((m) => m.rolos === 'xristis');
  useEffect(() => {
    if (teleftaiaProodhos.current === proodhos) return;
    teleftaiaProodhos.current = proodhos;
    if (!seSyzitisi.current) setEkdosiYlikou((palia) => palia + 1);
  }, [proodhos]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCourseContext(null);
    setHistory([]);
    setExtraMessages([]);
    setError(null);
    void (async () => {
      const coursesState = await fortose_mathimata_apo_apothiki(periballon.apothiki, profilId || undefined);
      const courses = coursesState.katastasi === 'etimo' ? coursesState.dedomena : [];
      const selected = courses.find((entry) => entry.kodikos === kodikosMathimatos) ?? null;
      if (!active) return;
      setCourse(selected);
      if (selected === null) {
        setLoading(false);
        return;
      }
      const context = await loadCourseContext(periballon, selected, sectionId, profilId || undefined);
      const threadId = safeCourseSegment(sectionId || 'genika');
      const savedHistory = await fortose_synomilia_apo_apothiki(
        periballon.apothiki,
        selected.kodikos,
        threadId,
        profilId || undefined,
      );
      if (!active) return;
      setCourseContext(context);
      setHistory(savedHistory);
      if (savedHistory.length === 0) setExtraMessages([xairetisma_tutor(context.section, selected.kodikos)]);
      setLoading(false);
    })().catch((reason: unknown) => {
      if (active) {
        setError(reason instanceof Error ? reason.message : 'Δεν φορτώθηκε το τοπικό υλικό.');
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [periballon, kodikosMathimatos, sectionId, profilId, ekdosiYlikou]);

  async function persistConversation(messages: readonly GrammiImerrologiou[]): Promise<void> {
    if (course === null) return;
    const threadId = safeCourseSegment(sectionId || 'genika');
    const path = diadromi_synomilias(course.kodikos, threadId, profilId || undefined);
    const serialized = `${messages.map((message) => JSON.stringify(message)).join('\n')}\n`;
    const saved = await periballon.apothiki.grapse_keimeno(path, serialized);
    if (!saved.ok) throw new Error(saved.sfalma.minima);
  }

  function requestGeneration(questionText: string): void {
    const question = questionText.trim();
    if (sending || question === '') return;
    if (course === null || courseContext === null) {
      setError('Επίλεξε πρώτα μάθημα.');
      return;
    }
    if (courseContext.promptContext === '') {
      setError('Δεν υπάρχει εξαγμένο κείμενο για αυτό το μάθημα. Συγχρόνισε τα αρχεία πριν χρησιμοποιήσεις τον Tutor.');
      return;
    }
    if (geminiSelected && (privacy.loading || !privacy.optIn)) {
      setError('Ενεργοποίησε πρώτα το Gemini για αυτό το μάθημα.');
      return;
    }
    setError(null);
    if (geminiSelected) {
      void generateAnswer(question);
    } else {
      setPendingQuestion({ text: question });
    }
  }

  async function generateAnswer(question: string): Promise<void> {
    if (course === null || courseContext === null) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setSending(true);
    setError(null);
    try {
      const guardedPeriballon: Periballon = {
        ...periballon,
        llm: createAuthorizedCourseLlm(
          periballon.llm,
          selectedModel,
          'Tutor με βάση το τοπικό υλικό του μαθήματος',
          privacy.authorizeGeneration,
          selectedProvider,
          {
            apothiki: periballon.apothiki,
            profilId,
            courseCode: course.kodikos,
            endpoint: selectedEndpoint,
            signal: controller.signal,
          },
        ),
      };
      const answer = await apantisi_me_llm_i_topika(
        question,
        guardedPeriballon,
        course.kodikos,
        activeSection,
        allMessages,
        courseContext.promptContext,
      );
      if (controller.signal.aborted) return;
      const pair = [
        ...allMessages,
        { rolos: 'xristis' as const, keimeno: question },
        { rolos: 'tutor' as const, keimeno: answer.keimeno },
      ];
      await persistConversation(pair);
      if (controller.signal.aborted) return;
      setHistory(pair);
      setExtraMessages([]);
      setInput('');
      setPendingQuestion(null);
    } catch (reason) {
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : 'Η δημιουργία απάντησης απέτυχε.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setSending(false);
      }
    }
  }

  async function confirmGeneration(): Promise<void> {
    if (pendingQuestion === null) return;
    await generateAnswer(pendingQuestion.text);
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    requestGeneration(input);
  }

  const sectionLabel = activeSection?.titlos ?? (sectionId || 'όλο το μάθημα');

  return (
    <div className="episkefsi tutor-ekran-periektis" data-testid="tutor-ekran">
      <ProskelesioOmonimas
        titlos="Tutor"
        ypokeimeno={course ? `${course.kodikos} · ${course.titlos}` : 'Επίλεξε μάθημα για να ξεκινήσεις'}
        akseis={course ? <Pilegma keimeno={`Υλικό: ${sectionLabel}`} entono /> : undefined}
      />
      {course === null && !loading && (
        <Karta titlos="Δεν έχει επιλεγεί μάθημα" ypokeimeno="Επίλεξε ή συγχρόνισε μάθημα πριν ανοίξεις τον Tutor." stoixeia={<Link to="/mathimata">Άνοιγμα μαθημάτων →</Link>} />
      )}
      {course !== null && (
        <>
          <Karta
            titlos="Χρήση Google Gemini"
            ypokeimeno="Η συναίνεση αποθηκεύεται χωριστά για κάθε μάθημα. Πριν από κάθε αποστολή εμφανίζεται το ακριβές prompt."
            stoixeia={
              <label className="odoni-xeiris">
                <input
                  type="checkbox"
                  checked={privacy.optIn}
                  disabled={privacy.loading || privacy.saving}
                  onChange={(event) => void privacy.setOptIn(event.target.checked).catch((sfalma) => {
                    katagrapse_tilemetria('warn', 'Apotyxia allagis optIn privacy sto tutor', {
                      sfalma: sfalma instanceof Error ? sfalma.message : String(sfalma),
                    });
                  })}
                />
                Επιτρέπω στο Gemini να λάβει το απόσπασμα υλικού και το ιστορικό αυτού του μαθήματος.
              </label>
            }
          />
          <p role="status" className="karta-ypokeimeno">
            {courseContext === null ? 'Φόρτωση τοπικού υλικού…' : courseContext.promptContext
              ? `${courseContext.pages.length} σελίδες από τοπικά αποθηκευμένα αρχεία είναι διαθέσιμες.`
              : 'Δεν βρέθηκε εξαγμένο κείμενο. Συγχρόνισε και εξήγαγε αρχεία του μαθήματος.'}
          </p>
          <div className="imerologia" data-testid="tutor-imerologia" aria-live="polite">
            {allMessages.map((message, index) => (
              <div
                key={`${index}-${message.rolos}`}
                className={message.rolos === 'xristis' ? 'imerologia-gramma imerologia-bolakia' : 'imerologia-gramma imerologia-apantisi'}
              >
                {message.rolos === 'tutor'
                  ? apodhosi_keimenou_me_parapompes(message.keimeno)
                  : message.keimeno}
              </div>
            ))}
            <div ref={messagesEndRef} aria-hidden="true" />
          </div>
          {sending && <div className="katastasi-periohos"><IonSpinner name="crescent" /><p className="katastasi-ypokeimeno">Δημιουργία απάντησης…</p></div>}
          <div className="tutor-draseis-mpara" role="toolbar" aria-label="Ενέργειες tutor">
            {DRASEIS_TUTOR.map((action) => (
              <button key={action.titlos} type="button" className="pilegma tutor-drasis-koumpi" disabled={sending || courseContext?.promptContext === '' || (geminiSelected && (privacy.loading || !privacy.optIn))} onClick={() => requestGeneration(action.prompt)}>
                {action.titlos}
              </button>
            ))}
          </div>
          <form className="imerologia-paixidi" data-testid="tutor-paixidi" onSubmit={submit}>
            <input
              className="imerologia-paixidi-gramma"
              value={input}
              placeholder="Ρώτησε για το υλικό του μαθήματος…"
              aria-label="Ερώτηση για τον tutor"
              disabled={sending || courseContext?.promptContext === ''}
              onChange={(event) => setInput(event.target.value)}
            />
            <IonButton type="submit" size="small" disabled={sending || input.trim() === '' || courseContext?.promptContext === ''} data-testid="tutor-apomilosi">
              Αποστολή
            </IonButton>
          </form>
        </>
      )}
      {loading && <div role="status" className="katastasi-periohos"><IonSpinner name="crescent" /><p>Φόρτωση τοπικών δεδομένων…</p></div>}
      {error !== null && <p role="alert" className="karta-ypokeimeno">{error}</p>}
      {privacy.error !== null && <p role="alert" className="karta-ypokeimeno">{privacy.error}</p>}
      {pendingQuestion !== null && (
        <div role="alertdialog" aria-modal="true" aria-labelledby="tutor-confirm-title" className="karta tutor-confirmation">
          <h2 id="tutor-confirm-title">Επιβεβαίωση δημιουργίας</h2>
          <p>Η ερώτηση και το σχετικό απόσπασμα θα επεξεργαστούν τοπικά από το {selectedModel} στον ίδιο υπολογιστή.</p>
          <p><strong>Ερώτηση:</strong> {pendingQuestion.text}</p>
          <div className="odoni-xeiris">
            <IonButton type="button" fill="outline" disabled={sending} onClick={() => setPendingQuestion(null)}>Ακύρωση</IonButton>
            <IonButton type="button" disabled={sending} onClick={() => void confirmGeneration()}>
              {sending ? 'Δημιουργία…' : 'Επιβεβαίωση τοπικής δημιουργίας'}
            </IonButton>
          </div>
        </div>
      )}
      {privacy.dialog}
    </div>
  );
}
