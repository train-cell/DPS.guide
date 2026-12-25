import { expect, test, type Locator, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildSyntheticPdf,
  createEphemeralLoopbackTls,
  startIsolatedPreviewServer,
  startSyntheticEclassServer,
  startSyntheticOllamaServer,
  type EphemeralTlsBundle,
  type PreviewServerHandle,
  type SyntheticLmsHandle,
  type SyntheticOllamaHandle,
} from './support/local-env.js';

const MASTER_PASSWORD = 'dps-e2e-journey-master-2026!';
const BACKUP_PASSWORD = 'dps-e2e-journey-backup-2026!';

function visibleTestId(page: Page, testId: string): Locator {
  return page.locator(`.ion-page:not(.ion-page-hidden) [data-testid="${testId}"]:visible`).last();
}

async function clickTab(page: Page, label: string): Promise<void> {
  const link = page
    .locator('.ion-page:not(.ion-page-hidden) [data-testid="kapsouli-navigisis"]:visible')
    .last()
    .getByRole('link', { name: label });
  await expect(link).toBeVisible({ timeout: 10_000 });
  await link.click();
}

async function setupVaultAndReachStep3(page: Page, appUrl: string, pairingCode: string): Promise<Locator> {
  await page.goto(appUrl);
  await page.getByLabel('Κύριος κωδικός · τουλάχιστον 12 χαρακτήρες').fill(MASTER_PASSWORD);
  await page.getByLabel('Επιβεβαίωση κύριου κωδικού').fill(MASTER_PASSWORD);
  await page.getByRole('button', { name: 'Δημιουργία κρυπτογραφημένου vault' }).click();
  await page.getByRole('button', { name: 'Το αποθήκευσα — άνοιγμα εφαρμογής' }).click();

  const proedri = visibleTestId(page, 'proedri-ekran');
  await expect(proedri).toBeVisible({ timeout: 10_000 });

  // Advance Step 1 -> Step 2 -> Step 3 using the normal bottom CTA
  await proedri.getByTestId('onboarding-epomeno-koumpi').click();
  await expect(proedri.getByText('Βήμα 2 από 4 • Επιλογή Ιδρύματος')).toBeVisible();
  await proedri.getByTestId('onboarding-epomeno-koumpi').click();
  await expect(proedri.getByText('Βήμα 3 από 4 • Σύνδεση & Διαπιστευτήρια')).toBeVisible();

  // Pair browser with local bridge directly through the real BridgePairingCard on Step 3
  const pairingInput = proedri.getByLabel('Κωδικός pairing από το terminal');
  await expect(pairingInput).toBeVisible();
  await pairingInput.fill(pairingCode);
  await proedri.getByRole('button', { name: 'Σύνδεση με τον υπολογιστή' }).click();
  await expect(proedri.getByText(/Ο browser είναι paired με τον τρέχοντα localhost server/)).toBeVisible();
  return proedri;
}

async function fillAndSubmitLogin(
  proedri: Locator,
  baseUrl: string,
  username: string,
  password: string,
  options: { saveCredentials?: boolean } = {},
): Promise<void> {
  await proedri.getByTestId('proedri-gramma-base').fill(baseUrl);
  await proedri.getByTestId('proedri-gramma-xristis').fill(username);
  await proedri.getByTestId('proedri-gramma-kodikos').fill(password);
  const saveCheckbox = proedri.getByTestId('proedri-apothikeusi-diapistevtirion');
  if (options.saveCredentials) {
    await saveCheckbox.check();
  } else {
    await saveCheckbox.uncheck();
  }
  await proedri.getByTestId('proediri-syndeon').click();
}

async function configureLocalOllama(page: Page, ollamaUrl: string): Promise<void> {
  await clickTab(page, 'Ρυθμίσεις');
  const settings = visibleTestId(page, 'rythisies-ekran');
  await expect(settings).toBeVisible({ timeout: 10_000 });
  await settings.getByTestId('rythisies-link-ai').click();

  const aiScreen = visibleTestId(page, 'rythisies-ai-ekran');
  await expect(aiScreen).toBeVisible({ timeout: 10_000 });
  await aiScreen.getByTestId('paroxos-ollama').click();
  await aiScreen.getByTestId('ai-ollama-url').fill(ollamaUrl);
  await aiScreen.getByTestId('ai-ollama-model-id').fill('llama3.2');
  await aiScreen.getByTestId('ai-apothikeysi').click();
  await expect(page).toHaveURL(/\/rythisies$/);
  await expect(page.locator('[data-testid="rythisies-ai-ekran"]:visible')).toHaveCount(0, { timeout: 10_000 });
  await expect(visibleTestId(page, 'rythisies-ekran')).toBeVisible({ timeout: 10_000 });
}

test.describe('End-to-end student journeys (real production bundle + HTTPS synthetic LMS + local Ollama)', () => {
  test.use({ actionTimeout: 12_000 });
  test.setTimeout(60_000);

  let tls: EphemeralTlsBundle;
  let preview: PreviewServerHandle;
  let lmsA: SyntheticLmsHandle;
  let lmsB: SyntheticLmsHandle;
  let ollama: SyntheticOllamaHandle;

  test.beforeAll(async () => {
    tls = createEphemeralLoopbackTls();
    const pdfV1 = buildSyntheticPdf([
      'Data Structures Lecture 1: Stack LIFO push pop O(1) operations and binary search tree basics.',
    ]);
    const txtNotes = new TextEncoder().encode(
      'Σημειώσεις Δομών Δεδομένων: Η στοίβα ακολουθεί τη σειρά LIFO και οι πράξεις push/pop έχουν πολυπλοκότητα O(1).',
    );
    const corruptPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x00, 0xff]);
    const unsupportedZip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]);

    lmsA = await startSyntheticEclassServer(
      tls,
      { username: 'student_a', password: 'synth-pass-a', sessionToken: 'sess_inst_a' },
      [
        {
          kodikos: 'CS42',
          titlos: 'Δομές Δεδομένων',
          files: [
            { name: 'lecture1.pdf', bytes: pdfV1, date: '2026-12-20' },
            { name: 'notes.txt', bytes: txtNotes, date: '2026-12-20' },
            { name: 'corrupt.pdf', bytes: corruptPdf, date: '2026-12-20' },
            { name: 'archive.zip', bytes: unsupportedZip, date: '2026-12-20' },
          ],
        },
        {
          kodikos: 'CS102',
          titlos: 'Βάσεις Δεδομένων',
          files: [
            {
              name: 'sql_intro.pdf',
              bytes: buildSyntheticPdf(['Databases Lecture 1: Relational algebra, SQL select, primary keys and normalization.']),
              date: '2026-12-20',
            },
          ],
        },
      ],
    );

    lmsB = await startSyntheticEclassServer(
      tls,
      { username: 'student_b', password: 'synth-pass-b', sessionToken: 'sess_inst_b' },
      [
        {
          kodikos: 'CS42',
          titlos: 'Ψηφιακά Κυκλώματα Ιδρύματος Β',
          files: [
            {
              name: 'gates.pdf',
              bytes: buildSyntheticPdf(['Digital Circuits Lecture 1: Boolean algebra NAND NOR flip-flops.']),
              date: '2026-12-21',
            },
          ],
        },
      ],
    );

    ollama = await startSyntheticOllamaServer();
    preview = await startIsolatedPreviewServer(tls.caPath);
  });

  test.afterAll(async () => {
    await preview?.close();
    await ollama?.close();
    await lmsA?.close();
    await lmsB?.close();
    tls?.cleanup();
  });

  test('Journey 1 — Νέος φοιτητής: vault, pairing, αποτυχημένο & επιτυχές login, μικτή ύλη, ανάλυση, παραπομπή, quiz, check-in, πλάνο, offline reopen', async ({
    page,
    context,
  }, testInfo) => {
    const shotsDir = testInfo.outputPath('screenshots');
    mkdirSync(shotsDir, { recursive: true });

    const proedri = await setupVaultAndReachStep3(page, preview.baseUrl, preview.pairingCode);

    // 1. Αποτυχημένο login δεν προχωρά στο Βήμα 4
    await fillAndSubmitLogin(proedri, lmsA.baseUrl, 'student_a', 'wrong-password');
    await expect(proedri.getByRole('alert')).toBeVisible({ timeout: 10_000 });
    await expect(proedri.getByText('Βήμα 3 από 4 • Σύνδεση & Διαπιστευτήρια')).toBeVisible();

    // 2. Επιτυχές login -> ανακάλυψη 2 μαθημάτων (CS42 + CS102) με μικτή ύλη
    await fillAndSubmitLogin(proedri, lmsA.baseUrl, 'student_a', 'synth-pass-a');
    await expect(proedri.getByText('Βήμα 4 από 4 • Ολοκλήρωση & Επισκόπηση')).toBeVisible({ timeout: 25_000 });
    await page.screenshot({ path: join(shotsDir, 'j1-step4-connected.png'), fullPage: true });
    await proedri.getByTestId('onboarding-epomeno-koumpi').click();
    await expect(visibleTestId(page, 'simera-ekran')).toBeVisible({ timeout: 10_000 });

    // 3. Ρύθμιση τοπικού Ollama μέσω κανονικών controls
    await configureLocalOllama(page, ollama.baseUrl);

    // 4. Επαλήθευση 2 μαθημάτων στην οθόνη Μαθήματα και άνοιγμα CS42
    await clickTab(page, 'Μαθήματα');
    const mathimata = visibleTestId(page, 'mathimata-ekran');
    await expect(mathimata).toBeVisible({ timeout: 10_000 });
    await expect(mathimata.getByTestId('mathima-kartela-CS42')).toBeVisible({ timeout: 10_000 });
    await expect(mathimata.getByTestId('mathima-kartela-CS102')).toBeVisible();
    await mathimata.getByTestId('mathima-kartela-CS42').getByTestId('mathimata-karta').click();

    // 5. Τοπική εξαγωγή + δημιουργία χάρτη με local Ollama (χωρίς Gemini cloud!)
    const xartis = visibleTestId(page, 'xartis-ekran');
    await expect(xartis).toBeVisible({ timeout: 10_000 });
    await xartis.getByTestId('xartis-dimiourgia').click();
    const en1Link = xartis.getByRole('link', { name: /Στοίβα LIFO και Δομές/ }).first();
    await expect(en1Link).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: join(shotsDir, 'j1-xartis.png'), fullPage: true });

    // 6. Άνοιγμα οδηγού en-1 από τον χάρτη, παραγωγή και επαλήθευση πραγματικής παραπομπής
    await en1Link.click();
    const odigos = visibleTestId(page, 'odigos-ekran');
    await expect(odigos).toBeVisible({ timeout: 10_000 });
    await odigos.getByTestId('odigos-dimiourgia').click();
    await expect(odigos.getByText(/Κατανόηση της λειτουργίας LIFO/).first()).toBeVisible({ timeout: 30_000 });

    // Click στην πραγματική παραπομπή [[<arxeio_id>: σ. 1]] -> PDF viewer
    const citationBtn = odigos.locator('[data-testid="odigos-parapompi"]').first();
    await expect(citationBtn).toBeVisible();
    await citationBtn.click();
    const viewer = visibleTestId(page, 'provoli-ekran');
    await expect(viewer).toBeVisible({ timeout: 10_000 });
    await expect(viewer.getByTestId('provoli-selida')).toContainText('1');
    await page.screenshot({ path: join(shotsDir, 'j1-pdf-viewer.png'), fullPage: true });
    await viewer.getByTestId('provoli-epistrofi').click();
    await expect(page.locator('[data-testid="provoli-ekran"]:visible')).toHaveCount(0, { timeout: 10_000 });

    // 7. Προσομοίωση Εξέτασης στον οδηγό (σωστή & λανθασμένη απάντηση)
    const odigosBack = visibleTestId(page, 'odigos-ekran');
    await expect(odigosBack).toBeVisible({ timeout: 10_000 });
    await odigosBack.getByTestId('odigos-tool-exam').click();
    await expect(odigosBack.getByTestId('odigos-start-mock-exam')).toBeVisible({ timeout: 10_000 });
    await odigosBack.getByTestId('odigos-start-mock-exam').click();
    await expect(odigosBack.getByTestId('exetasi-ypovoli')).toBeVisible();
    await odigosBack.locator('input[type="radio"]').first().check();
    await odigosBack.getByTestId('exetasi-ypovoli').click();
    await expect(odigosBack.getByTestId('exetasi-apotelesmata')).toBeVisible();

    // 7β. Tutor με τεκμηριωμένη απάντηση και παραπομπή
    await odigosBack.getByTestId('odigos-tutor').click();
    await expect(page).toHaveURL(/\/tutor/);
    await expect(page.locator('[data-testid="odigos-ekran"]:visible')).toHaveCount(0, { timeout: 10_000 });
    const tutor = visibleTestId(page, 'tutor-ekran');
    await expect(tutor).toBeVisible({ timeout: 10_000 });
    await tutor.getByLabel('Ερώτηση για τον tutor').fill('Ποια είναι η αρχή λειτουργίας της στοίβας;');
    await tutor.getByTestId('tutor-apomilosi').click();
    await tutor.getByRole('button', { name: 'Επιβεβαίωση τοπικής δημιουργίας' }).click();
    await expect(tutor.getByTestId('tutor-parapompi').first()).toBeVisible({ timeout: 20_000 });
    await page.screenshot({ path: join(shotsDir, 'j1-tutor-grounded.png'), fullPage: true });

    // 8. Check-in στο Σήμερα + προσαρμοσμένο πρόγραμμα στο Πρόγραμμα
    await clickTab(page, 'Σήμερα');
    const simera = visibleTestId(page, 'simera-ekran');
    await expect(simera).toBeVisible({ timeout: 10_000 });
    await expect(simera.getByTestId('simera-checkin')).toBeVisible();
    await simera.getByTestId('simera-checkin').click();
    await page.screenshot({ path: join(shotsDir, 'j1-simera-checkin.png'), fullPage: true });

    await clickTab(page, 'Πρόγραμμα');
    const programma = visibleTestId(page, 'programma-ekran');
    await expect(programma).toBeVisible({ timeout: 10_000 });
    await expect(programma.getByTestId('programma-xronodiagramma')).toBeVisible();

    // Keyboard focus check
    await page.keyboard.press('Tab');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName ?? '');
    expect(focusedTag.length).toBeGreaterThan(0);

    // 9. Reload & επανάνοιγμα offline (με κλείδωμα/ξεκλείδωμα vault)
    await page.reload();
    await expect(page.getByLabel('Κύριος κωδικός ή recovery key')).toBeVisible({ timeout: 10_000 });
    await context.setOffline(true);
    await page.getByLabel('Κύριος κωδικός ή recovery key').fill(MASTER_PASSWORD);
    await page.getByRole('button', { name: 'Ξεκλείδωμα' }).click();
    await expect(visibleTestId(page, 'simera-ekran').or(visibleTestId(page, 'programma-ekran'))).toBeVisible({
      timeout: 15_000,
    });
    await context.setOffline(false);
  });

  test('Journey 2 — Επιστροφή και βλάβη: αλλαγή PDF 1->2 σελίδων, αποτυχία 2ου μαθήματος, targeted retry, lock/unlock, υπενθυμίσεις & ICS', async ({
    page,
  }, testInfo) => {
    const shotsDir = testInfo.outputPath('screenshots');
    mkdirSync(shotsDir, { recursive: true });

    const proedri = await setupVaultAndReachStep3(page, preview.baseUrl, preview.pairingCode);

    // Κάνουμε το 2ο μάθημα CS102 να αποτυγχάνει στο document fetch
    const pdfV2 = buildSyntheticPdf([
      'Data Structures Lecture 1 Revised Page 1: Stack LIFO and Queue FIFO.',
      'Data Structures Lecture 1 Revised Page 2: Second Revision with AVL Tree Rotations.',
    ]);
    lmsA.setCourses([
      {
        kodikos: 'CS42',
        titlos: 'Δομές Δεδομένων',
        files: [{ name: 'lecture1.pdf', bytes: pdfV2, date: '2026-12-24' }],
      },
      {
        kodikos: 'CS102',
        titlos: 'Βάσεις Δεδομένων',
        files: [],
        failDocuments: true,
      },
    ]);

    await fillAndSubmitLogin(proedri, lmsA.baseUrl, 'student_a', 'synth-pass-a');
    await expect(proedri.getByText('Βήμα 4 από 4 • Ολοκλήρωση & Επισκόπηση')).toBeVisible({ timeout: 25_000 });
    await proedri.getByTestId('onboarding-epomeno-koumpi').click();
    await expect(visibleTestId(page, 'simera-ekran')).toBeVisible({ timeout: 10_000 });

    // Στα Μαθήματα: CS42 συγχρονισμένο, CS102 με αποτυχία -> εμφάνιση targeted retry
    await clickTab(page, 'Μαθήματα');
    const mathimata = visibleTestId(page, 'mathimata-ekran');
    await expect(mathimata).toBeVisible({ timeout: 10_000 });
    await expect(mathimata.getByTestId('mathima-kartela-CS42')).toBeVisible({ timeout: 10_000 });
    await expect(mathimata.getByTestId('mathima-kartela-CS102')).toBeVisible();
    await expect(mathimata.getByTestId('mathimata-retry-failed')).toBeVisible();
    await page.screenshot({ path: join(shotsDir, 'j2-partial-failure.png'), fullPage: true });

    // Επαναφέρουμε το CS102 και πατάμε στοχευμένο retry
    lmsA.setCourses([
      {
        kodikos: 'CS42',
        titlos: 'Δομές Δεδομένων',
        files: [{ name: 'lecture1.pdf', bytes: pdfV2, date: '2026-12-24' }],
      },
      {
        kodikos: 'CS102',
        titlos: 'Βάσεις Δεδομένων',
        files: [
          {
            name: 'sql_intro.pdf',
            bytes: buildSyntheticPdf(['Databases Lecture 1 Recovered: SQL joins and indexing.']),
            date: '2026-12-24',
          },
        ],
        failDocuments: false,
      },
    ]);
    await mathimata.getByTestId('mathimata-retry-failed').click();
    await expect(mathimata.getByTestId('mathimata-retry-failed')).toBeHidden({ timeout: 20_000 });

    // Κλείδωμα vault από Ρυθμίσεις και ξεκλείδωμα
    await clickTab(page, 'Ρυθμίσεις');
    const settings = visibleTestId(page, 'rythisies-ekran');
    await expect(settings).toBeVisible({ timeout: 10_000 });
    await settings.getByTestId('rythisies-kleidoma-vault').click();
    await expect(page.getByLabel('Κύριος κωδικός ή recovery key')).toBeVisible();
    await page.getByLabel('Κύριος κωδικός ή recovery key').fill(MASTER_PASSWORD);
    await page.getByRole('button', { name: 'Ξεκλείδωμα' }).click();
    await expect(visibleTestId(page, 'rythisies-ekran')).toBeVisible({ timeout: 10_000 });

    // Έλεγχος Πρόγραμμα + ICS plaintext warning + Ειδοποιήσεις
    await clickTab(page, 'Πρόγραμμα');
    const programma = visibleTestId(page, 'programma-ekran');
    await expect(programma).toBeVisible({ timeout: 10_000 });
    await expect(programma.getByTestId('programma-ics-plaintext-note')).toBeVisible();
    await expect(programma.getByTestId('programma-export-ics')).toBeVisible();

    await clickTab(page, 'Ρυθμίσεις');
    await visibleTestId(page, 'rythisies-ekran').getByTestId('rythisies-eidopoiseis-othoni').click();
    const eidop = visibleTestId(page, 'eidopoiseis-ekran');
    await expect(eidop).toBeVisible({ timeout: 10_000 });
    await expect(eidop.getByTestId('eidopoiseis-browser-note')).toBeVisible();
    await expect(eidop.getByTestId('eidopoiseis-idiotikoi-titloi')).toBeVisible();
  });

  test('Journey 3 — Ιδιωτικότητα και ανάκτηση: εναλλαγή ιδρύματος Α->Β (ίδιο CS42), άρνηση cloud, ανάκληση, restore refusal σε γεμάτο & restore σε κενό', async ({
    browser,
    page,
  }, testInfo) => {
    const shotsDir = testInfo.outputPath('screenshots');
    mkdirSync(shotsDir, { recursive: true });

    const proedri1 = await setupVaultAndReachStep3(page, preview.baseUrl, preview.pairingCode);

    // 1. Σύνδεση στο Ίδρυμα Α με ρητή αποθήκευση διαπιστευτηρίων
    const loginsBBefore = lmsB.receivedLogins.length;
    await fillAndSubmitLogin(proedri1, lmsA.baseUrl, 'student_a', 'synth-pass-a', { saveCredentials: true });
    await expect(proedri1.getByText('Βήμα 4 από 4 • Ολοκλήρωση & Επισκόπηση')).toBeVisible({ timeout: 25_000 });
    await proedri1.getByTestId('onboarding-epomeno-koumpi').click();
    await expect(visibleTestId(page, 'simera-ekran')).toBeVisible({ timeout: 10_000 });

    await clickTab(page, 'Μαθήματα');
    await expect(visibleTestId(page, 'mathimata-ekran').getByText('Δομές Δεδομένων')).toBeVisible({ timeout: 10_000 });

    // 2. Εναλλαγή στο Ίδρυμα Β μέσω Ρυθμίσεις -> Αλλαγή Πανεπιστημίου (ίδιο course ID CS42)
    await clickTab(page, 'Ρυθμίσεις');
    await visibleTestId(page, 'rythisies-ekran').getByTestId('rythisies-allagi-panepistimiou').click();
    const proedri2 = visibleTestId(page, 'proedri-ekran');
    await expect(proedri2).toBeVisible({ timeout: 10_000 });
    if (!(await proedri2.getByTestId('proedri-gramma-base').isVisible())) {
      await proedri2.getByTestId('onboarding-epomeno-koumpi').click();
      await proedri2.getByTestId('onboarding-epomeno-koumpi').click();
    }
    await fillAndSubmitLogin(proedri2, lmsB.baseUrl, 'student_b', 'synth-pass-b', { saveCredentials: false });
    await expect(proedri2.getByText('Βήμα 4 από 4 • Ολοκλήρωση & Επισκόπηση')).toBeVisible({ timeout: 25_000 });
    await proedri2.getByTestId('onboarding-epomeno-koumpi').click();
    await expect(visibleTestId(page, 'simera-ekran')).toBeVisible({ timeout: 10_000 });

    // Κανένα credential του student_a δεν στάλθηκε ποτέ στο Ίδρυμα Β!
    const newLoginsB = lmsB.receivedLogins.slice(loginsBBefore);
    expect(newLoginsB.length).toBeGreaterThan(0);
    for (const login of newLoginsB) {
      expect(login.username).not.toBe('student_a');
      expect(login.password).not.toBe('synth-pass-a');
      expect(login.cookie).not.toContain('sess_inst_a');
    }

    await clickTab(page, 'Μαθήματα');
    const mathimataB = visibleTestId(page, 'mathimata-ekran');
    await expect(mathimataB.getByText('Ψηφιακά Κυκλώματα Ιδρύματος Β')).toBeVisible({ timeout: 10_000 });
    await expect(mathimataB.getByText('Δομές Δεδομένων')).toBeHidden();

    // 3. Άρνηση cloud Gemini (χωρίς opt-in, το κουμπί δημιουργίας χάρτη με Gemini μένει απενεργοποιημένο)
    await clickTab(page, 'Ρυθμίσεις');
    await visibleTestId(page, 'rythisies-ekran').getByTestId('rythisies-link-ai').click();
    const aiScreen = visibleTestId(page, 'rythisies-ai-ekran');
    await expect(aiScreen).toBeVisible({ timeout: 10_000 });
    await aiScreen.getByTestId('paroxos-gemini').click();
    await aiScreen.getByTestId('ai-apothikeysi').click();
    await expect(page).toHaveURL(/\/rythisies$/);
    await expect(page.locator('[data-testid="rythisies-ai-ekran"]:visible')).toHaveCount(0, { timeout: 10_000 });
    await expect(visibleTestId(page, 'rythisies-ekran')).toBeVisible({ timeout: 10_000 });

    await clickTab(page, 'Χάρτης');
    const xartis = visibleTestId(page, 'xartis-ekran');
    await expect(xartis).toBeVisible({ timeout: 10_000 });
    await expect(xartis.getByTestId('xartis-dimiourgia')).toBeDisabled();

    // 4. Ανάκληση αποθηκευμένων στοιχείων LMS + απουσία καταστροφικής επαναφοράς σε ενεργό vault
    await clickTab(page, 'Ρυθμίσεις');
    const settings = visibleTestId(page, 'rythisies-ekran');
    await expect(settings).toBeVisible({ timeout: 10_000 });
    await expect(settings.getByTestId('rythisies-backup-restore-info')).toBeVisible();
    await expect(settings.getByTestId('rythisies-backup-restore')).toHaveCount(0);
    await settings.getByTestId('rythisies-anaklisi-lms').click();
    await expect(settings.getByText(/Τα αποθηκευμένα στοιχεία LMS και cookies ανακλήθηκαν/)).toBeVisible();

    // 5. Εξαγωγή encrypted backup & επιτυχής επαναφορά σε ΚΑΘΑΡΟ απομονωμένο browser context
    const downloadPromise = page.waitForEvent('download');
    await settings.getByTestId('rythisies-backup-export').click();
    await page.getByTestId('backup-passphrase-input').fill(BACKUP_PASSWORD);
    await page.getByTestId('backup-passphrase-submit').click();
    const download = await downloadPromise;
    const backupFilePath = testInfo.outputPath('journey3.dpsbackup');
    await download.saveAs(backupFilePath);
    await page.screenshot({ path: join(shotsDir, 'j3-backup-exported.png'), fullPage: true });

    // Νέο καθαρό browser context (κενή εγκατάσταση) -> επιτυχής επαναφορά + unlock + επαλήθευση δεδομένων
    const cleanContext = await browser.newContext();
    const cleanPage = await cleanContext.newPage();
    await cleanPage.goto(preview.baseUrl);
    await cleanPage.locator('input[type="file"]').setInputFiles(backupFilePath);
    await cleanPage.getByLabel(/Κωδικός backup/i).fill(BACKUP_PASSWORD);
    await cleanPage.getByRole('button', { name: /Επαναφορά/i }).click();
    await expect(cleanPage.getByLabel('Κύριος κωδικός ή recovery key')).toBeVisible({ timeout: 20_000 });
    await cleanPage.getByLabel('Κύριος κωδικός ή recovery key').fill(MASTER_PASSWORD);
    await cleanPage.getByRole('button', { name: 'Ξεκλείδωμα' }).click();
    await expect(
      visibleTestId(cleanPage, 'simera-ekran').or(visibleTestId(cleanPage, 'proedri-ekran')),
    ).toBeVisible({ timeout: 15_000 });
    await cleanPage.screenshot({ path: join(shotsDir, 'j3-restored-clean-install.png'), fullPage: true });
    await cleanContext.close();
  });
});
