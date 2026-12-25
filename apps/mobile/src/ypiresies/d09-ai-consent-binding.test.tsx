// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MathimaSchema, apotyxia, ok } from '@dps/core';
import type { HttpAitima, LlmPyli } from '@dps/core';
import { me_cache } from '@dps/ai';
import { NodeFsApothiki } from '../../../../packages/adapters-node/src/storage/fs-apothiki.js';
import { ApothikiMystikaPyli, EncryptedMystikaPyli, createVault } from '../vault/vault.js';
import { createProductionPeriballon, type DeviceStorage } from '../vault/runtime.js';
import { createAuthorizedCourseLlm } from './pipeline-analisis.js';
import { useCourseAiPrivacy } from './ai-generation-approval.js';
import { write_course_gemini_opt_in } from './ai-policy.js';
import { DIALOMI_RYTHMISEON } from '../apothiki/apothiki-typoi.js';
import { proedapes_rytheseis } from '../apothiki/apothiki-ypiresies.js';

const tempDirs: string[] = [];

async function makeRealVaultRuntime() {
  const dir = mkdtempSync(join(tmpdir(), 'dps-d09-'));
  tempDirs.push(dir);
  const apothiki = new NodeFsApothiki(dir);
  const mystika = new ApothikiMystikaPyli(apothiki);
  const device: DeviceStorage = { apothiki, mystika, native: false };
  const { session } = await createVault(apothiki, 'master-pass-d09-test!');
  const periballon = createProductionPeriballon(device, session);
  const encryptedSecrets = new EncryptedMystikaPyli(mystika, session.dataKey);
  return { dir, device, session, periballon, encryptedSecrets };
}

afterEach(() => {
  cleanup();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D09 — αμετάβλητο αίτημα AI, αποτροπή cloud fallback, καθαρισμός ουράς και provider-scoped cache', () => {
  it('αλλαγή Ollama → Gemini μεταξύ render και send ακυρώνει το αίτημα χωρίς κλήση στο Gemini ή έλεγχο κλειδιού Gemini', async () => {
    const { periballon, session, encryptedSecrets } = await makeRealVaultRuntime();
    // Αρχικά ρυθμισμένο σε Ollama
    await session.storage.grapse_keimeno(
      DIALOMI_RYTHMISEON,
      JSON.stringify({ ...proedapes_rytheseis(), paroxosLlm: 'ollama', onomaMontelou: 'llama3.2', urlOllama: 'http://localhost:11434' }),
    );
    await encryptedSecrets.vale('llm_api_key', 'SYNTH_GEMINI_KEY_MUST_NOT_BE_USED');

    const networkCalls: HttpAitima[] = [];
    const observedPeriballon = periballon.me_antikatastasi('http', {
      aitima: async (req) => {
        networkCalls.push(req);
        return apotyxia('DIKTYO', 'must not be called');
      },
    });

    let approvalPromptCount = 0;
    const guarded = createAuthorizedCourseLlm(
      observedPeriballon.llm,
      'llama3.2',
      'δοκιμή Ollama',
      async () => {
        approvalPromptCount += 1;
        return false;
      },
      'ollama',
      {
        apothiki: session.storage,
        profilId: 'p_test',
        courseCode: 'CS101',
        endpoint: 'http://localhost:11434',
      },
    );

    // Ταυτόχρονη καρτέλα αλλάζει τη ρύθμιση σε Gemini ΠΡΙΝ την αποστολή
    await session.storage.grapse_keimeno(
      DIALOMI_RYTHMISEON,
      JSON.stringify({ ...proedapes_rytheseis(), paroxosLlm: 'gemini', onomaMontelou: 'gemini-2.5-flash' }),
    );

    const res = await guarded.parage_keimeno({
      systima: 'sys',
      minimata: [{ rolos: 'xristis', keimeno: 'μη στείλεις στο cloud' }],
      ekdosi_prompt: 'v1',
      thermokrasia: 0.1,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.sfalma.kodikos).toBe('AKYROTHIKE');
      expect(res.sfalma.minima).not.toMatch(/llm_api_key|κλειδί Gemini/i);
    }
    expect(approvalPromptCount).toBe(0);
    expect(networkCalls).toHaveLength(0);
  });

  it('κατεστραμμένο ή απόν rythmiseis.json ΔΕΝ κάνει fallback στο cloud Gemini', async () => {
    const { periballon, session, encryptedSecrets } = await makeRealVaultRuntime();
    await encryptedSecrets.vale('llm_api_key', 'SYNTH_GEMINI_KEY_NO_FALLBACK');
    await session.storage.grapse_keimeno(DIALOMI_RYTHMISEON, '{corrupt json!!!');

    const networkCalls: HttpAitima[] = [];
    const observed = periballon.me_antikatastasi('http', {
      aitima: async (req) => {
        networkCalls.push(req);
        return apotyxia('DIKTYO', 'must not call cloud');
      },
    });

    const res = await observed.llm.parage_keimeno({
      systima: 'sys',
      minimata: [{ rolos: 'xristis', keimeno: 'hello' }],
      ekdosi_prompt: 'v1',
      thermokrasia: 0.1,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.sfalma.kodikos).toBe('MI_EGKYRO_SXIMA');
    }
    expect(networkCalls).toHaveLength(0);
  });

  it('εναλλαγή Α → Β με ανοιχτό διάλογο έγκρισης ακυρώνει το Α και εμφανίζει κανονικά τον διάλογο του Β', async () => {
    const { session } = await makeRealVaultRuntime();
    await write_course_gemini_opt_in(session.storage, 'COURSE_A', true, 'p1');
    await write_course_gemini_opt_in(session.storage, 'COURSE_B', true, 'p1');

    let latestAuthorize: ((req: { model: string; provider: 'gemini'; purpose: string; prompt: string }) => Promise<boolean>) | null = null;

    function Harness({ courseCode }: { readonly courseCode: string }) {
      const privacy = useCourseAiPrivacy(session.storage, courseCode, `Τίτλος ${courseCode}`, 'p1');
      latestAuthorize = privacy.authorizeGeneration;
      return (
        <div>
          <span data-testid="optin-ready">{privacy.loading ? 'loading' : String(privacy.optIn)}</span>
          {privacy.dialog}
        </div>
      );
    }

    const { rerender } = render(<Harness courseCode="COURSE_A" />);
    await waitFor(() => expect(screen.getByTestId('optin-ready').textContent).toBe('true'));

    let promiseA!: Promise<boolean>;
    act(() => {
      promiseA = latestAuthorize!({
        model: 'gemini-2.5-flash',
        provider: 'gemini',
        purpose: 'χάρτης Α',
        prompt: 'PROMPT_FOR_A',
      });
    });
    await waitFor(() => expect(screen.getByRole('alertdialog')).toBeTruthy());
    expect(screen.getByRole('alertdialog').textContent).toContain('PROMPT_FOR_A');

    // Εναλλαγή στο μάθημα Β ενώ ο διάλογος του Α είναι ανοιχτός
    rerender(<Harness courseCode="COURSE_B" />);
    await expect(promiseA).resolves.toBe(false);
    await waitFor(() => expect(screen.getByTestId('optin-ready').textContent).toBe('true'));

    // Νέο αίτημα για το Β: ο διάλογος ΠΡΕΠΕΙ να εμφανιστεί αμέσως
    let promiseB!: Promise<boolean>;
    act(() => {
      promiseB = latestAuthorize!({
        model: 'gemini-2.5-flash',
        provider: 'gemini',
        purpose: 'χάρτης Β',
        prompt: 'PROMPT_FOR_B',
      });
    });
    await waitFor(() => expect(screen.getByRole('alertdialog')).toBeTruthy());
    expect(screen.getByRole('alertdialog').textContent).toContain('PROMPT_FOR_B');

    fireEvent.click(screen.getByRole('button', { name: 'Επιβεβαίωση και αποστολή' }));
    await expect(promiseB).resolves.toBe(true);
  });

  it('ίδιο custom model ID σε διαφορετικούς παρόχους (ollama vs gemini) δεν συγκρούεται στην cache', async () => {
    const { session } = await makeRealVaultRuntime();
    const calls: string[] = [];
    const ollamaLlm: LlmPyli = {
      montelo: 'custom-model-v1',
      paroxos: 'ollama',
      parage_json: async (req) => {
        calls.push('ollama');
        return ok(req.sxima.parse({ kodikos: 'OLLAMA', titlos: 'from-ollama', url: 'https://example.edu/1', epilegmeno: true }));
      },
      parage_keimeno: async () => {
        calls.push('ollama');
        return ok('text-from-ollama');
      },
    };
    const geminiLlm: LlmPyli = {
      montelo: 'custom-model-v1',
      paroxos: 'gemini',
      parage_json: async (req) => {
        calls.push('gemini');
        return ok(req.sxima.parse({ kodikos: 'GEMINI', titlos: 'from-gemini', url: 'https://example.edu/2', epilegmeno: true }));
      },
      parage_keimeno: async () => {
        calls.push('gemini');
        return ok('text-from-gemini');
      },
    };

    const cachedOllama = me_cache(ollamaLlm, session.storage, 'CS101/.spoudes/cache/llm');
    const cachedGemini = me_cache(geminiLlm, session.storage, 'CS101/.spoudes/cache/llm');
    const req = { systima: 's', xristis: 'u', sxima: MathimaSchema, ekdosi_prompt: '1', thermokrasia: 0 };

    const r1 = await cachedOllama.parage_json(req);
    const r2 = await cachedGemini.parage_json(req);

    expect(r1.ok && r1.timi.titlos).toBe('from-ollama');
    expect(r2.ok && r2.timi.titlos).toBe('from-gemini');
    expect(calls).toEqual(['ollama', 'gemini']);
  });

  it('ανάκληση opt-in από άλλη καρτέλα ενώ ο διάλογος είναι ανοιχτός μπλοκάρει την αποστολή ακόμη κι αν πατηθεί Επιβεβαίωση', async () => {
    const { session } = await makeRealVaultRuntime();
    await write_course_gemini_opt_in(session.storage, 'COURSE_X', true, 'p1');

    let latestAuthorize: ((req: { model: string; provider: 'gemini'; purpose: string; prompt: string }) => Promise<boolean>) | null = null;
    function Harness() {
      const privacy = useCourseAiPrivacy(session.storage, 'COURSE_X', 'Μάθημα X', 'p1');
      latestAuthorize = privacy.authorizeGeneration;
      return (
        <div>
          <span data-testid="optin-x">{privacy.loading ? 'loading' : String(privacy.optIn)}</span>
          {privacy.dialog}
        </div>
      );
    }

    render(<Harness />);
    await waitFor(() => expect(screen.getByTestId('optin-x').textContent).toBe('true'));

    let approvalPromise!: Promise<boolean>;
    act(() => {
      approvalPromise = latestAuthorize!({
        model: 'gemini-2.5-flash',
        provider: 'gemini',
        purpose: 'οδηγός X',
        prompt: 'PROMPT_X',
      });
    });
    await waitFor(() => expect(screen.getByRole('alertdialog')).toBeTruthy());

    // Άλλη καρτέλα ανακαλεί το opt-in στο vault
    await write_course_gemini_opt_in(session.storage, 'COURSE_X', false, 'p1');

    fireEvent.click(screen.getByRole('button', { name: 'Επιβεβαίωση και αποστολή' }));
    await expect(approvalPromise).resolves.toBe(false);
  });

  it('άρνηση διαλόγου δεν στέλνει τίποτα και επόμενο retry ζητά ξανά έγκριση', async () => {
    const { periballon, session } = await makeRealVaultRuntime();
    await session.storage.grapse_keimeno(
      DIALOMI_RYTHMISEON,
      JSON.stringify({ ...proedapes_rytheseis(), paroxosLlm: 'gemini', onomaMontelou: 'gemini-2.5-flash' }),
    );
    await write_course_gemini_opt_in(session.storage, 'CS202', true, 'p1');

    const networkCalls: HttpAitima[] = [];
    const observed = periballon.me_antikatastasi('http', {
      aitima: async (req) => {
        networkCalls.push(req);
        return apotyxia('DIKTYO', 'no live call');
      },
    });

    let promptsSeen = 0;
    let shouldApprove = false;
    const guarded = createAuthorizedCourseLlm(
      observed.llm,
      'gemini-2.5-flash',
      'δοκιμή retry',
      async () => {
        promptsSeen += 1;
        return shouldApprove;
      },
      'gemini',
      { apothiki: session.storage, profilId: 'p1', courseCode: 'CS202' },
    );

    // 1η προσπάθεια: άρνηση -> 0 κλήσεις δικτύου
    const denied = await guarded.parage_keimeno({
      systima: 'sys',
      minimata: [{ rolos: 'xristis', keimeno: 'q1' }],
      ekdosi_prompt: 'v1',
      thermokrasia: 0,
    });
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.sfalma.kodikos).toBe('AKYROTHIKE');
    expect(promptsSeen).toBe(1);
    expect(networkCalls).toHaveLength(0);

    // 2η προσπάθεια (retry): ζητά ξανά έγκριση, εγκρίνεται, σταματά καθαρά σε απουσία API key χωρίς network call
    shouldApprove = true;
    const retryMissingKey = await guarded.parage_keimeno({
      systima: 'sys',
      minimata: [{ rolos: 'xristis', keimeno: 'q1' }],
      ekdosi_prompt: 'v1',
      thermokrasia: 0,
    });
    expect(retryMissingKey.ok).toBe(false);
    if (!retryMissingKey.ok) expect(retryMissingKey.sfalma.kodikos).toBe('AUTH_APOTYXIA');
    expect(promptsSeen).toBe(2);
    expect(networkCalls).toHaveLength(0);
  });
});
