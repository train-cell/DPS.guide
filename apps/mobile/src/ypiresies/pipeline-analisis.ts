import type {
  ApothikiPyli,
  Apotelesma,
  EclassPyli,
  KatevasmaPyli,
  LlmAitimaJson,
  LlmAitimaKeimenou,
  LlmPyli,
} from '@dps/core';
import { apotyxia } from '@dps/core';
import { me_cache } from '@dps/ai';
import { odigos_mathimatos, trekse_analysi } from '@dps/pipeline';
import type { EisodosPipeline } from '@dps/pipeline';
import type { OdigosMeta, XartisMathimatos } from '@dps/core';
import type { Periballon } from '../periballon/periballon.js';
import { createLocalOcrPort } from './topiko-ocr.js';
import type { GeminiGenerationRequest } from './ai-generation-approval.js';
import { entopise_paroxo_montelou } from './ai-providers.js';
import type { IdParoxouAi } from './ai-providers.js';
import { read_course_gemini_opt_in } from './ai-policy.js';
import { diadromi_sto_profil, profil_riza } from './profil.js';
import { migrateGeminiModel } from './ai-models.js';
import {
  DEFAULT_OLLAMA_ENDPOINT,
  GEMINI_ENDPOINT,
  isProductionRuntimeLlm,
  readValidatedAiConfig,
  resolveBoundLlmProvider,
  type ValidatedAiConfig,
} from '../vault/runtime.js';

export type AuthorizeCourseGeneration = (request: GeminiGenerationRequest) => Promise<boolean>;

export interface AuthorizedLlmContext {
  readonly apothiki?: ApothikiPyli;
  readonly profilId?: string;
  readonly courseCode?: string;
  readonly endpoint?: string;
  readonly signal?: AbortSignal;
}

function promptForJson<T>(request: LlmAitimaJson<T>): string {
  return `SYSTEM\n${request.systima}\n\nUSER\n${request.xristis}`;
}

function promptForText(request: LlmAitimaKeimenou): string {
  return `SYSTEM\n${request.systima}\n\n${request.minimata.map(({ rolos, keimeno }) => `${rolos.toUpperCase()}\n${keimeno}`).join('\n\n')}`;
}

function normalizeEndpoint(provider: IdParoxouAi, endpoint?: string): string {
  if (endpoint && endpoint.trim()) return endpoint.trim().replace(/\/+$/, '');
  return provider === 'gemini' ? GEMINI_ENDPOINT : DEFAULT_OLLAMA_ENDPOINT;
}

/**
 * Δεσμεύει κάθε αίτημα LLM σε αμετάβλητο στιγμιότυπο (προφίλ, μάθημα, πάροχο, μοντέλο,
 * endpoint, σκοπό και πλήρες prompt) και επαληθεύει πριν και μετά την έγκριση ότι οι
 * αποθηκευμένες ρυθμίσεις και η συναίνεση δεν άλλαξαν.
 */
export function createAuthorizedCourseLlm(
  provider: LlmPyli,
  model: string,
  purpose: string,
  authorize: AuthorizeCourseGeneration,
  providerId: IdParoxouAi = entopise_paroxo_montelou(model),
  context: AuthorizedLlmContext = {},
): LlmPyli {
  const immutableModel = providerId === 'gemini' ? migrateGeminiModel(model.trim()) : model.trim();
  const immutableEndpoint = normalizeEndpoint(providerId, context.endpoint);
  const immutableProfilId = context.profilId ?? '';
  const immutableCourseCode = context.courseCode ?? '';

  async function verifyPersistedSettingsUnchanged(): Promise<Apotelesma<ValidatedAiConfig | null>> {
    if (context.apothiki === undefined) {
      if (isProductionRuntimeLlm(provider)) {
        return apotyxia(
          'AKYROTHIKE',
          'Λείπει το περιβάλλον αποθήκευσης για επαλήθευση ρυθμίσεων AI. Η αποστολή ακυρώθηκε.',
        );
      }
      return { ok: true, timi: null };
    }
    const validated = await readValidatedAiConfig(context.apothiki);
    if (!validated.ok) return validated;
    const current = validated.timi;
    if (
      current.provider !== providerId ||
      current.model !== immutableModel ||
      current.endpoint !== immutableEndpoint
    ) {
      return apotyxia(
        'AKYROTHIKE',
        'Οι ρυθμίσεις παρόχου AI άλλαξαν μετά την προβολή ή την έγκριση. Η αποστολή ακυρώθηκε για προστασία ιδιωτικότητας.',
      );
    }
    return { ok: true, timi: current };
  }

  async function permit(prompt: string, requestSignal?: AbortSignal): Promise<Apotelesma<LlmPyli>> {
    if (context.signal?.aborted || requestSignal?.aborted) {
      return apotyxia('AKYROTHIKE', 'Η αποστολή στο μοντέλο ακυρώθηκε.');
    }

    const beforeCheck = await verifyPersistedSettingsUnchanged();
    if (!beforeCheck.ok) return beforeCheck;
    let validatedConfig: ValidatedAiConfig | null = beforeCheck.timi;

    if (providerId === 'gemini') {
      if (context.apothiki !== undefined && immutableCourseCode !== '') {
        const optedIn = await read_course_gemini_opt_in(
          context.apothiki,
          immutableCourseCode,
          immutableProfilId || undefined,
        );
        if (!optedIn) {
          return apotyxia('AKYROTHIKE', 'Για αποστολή στο Gemini απαιτείται ενεργή συναίνεση για αυτό το μάθημα.');
        }
      }

      const immutableRequest: GeminiGenerationRequest = Object.freeze({
        model,
        provider: providerId,
        endpoint: immutableEndpoint,
        ...(immutableProfilId ? { profilId: immutableProfilId } : {}),
        ...(immutableCourseCode ? { courseCode: immutableCourseCode } : {}),
        purpose,
        prompt,
      });

      const approved = await authorize(immutableRequest);
      if (!approved) {
        return apotyxia('AKYROTHIKE', 'Η αποστολή στο μοντέλο ακυρώθηκε ή δεν εγκρίθηκε.');
      }

      if (context.signal?.aborted || requestSignal?.aborted) {
        return apotyxia('AKYROTHIKE', 'Η αποστολή στο μοντέλο ακυρώθηκε πριν τη μετάδοση.');
      }

      // Επαναληπτικός έλεγχος μετά την έγκριση (προστασία από ταυτόχρονη καρτέλα / ανάκληση)
      const afterCheck = await verifyPersistedSettingsUnchanged();
      if (!afterCheck.ok) return afterCheck;
      validatedConfig = afterCheck.timi;

      if (context.apothiki !== undefined && immutableCourseCode !== '') {
        const stillOptedIn = await read_course_gemini_opt_in(
          context.apothiki,
          immutableCourseCode,
          immutableProfilId || undefined,
        );
        if (!stillOptedIn) {
          return apotyxia('AKYROTHIKE', 'Η συναίνεση Gemini ανακλήθηκε πριν τη μετάδοση.');
        }
      }
    }

    // Εκτέλεση απευθείας πάνω στο δεσμευμένο επικυρωμένο στιγμιότυπο (χωρίς 3η ανάγνωση / TOCTOU).
    const boundProvider =
      validatedConfig !== null ? await resolveBoundLlmProvider(provider, validatedConfig) : provider;
    return { ok: true, timi: boundProvider };
  }

  return {
    montelo: model,
    paroxos: providerId,
    async parage_json<T>(request: LlmAitimaJson<T>) {
      const approved = await permit(promptForJson(request), request.simatodotis);
      if (!approved.ok) return approved;
      return approved.timi.parage_json(
        context.signal && request.simatodotis === undefined
          ? { ...request, simatodotis: context.signal }
          : request,
      );
    },
    async parage_keimeno(request: LlmAitimaKeimenou) {
      const approved = await permit(promptForText(request), request.simatodotis);
      if (!approved.ok) return approved;
      return approved.timi.parage_keimeno(
        context.signal && request.simatodotis === undefined
          ? { ...request, simatodotis: context.signal }
          : request,
      );
    },
  };
}

function unavailable<T>(message: string): Apotelesma<T> {
  return apotyxia('MI_YPOSTIRIZOMENO', message);
}

/** A pipeline limited to analysis of already-synced device-local files. */
export function createCourseAnalysisPipeline(
  periballon: Periballon,
  courseCode: string,
  model: string,
  authorize: AuthorizeCourseGeneration,
  providerId: IdParoxouAi = entopise_paroxo_montelou(model),
  options: { readonly profilId?: string; readonly endpoint?: string; readonly signal?: AbortSignal } = {},
): EisodosPipeline {
  const eclass: EclassPyli = {
    async syndesi() {
      return unavailable('Η ανάλυση δεν συνδέεται στο LMS. Συγχρόνισε πρώτα το μάθημα.');
    },
    async fere_mathimata() {
      return unavailable('Η ανάλυση δεν ανακτά μαθήματα από το LMS.');
    },
    async fere_dentro_arxeion() {
      return unavailable('Η ανάλυση δεν ανακτά αρχεία από το LMS.');
    },
  };
  const katevasma: KatevasmaPyli = {
    async katevase() {
      return unavailable('Η ανάλυση δεν κατεβάζει αρχεία. Συγχρόνισε πρώτα το μάθημα.');
    },
  };
  const guarded = createAuthorizedCourseLlm(
    periballon.llm,
    model,
    'ανάλυση και δημιουργία εκπαιδευτικού περιεχομένου',
    authorize,
    providerId,
    {
      apothiki: periballon.apothiki,
      courseCode,
      ...(options.profilId ? { profilId: options.profilId } : {}),
      ...(options.endpoint ? { endpoint: options.endpoint } : {}),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  const cacheDir = diadromi_sto_profil(`${courseCode}/.spoudes/cache/llm`, options.profilId);
  const llm = me_cache(guarded, periballon.apothiki, cacheDir);
  return {
    eclass,
    apothiki: periballon.apothiki,
    katevasma,
    ocr: createLocalOcrPort(),
    llm,
    mystika: periballon.mystika,
    rologi: periballon.rologi,
    katagrafi: periballon.katagrafi,
    riza: profil_riza(options.profilId),
  };
}

export async function generateCourseMap(
  periballon: Periballon,
  courseCode: string,
  model: string,
  authorize: AuthorizeCourseGeneration,
  providerId: IdParoxouAi = entopise_paroxo_montelou(model),
  options: { readonly profilId?: string; readonly endpoint?: string; readonly signal?: AbortSignal } = {},
): Promise<Apotelesma<XartisMathimatos>> {
  return trekse_analysi(
    createCourseAnalysisPipeline(periballon, courseCode, model, authorize, providerId, options),
    courseCode,
  );
}

export async function generateCourseGuide(
  periballon: Periballon,
  courseCode: string,
  sectionId: string,
  model: string,
  authorize: AuthorizeCourseGeneration,
  providerId: IdParoxouAi = entopise_paroxo_montelou(model),
  options: { readonly profilId?: string; readonly endpoint?: string; readonly signal?: AbortSignal } = {},
): Promise<Apotelesma<OdigosMeta>> {
  return odigos_mathimatos(
    createCourseAnalysisPipeline(periballon, courseCode, model, authorize, providerId, options),
    courseCode,
    sectionId,
  );
}
