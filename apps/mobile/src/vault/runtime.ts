import { Capacitor } from '@capacitor/core';
import type {
  ApothikiPyli,
  Apotelesma,
  HttpPyli,
  LlmAitimaJson,
  LlmAitimaKeimenou,
  LlmPyli,
  MystikaPyli,
} from '@dps/core';
import { apotyxia, ok } from '@dps/core';
import {
  CapacitorApothiki,
  CapacitorHttpPyli,
  CapacitorMystikaPyli,
} from '@dps/adapters-capacitor';
import type { Periballon } from '../periballon/periballon.js';
import { ftiaxe_periballon } from '../periballon/periballon.js';
import { KatagrafiMnimis } from '../periballon/katagrafi-mnimis.js';
import { katagrapse_tilemetria } from '../tilemetria/tilemetria.js';
import { IndexedDbApothiki } from './indexeddb-apothiki.js';
import { BrowserHttpPyli } from './browser-http.js';
import { ApothikiMystikaPyli, EncryptedMystikaPyli } from './vault.js';
import type { VaultSession } from './vault.js';
import { migrateGeminiModel, PROEPILOGI_GEMINI_MONTELO } from '../ypiresies/ai-models.js';
import { entopise_paroxo_montelou, type IdParoxouAi } from '../ypiresies/ai-providers.js';

export const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com';
export const DEFAULT_OLLAMA_ENDPOINT = 'http://localhost:11434';

export interface ValidatedAiConfig {
  readonly provider: IdParoxouAi;
  readonly model: string;
  readonly endpoint: string;
}

function isLoopbackPage(): boolean {
  if (typeof location === 'undefined') return false;
  return ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
}

function unsupportedLlm(model: string, message: string, provider?: IdParoxouAi): LlmPyli {
  return {
    montelo: model,
    ...(provider !== undefined ? { paroxos: provider } : {}),
    async parage_json<T>(_request: LlmAitimaJson<T>) {
      return apotyxia('MI_YPOSTIRIZOMENO', message);
    },
    async parage_keimeno(_request: LlmAitimaKeimenou) {
      return apotyxia('MI_YPOSTIRIZOMENO', message);
    },
  };
}

function invalidSettingsLlm(message: string): LlmPyli {
  return {
    montelo: '',
    async parage_json<T>(_request: LlmAitimaJson<T>) {
      return apotyxia('MI_EGKYRO_SXIMA', message);
    },
    async parage_keimeno(_request: LlmAitimaKeimenou) {
      return apotyxia('MI_EGKYRO_SXIMA', message);
    },
  };
}

/**
 * Διαβάζει και επικυρώνει αυστηρά τις αποθηκευμένες ρυθμίσεις AI από το vault.
 * ΔΕΝ κάνει ποτέ σιωπηλό fallback σε cloud Gemini όταν λείπουν ή είναι κατεστραμμένες.
 */
export async function readValidatedAiConfig(
  apothiki: ApothikiPyli,
): Promise<Apotelesma<ValidatedAiConfig>> {
  const saved = await apothiki.diavase_keimeno('rythmiseis.json');
  if (!saved.ok) {
    return apotyxia(
      'MI_EGKYRO_SXIMA',
      'Δεν βρέθηκαν αποθηκευμένες ρυθμίσεις AI. Επίλεξε ρητά πάροχο AI από τις Ρυθμίσεις (χωρίς αυτόματο fallback σε cloud).',
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(saved.timi);
  } catch {
    return apotyxia(
      'MI_EGKYRO_SXIMA',
      'Οι αποθηκευμένες ρυθμίσεις AI είναι αλλοιωμένες. Η αποστολή ακυρώθηκε χωρίς fallback σε cloud.',
    );
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return apotyxia(
      'MI_EGKYRO_SXIMA',
      'Οι αποθηκευμένες ρυθμίσεις AI δεν έχουν έγκυρη μορφή. Η αποστολή ακυρώθηκε.',
    );
  }
  const record = parsed as { onomaMontelou?: unknown; paroxosLlm?: unknown; urlOllama?: unknown };
  const rawModel = typeof record.onomaMontelou === 'string' ? record.onomaMontelou.trim() : '';
  if (!rawModel && record.paroxosLlm !== 'gemini' && record.paroxosLlm !== 'ollama') {
    return apotyxia(
      'MI_EGKYRO_SXIMA',
      'Δεν έχει επιλεγεί πάροχος ή μοντέλο AI στις ρυθμίσεις. Η αποστολή ακυρώθηκε.',
    );
  }
  if (!rawModel && record.paroxosLlm === 'ollama') {
    return apotyxia(
      'MI_EGKYRO_SXIMA',
      'Δεν έχει οριστεί τοπικό μοντέλο Ollama στις ρυθμίσεις. Η αποστολή ακυρώθηκε.',
    );
  }
  const model = rawModel ? migrateGeminiModel(rawModel) : PROEPILOGI_GEMINI_MONTELO;
  const provider = entopise_paroxo_montelou(model, record.paroxosLlm);
  const rawOllamaUrl = typeof record.urlOllama === 'string' && record.urlOllama.trim()
    ? record.urlOllama.trim().replace(/\/+$/, '')
    : DEFAULT_OLLAMA_ENDPOINT;
  const endpoint = provider === 'gemini' ? GEMINI_ENDPOINT : rawOllamaUrl;
  return ok({ provider, model, endpoint });
}

type ValidatedLlmFactory = (config: ValidatedAiConfig) => Promise<LlmPyli>;
const validatedLlmFactories = new WeakMap<LlmPyli, ValidatedLlmFactory>();

/**
 * Επιστρέφει LLM δεσμευμένο στο ακριβές επικυρωμένο στιγμιότυπο (χωρίς εκ νέου ανάγνωση ρυθμίσεων / TOCTOU)
 * όταν ο πάροχος προέρχεται από το production runtime.
 */
export async function resolveBoundLlmProvider(
  provider: LlmPyli,
  config: ValidatedAiConfig,
): Promise<LlmPyli> {
  const factory = validatedLlmFactories.get(provider);
  if (factory !== undefined) {
    return factory(config);
  }
  return provider;
}

/** Ελέγχει αν ένας πάροχος LLM ανήκει στο production runtime (απαιτεί αυστηρό έλεγχο ρυθμίσεων). */
export function isProductionRuntimeLlm(provider: LlmPyli): boolean {
  return validatedLlmFactories.has(provider);
}

export interface DeviceStorage {
  readonly apothiki: ApothikiPyli;
  readonly mystika: MystikaPyli;
  readonly native: boolean;
}

/** Device-local raw storage. The vault wraps it before any application data is read or written. */
export function createDeviceStorage(): DeviceStorage {
  const native = Capacitor.isNativePlatform();
  if (native) {
    return {
      apothiki: new CapacitorApothiki('DPS.guide'),
      mystika: new CapacitorMystikaPyli(),
      native: true,
    };
  }
  const apothiki = new IndexedDbApothiki();
  return { apothiki, mystika: new ApothikiMystikaPyli(apothiki), native: false };
}

class ProductionKatagrafi extends KatagrafiMnimis {
  override pliroforia(minima: string, dedomena?: Record<string, unknown>): void {
    super.pliroforia(minima, dedomena);
    katagrapse_tilemetria('info', minima, dedomena);
  }

  override proeidopoiisi(minima: string, dedomena?: Record<string, unknown>): void {
    super.proeidopoiisi(minima, dedomena);
    katagrapse_tilemetria('warn', minima, dedomena);
  }

  override sfalma(minima: string, dedomena?: Record<string, unknown>): void {
    super.sfalma(minima, dedomena);
    katagrapse_tilemetria('error', minima, dedomena);
  }
}

/** Composes only real device adapters after the user unlocks the encrypted vault. */
export function createProductionPeriballon(
  device: DeviceStorage,
  session: VaultSession,
): Periballon {
  const apothiki = session.storage;
  const mystika = new EncryptedMystikaPyli(device.mystika, session.dataKey);
  const http: HttpPyli = device.native ? new CapacitorHttpPyli() : new BrowserHttpPyli();
  const rologi = { tora: () => new Date() };
  const katagrafi = new ProductionKatagrafi();
  let activeModel = PROEPILOGI_GEMINI_MONTELO;
  let activeProvider: IdParoxouAi | undefined;

  async function instantiateLlm(config: ValidatedAiConfig, activeHttp: HttpPyli): Promise<LlmPyli> {
    activeModel = config.model;
    activeProvider = config.provider;
    if (config.provider === 'gemini') {
      const { ftiaxe_gemini_llm } = await import('@dps/ai');
      return ftiaxe_gemini_llm(activeHttp, mystika, rologi, katagrafi, { montelo: config.model });
    }
    if (device.native) {
      return unsupportedLlm(config.model, 'Το Ollama υποστηρίζεται μόνο σε Windows/macOS στον ίδιο υπολογιστή.', 'ollama');
    }
    if (!isLoopbackPage()) {
      return unsupportedLlm(config.model, 'Για χρήση από κινητό επίλεξε Gemini ή απενεργοποίησε την AI. Το Ollama παραμένει μόνο στον ίδιο υπολογιστή.', 'ollama');
    }
    try {
      const { ftiaxe_ollama_llm } = await import('@dps/ai');
      return ftiaxe_ollama_llm(activeHttp, config.model, config.endpoint, katagrafi);
    } catch (reason) {
      return unsupportedLlm(config.model, reason instanceof Error ? reason.message : 'Η ρύθμιση Ollama δεν είναι έγκυρη.', 'ollama');
    }
  }

  async function chooseLlm(activeHttp: HttpPyli): Promise<LlmPyli> {
    const validated = await readValidatedAiConfig(apothiki);
    if (!validated.ok) {
      return invalidSettingsLlm(validated.sfalma.minima);
    }
    return instantiateLlm(validated.timi, activeHttp);
  }

  const makeLlm = (activeHttp: HttpPyli): LlmPyli => {
    const wrapped: LlmPyli = {
      get montelo() { return activeModel; },
      get paroxos() { return activeProvider; },
      async parage_json<T>(request: LlmAitimaJson<T>) {
        const provider = await chooseLlm(activeHttp);
        return provider.parage_json(request);
      },
      async parage_keimeno(request: LlmAitimaKeimenou) {
        const provider = await chooseLlm(activeHttp);
        return provider.parage_keimeno(request);
      },
    };
    validatedLlmFactories.set(wrapped, (config) => instantiateLlm(config, activeHttp));
    return wrapped;
  };

  const base = ftiaxe_periballon({ apothiki, mystika, http, llm: makeLlm(http), rologi, katagrafi });
  const origReplace = base.me_antikatastasi;
  return {
    ...base,
    me_antikatastasi(kleidi, timi) {
      const replaced = origReplace(kleidi, timi);
      if (kleidi === 'http') {
        return replaced.me_antikatastasi('llm', makeLlm(timi as HttpPyli));
      }
      return replaced;
    },
  };
}
