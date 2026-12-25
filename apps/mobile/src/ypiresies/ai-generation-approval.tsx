import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ApothikiPyli } from '@dps/core';
import { read_course_gemini_opt_in, write_course_gemini_opt_in } from './ai-policy.js';
import type { IdParoxouAi } from './ai-providers.js';
import { GEMINI_ENDPOINT } from '../vault/runtime.js';
import './ai-generation-approval.css';

interface PendingGeneration {
  readonly id: number;
  readonly profilId: string;
  readonly courseCode: string;
  readonly courseTitle: string;
  readonly provider: IdParoxouAi;
  readonly model: string;
  readonly endpoint: string;
  readonly purpose: string;
  readonly prompt: string;
}

export interface GeminiGenerationRequest {
  readonly model: string;
  readonly provider?: IdParoxouAi;
  readonly endpoint?: string;
  readonly profilId?: string;
  readonly courseCode?: string;
  readonly purpose: string;
  /** Exact system and user content that is about to be sent to the provider. */
  readonly prompt: string;
}

export interface CourseAiPrivacy {
  readonly optIn: boolean;
  readonly loading: boolean;
  readonly saving: boolean;
  readonly error: string | null;
  readonly setOptIn: (enabled: boolean) => Promise<void>;
  readonly authorizeGeneration: (request: GeminiGenerationRequest) => Promise<boolean>;
  readonly decide: (approved: boolean) => void;
  readonly cancelAll: () => void;
  readonly dialog: ReactNode;
}

/** Per-course (and per-profile) Gemini opt-in plus a queued confirmation for every uncached generation. */
export function useCourseAiPrivacy(
  storage: ApothikiPyli,
  courseCode: string,
  courseTitle: string,
  profilId: string = '',
): CourseAiPrivacy {
  const [optIn, setOptInState] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<readonly PendingGeneration[]>([]);
  const nextId = useRef(0);
  const scopeKey = `${profilId}::${courseCode}`;
  const optInRef = useRef<{ scopeKey: string; enabled: boolean }>({ scopeKey: '', enabled: false });
  const resolvers = useRef(new Map<number, (approved: boolean) => void>());

  const cancelAll = useCallback((): void => {
    for (const resolve of resolvers.current.values()) resolve(false);
    resolvers.current.clear();
    setPending([]);
  }, []);

  useEffect(() => {
    let active = true;
    optInRef.current = { scopeKey, enabled: false };
    setOptInState(false);
    setLoadedKey(null);
    setLoading(Boolean(courseCode));
    setError(null);
    // Καθαρισμός οποιασδήποτε εκκρεμούς ουράς από προηγούμενο μάθημα/προφίλ
    cancelAll();
    if (!courseCode) {
      setLoadedKey(scopeKey);
      setLoading(false);
      return () => { active = false; };
    }
    void read_course_gemini_opt_in(storage, courseCode, profilId || undefined).then((enabled) => {
      if (active) {
        optInRef.current = { scopeKey, enabled };
        setOptInState(enabled);
        setLoadedKey(scopeKey);
      }
    }).catch((reason: unknown) => {
      if (active) {
        setError(reason instanceof Error ? reason.message : 'Δεν φορτώθηκε η επιλογή Gemini.');
        setLoadedKey(scopeKey);
      }
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
      cancelAll();
    };
  }, [storage, courseCode, profilId, scopeKey, cancelAll]);

  useEffect(() => () => {
    for (const resolve of resolvers.current.values()) resolve(false);
    resolvers.current.clear();
  }, []);

  const setOptIn = useCallback(async (enabled: boolean): Promise<void> => {
    if (!courseCode) return;
    setSaving(true);
    setError(null);
    try {
      await write_course_gemini_opt_in(storage, courseCode, enabled, profilId || undefined);
      if (optInRef.current.scopeKey === scopeKey) {
        optInRef.current = { scopeKey, enabled };
        setOptInState(enabled);
      }
      if (!enabled) {
        cancelAll();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Δεν αποθηκεύτηκε η επιλογή Gemini.');
      throw reason;
    } finally {
      setSaving(false);
    }
  }, [storage, courseCode, profilId, scopeKey, cancelAll]);

  const authorizeGeneration = useCallback((request: GeminiGenerationRequest): Promise<boolean> => {
    const resolvedProvider: IdParoxouAi = request.provider ??
      (request.model.toLowerCase().startsWith('gemini-') ? 'gemini' : 'ollama');
    if (resolvedProvider !== 'gemini') return Promise.resolve(true);
    if (optInRef.current.scopeKey !== scopeKey || !optInRef.current.enabled) {
      setError('Για Gemini χρειάζεται ρητή συναίνεση για αυτό το μάθημα.');
      return Promise.resolve(false);
    }
    if (request.courseCode !== undefined && request.courseCode !== courseCode) {
      setError('Το αίτημα αφορά διαφορετικό μάθημα από το ενεργό.');
      return Promise.resolve(false);
    }
    if (request.profilId !== undefined && request.profilId !== profilId) {
      setError('Το αίτημα αφορά διαφορετικό προφίλ από το ενεργό.');
      return Promise.resolve(false);
    }
    const id = ++nextId.current;
    const item: PendingGeneration = Object.freeze({
      id,
      profilId,
      courseCode,
      courseTitle,
      provider: resolvedProvider,
      model: request.model,
      endpoint: request.endpoint ?? GEMINI_ENDPOINT,
      purpose: request.purpose,
      prompt: request.prompt,
    });
    return new Promise((resolve) => {
      resolvers.current.set(id, resolve);
      setPending((queue) => [...queue, item]);
    });
  }, [courseCode, courseTitle, profilId, scopeKey]);

  function decide(approved: boolean): void {
    const current = pending[0];
    if (current === undefined) return;
    const resolve = resolvers.current.get(current.id);
    resolvers.current.delete(current.id);
    setPending((queue) => queue.slice(1));

    const currentScope = `${current.profilId}::${current.courseCode}`;
    const stillApproved = approved && optInRef.current.scopeKey === currentScope && optInRef.current.enabled;
    if (!stillApproved) {
      resolve?.(false);
      if (approved) setError('Η συναίνεση Gemini απενεργοποιήθηκε πριν την αποστολή.');
      return;
    }

    // Επαλήθευση στο vault πριν την οριστική έγκριση (προστασία από ανάκληση σε άλλη καρτέλα)
    void read_course_gemini_opt_in(storage, current.courseCode, current.profilId || undefined)
      .then((persistedOptIn) => {
        if (persistedOptIn && optInRef.current.scopeKey === currentScope && optInRef.current.enabled) {
          resolve?.(true);
        } else {
          setOptInState(false);
          optInRef.current = { scopeKey: currentScope, enabled: false };
          setError('Η συναίνεση Gemini ανακλήθηκε πριν την αποστολή.');
          resolve?.(false);
        }
      })
      .catch(() => {
        setError('Δεν ήταν δυνατή η επαλήθευση της συναίνεσης Gemini.');
        resolve?.(false);
      });
  }

  const current =
    pending[0]?.courseCode === courseCode && pending[0]?.profilId === profilId
      ? pending[0]
      : undefined;
  const dialog = current ? (
    <div className="ai-confirmation-overlay">
      <section role="alertdialog" aria-modal="true" aria-labelledby="ai-confirmation-title" className="ai-confirmation-dialog">
        <h2 id="ai-confirmation-title">Επιβεβαίωση αποστολής στο Gemini</h2>
        <p>
          Θα σταλεί στην Google μέσω {current.provider} ({current.model} · {current.endpoint}) το παρακάτω περιεχόμενο για το μάθημα «{current.courseTitle || current.courseCode}»
          {current.profilId ? ` (προφίλ: ${current.profilId})` : ''}, για: {current.purpose}.
        </p>
        <div className="ai-confirmation-content"><pre>{current.prompt}</pre></div>
        <div className="odoni-xeiris">
          <button type="button" className="pilegma" onClick={() => decide(false)}>Ακύρωση</button>
          <button type="button" className="pilegma pilegma-entono" onClick={() => decide(true)}>Επιβεβαίωση και αποστολή</button>
        </div>
        {pending.length > 1 && <p role="status">Υπάρχουν ακόμη {pending.length - 1} επιβεβαιώσεις σε αναμονή.</p>}
      </section>
    </div>
  ) : null;

  return {
    optIn: Boolean(courseCode) && loadedKey === scopeKey && optIn,
    loading: Boolean(courseCode) && (loading || loadedKey !== scopeKey),
    saving,
    error,
    setOptIn,
    authorizeGeneration,
    decide,
    cancelAll,
    dialog,
  };
}
