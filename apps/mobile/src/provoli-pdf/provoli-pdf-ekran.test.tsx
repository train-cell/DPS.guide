// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProvoliPdf from './provoli-pdf.js';
import { me_periballon_test } from '../../test-fixtures/periballon-test-provider.js';
import { ftiaxe_periballon_test } from '../../test-fixtures/ftiaxe-test-periballon.js';
import type { ApothikiPyli } from '@dps/core';
import { MnimiApothiki } from '@dps/core/testing';
import { ParoxeApothekisis } from '../apothiki/aperixirto.js';

/** Πλαστική απόδοση του `pdfjs-dist`. */
const pdfDocument = { numPages: 2, getPage: vi.fn(), destroy: vi.fn() };
const loadingTask = { promise: Promise.resolve(pdfDocument), destroy: vi.fn(() => Promise.resolve()) };
const pdfPage = {
  getViewport: vi.fn(({ scale }) => ({ width: 100 * scale, height: 200 * scale })),
  cleanup: vi.fn(),
  render: vi.fn(() => ({ promise: Promise.resolve(), cancel: vi.fn() })),
};
const mockPdfjs = { GlobalWorkerOptions: { workerSrc: '' }, getDocument: vi.fn() };

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: mockPdfjs.GlobalWorkerOptions,
  getDocument: mockPdfjs.getDocument,
}));

vi.mock('pdfjs-dist/build/pdf.worker.mjs?url', () => ({
  default: 'worker://mock.mjs',
}));

/** Δυαδικά που ξεκινούν με την επικεφαλίδα %PDF. */
const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);

/** Ρυθμίζει το πλάσμα του pdfjs για συναρτήσεις που ανοίγουν έγγραφα. */
async function ftiaxe_mock_pdfjs() {
  mockPdfjs.getDocument.mockReturnValue(loadingTask);
  pdfDocument.getPage.mockReturnValue(pdfPage);
  pdfPage.render.mockImplementation(() => ({ promise: Promise.resolve(), cancel: vi.fn() }));
}

/** Καθαρίζει το πλάσμα του pdfjs για το επόμενο τεστ. */
function katastesi_mock_pdfjs() {
  pdfDocument.numPages = 2;
  pdfDocument.getPage.mockReturnValue(pdfPage);
  pdfPage.render.mockImplementation(() => ({ promise: Promise.resolve(), cancel: vi.fn() }));
  mockPdfjs.getDocument.mockReturnValue(loadingTask);
  loadingTask.promise = Promise.resolve(pdfDocument);
}

/**
 * Κρατά την απάντηση του pdfjs μέχρι να την απελευθερώσει η δοκιμή, ώστε η μέτρηση σελίδων
 * να κρέμεται ντετερμινιστικά. Επιστρέφει τη συνάρτηση απελευθέρωσης.
 */
function kratise_pdfjs(): () => void {
  const kratisi: { apeleftherosi?: () => void } = {};
  loadingTask.promise = new Promise((resolve) => {
    kratisi.apeleftherosi = () => resolve(pdfDocument);
  });
  return () => kratisi.apeleftherosi?.();
}

/** Αναμονή που αφήνει να τρέξουν όλες οι εκκρεμείς αλυσίδες φόρτωσης (δεν χρησιμοποιείται για σήματα). */
const PAUSI_ALYSIDAS_MS = 200;
function anamoni(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Αποθήκη με ευρετήριο και αρχείο PDF. */
async function ftiaxe_apothiki_dyadikon() {
  const apothiki = new MnimiApothiki();
  await apothiki.grapse_keimeno(
    'PLI201/.spoudes/eurethrio-arxeion.json',
    JSON.stringify([{ id: 'arx-1', diadromi: 'a.pdf' }])
  );
  await apothiki.grapse_dyadiko('PLI201/arxeia/a.pdf', PDF_BYTES);
  return apothiki;
}

/**
 * Αποθήκη που κρατά κάθε ανάγνωση μέχρι να την απελευθερώσει η δοκιμή. Έτσι η απομάκρυνση
 * της οθόνης γίνεται πάντα πριν ολοκληρωθεί η εκκρεμής ανάγνωση, χωρίς χρονισμούς.
 */
class KratimenoApothiki implements ApothikiPyli {
  private readonly base: ApothikiPyli;
  private readonly kratisi: { apeleftherosi?: () => void } = {};
  private readonly apeleftherothike: Promise<void>;

  constructor(base: ApothikiPyli) {
    this.base = base;
    this.apeleftherothike = new Promise<void>((resolve) => {
      this.kratisi.apeleftherosi = resolve;
    });
  }
  /** Απελευθερώνει τις κρατημένες και όσες αναγνώσεις έρθουν αργότερα. */
  apeleftherose(): void {
    this.kratisi.apeleftherosi?.();
  }
  async diavase_keimeno(diadromi: string) {
    await this.apeleftherothike;
    return this.base.diavase_keimeno(diadromi);
  }
  async grapse_keimeno(diadromi: string, periexomeno: string) {
    await this.apeleftherothike;
    return this.base.grapse_keimeno(diadromi, periexomeno);
  }
  async diavase_dyadiko(diadromi: string) {
    await this.apeleftherothike;
    return this.base.diavase_dyadiko(diadromi);
  }
  async grapse_dyadiko(diadromi: string, dedomena: Uint8Array) {
    await this.apeleftherothike;
    return this.base.grapse_dyadiko(diadromi, dedomena);
  }
  async yparxei(diadromi: string) {
    await this.apeleftherothike;
    return this.base.yparxei(diadromi);
  }
  async lista(fakelos: string) {
    await this.apeleftherothike;
    return this.base.lista(fakelos);
  }
  async diagrafi(diadromi: string) {
    await this.apeleftherothike;
    return this.base.diagrafi(diadromi);
  }
}

/** Φορτώνει την οθόνη μέσα σε router με διαδρομή. */
async function apodosi_provolis(diadromi: string) {
  const apothiki = await ftiaxe_apothiki_dyadikon();
  const periballon = ftiaxe_periballon_test({ apothiki });
  render(
    me_periballon_test(
      <ParoxeApothekisis kodikosMathimatos="PLI201">
        <MemoryRouter initialEntries={[diadromi]}>
          <Routes>
            <Route path="/provoli/:arxeioId/:selida" element={<ProvoliPdf />} />
          </Routes>
        </MemoryRouter>
      </ParoxeApothekisis>,
      periballon
    )
  );
  await waitFor(() => expect(document.querySelector('[data-testid="provoli-ekran"]')).not.toBeNull());
}

/** Ισχύει η απενεργοποίηση του `IonButton` — ελέγχει την ιδιότητα, όχι το attribute. */
function einai_apenenergismeno(testid: string): boolean {
  const el = document.querySelector(`[data-testid="${testid}"]`) as HTMLButtonElement | null;
  return el !== null && el.disabled === true;
}

describe('ProvoliPdf — διαδρομές σελίδας', () => {
  beforeEach(() => {
    void ftiaxe_mock_pdfjs();
  });

  afterEach(() => {
    cleanup();
    katastesi_mock_pdfjs();
  });

  it('φορτώνει και αποδίδει τη σελίδα 1', async () => {
    await apodosi_provolis('/provoli/arx-1/1');
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1 από 2'));
    expect(document.querySelector('[data-testid="provoli-kanvas"]')).not.toBeNull();
    // ο worker του pdf.js είναι το τοπικό αρχείο του πακέτου, όχι δικτυακή διεύθυνση
    expect(mockPdfjs.GlobalWorkerOptions.workerSrc).toBe('worker://mock.mjs');
  });

  it('δέχεται μη αριθμητική σελίδα (πρωτεύουσα)', async () => {
    await apodosi_provolis('/provoli/arx-1/abc');
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1'));
  });

  it('δέχεται σελίδα πέρα από το τέλος', async () => {
    await apodosi_provolis('/provoli/arx-1/99');
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 2'));
  });

  it('δεν φορτώνει byteof όταν λείπει το αρχείο', async () => {
    const apothiki = new MnimiApothiki();
    await apothiki.grapse_keimeno(
      'PLI201/.spoudes/eurethrio-arxeion.json',
      JSON.stringify([{ id: 'arx-1', diadromi: 'a.pdf' }])
    );
    const periballon = ftiaxe_periballon_test({ apothiki });
    render(
      me_periballon_test(
        <ParoxeApothekisis kodikosMathimatos="PLI201">
          <MemoryRouter initialEntries={['/provoli/arx-1/1']}>
            <Routes>
              <Route path="/provoli/:arxeioId/:selida" element={<ProvoliPdf />} />
            </Routes>
          </MemoryRouter>
        </ParoxeApothekisis>,
        periballon
      )
    );
    await waitFor(() => expect(document.querySelector('[data-testid="katastasi-sfalma"]')).not.toBeNull());
  });

  it('δίνεi σφάλμα όταν μετράει τις σελίδες', async () => {
    mockPdfjs.getDocument.mockImplementation(() => {
      throw new Error('Δεν ανοίγει το PDF');
    });
    await apodosi_provolis('/provoli/arx-1/1');
    await waitFor(() => expect(document.querySelector('[data-testid="katastasi-sfalma"]')).not.toBeNull());
  });

  it('δεν αποδίδει έγγραφο χωρίς σελίδες', async () => {
    pdfDocument.numPages = 0;
    await apodosi_provolis('/provoli/arx-1/1');
    await waitFor(() => expect(document.querySelector('[data-testid="katastasi-adeio"]')).not.toBeNull());
  });

  it('επαναφορτώνει με το κουμπί επανάληψης', async () => {
    // η πρώτη προσπάθεια αποτυγχάνει (sfalma → κουμπί επανάληψης), η δεύτερη πετυχαίνει
    let epicheiriseis = 0;
    mockPdfjs.getDocument.mockImplementation(() => {
      epicheiriseis += 1;
      if (epicheiriseis === 1) throw new Error('Δεν ανοίγει το PDF');
      return loadingTask;
    });
    await apodosi_provolis('/provoli/arx-1/1');
    await waitFor(() => expect(document.querySelector('[data-testid="katastasi-sfalma"]')).not.toBeNull());
    fireEvent.click(document.querySelector('[data-testid="epanalipsi"]')!);
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1 από 2'));
  });

  it('επιστρέφει πίσω με το κουμπί επιστροφής', async () => {
    const apothiki = await ftiaxe_apothiki_dyadikon();
    const periballon = ftiaxe_periballon_test({ apothiki });
    // η ιστορία έχει προηγούμενη οθόνη· το «← Πίσω» πρέπει να πάει εκεί
    render(
      me_periballon_test(
        <ParoxeApothekisis kodikosMathimatos="PLI201">
          <MemoryRouter initialEntries={['/alli', '/provoli/arx-1/1']} initialIndex={1}>
            <Routes>
              <Route path="/alli" element={<div data-testid="alli-diadromi">Προηγούμενη οθόνη</div>} />
              <Route path="/provoli/:arxeioId/:selida" element={<ProvoliPdf />} />
            </Routes>
          </MemoryRouter>
        </ParoxeApothekisis>,
        periballon
      )
    );
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1 από 2'));
    expect(document.querySelector('[data-testid="alli-diadromi"]')).toBeNull();
    fireEvent.click(document.querySelector('[data-testid="provoli-epistrofi"]')!);
    await waitFor(() => expect(document.querySelector('[data-testid="alli-diadromi"]')).not.toBeNull());
    expect(document.querySelector('[data-testid="provoli-ekran"]')).toBeNull();
  });

  it('υποβάλλει τη φόρμα μετάβασης και την επαναφέρει', async () => {
    await apodosi_provolis('/provoli/arx-1/1');
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1 από 2'));
    const form = document.querySelector('[data-testid="provoli-metavasi-selidas"]')!.closest('form');
    fireEvent.submit(form!);
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1'));
  });

  it('δεν ενημερώνει κατάσταση αν απομακρυνθεί πριν την ολοκλήρωση', async () => {
    const apothiki = new KratimenoApothiki(await ftiaxe_apothiki_dyadikon());
    const periballon = ftiaxe_periballon_test({ apothiki });
    const metrisi_prin = mockPdfjs.getDocument.mock.calls.length;
    const { unmount } = render(
      me_periballon_test(
        <ParoxeApothekisis kodikosMathimatos="PLI201">
          <MemoryRouter initialEntries={['/provoli/arx-1/1']}>
            <Routes>
              <Route path="/provoli/:arxeioId/:selida" element={<ProvoliPdf />} />
            </Routes>
          </MemoryRouter>
        </ParoxeApothekisis>,
        periballon
      )
    );
    // οι αναγνώσεις της αποθήκης κρέμονται· η οθόνη φεύγει πριν ολοκληρωθεί καμία
    unmount();
    apothiki.apeleftherose();
    await anamoni(PAUSI_ALYSIDAS_MS);
    // η αλυσίδα σταματά πριν από τη μέτρηση σελίδων: το pdfjs δεν καλείται ξανά
    expect(mockPdfjs.getDocument.mock.calls.length).toBe(metrisi_prin);
  });

  it('συνεχίζει τη μέτρηση όταν η οθόνη μένει ανοιχτή (έλεγχος του ελέγχου απομάκρυνσης)', async () => {
    const apothiki = new KratimenoApothiki(await ftiaxe_apothiki_dyadikon());
    const periballon = ftiaxe_periballon_test({ apothiki });
    const metrisi_prin = mockPdfjs.getDocument.mock.calls.length;
    render(
      me_periballon_test(
        <ParoxeApothekisis kodikosMathimatos="PLI201">
          <MemoryRouter initialEntries={['/provoli/arx-1/1']}>
            <Routes>
              <Route path="/provoli/:arxeioId/:selida" element={<ProvoliPdf />} />
            </Routes>
          </MemoryRouter>
        </ParoxeApothekisis>,
        periballon
      )
    );
    apothiki.apeleftherose();
    // χωρίς απομάκρυνση η ίδια αλυσίδα φτάνει στη μέτρηση· αλλιώς το παραπάνω τεστ θα ήταν κενό
    await waitFor(() => expect(mockPdfjs.getDocument.mock.calls.length).toBeGreaterThan(metrisi_prin), { timeout: 2000 });
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1 από 2'));
  });

  it('δεν ενημερώνει κατάσταση αν απομακρυνθεί μετά την έναρξη της μέτρησης', async () => {
    // η μέτρηση σελίδων κρέμεται στο pdfjs μέχρι να την απελευθερώσει η δοκιμή
    const apeleftherose_pdfjs = kratise_pdfjs();
    const periballon = ftiaxe_periballon_test({ apothiki: await ftiaxe_apothiki_dyadikon() });
    const metrisi_prin = mockPdfjs.getDocument.mock.calls.length;
    const { unmount } = render(
      me_periballon_test(
        <ParoxeApothekisis kodikosMathimatos="PLI201">
          <MemoryRouter initialEntries={['/provoli/arx-1/1']}>
            <Routes>
              <Route path="/provoli/:arxeioId/:selida" element={<ProvoliPdf />} />
            </Routes>
          </MemoryRouter>
        </ParoxeApothekisis>,
        periballon
      )
    );
    await waitFor(() => expect(mockPdfjs.getDocument.mock.calls.length).toBeGreaterThan(metrisi_prin), { timeout: 2000 });
    const selides_prin = pdfDocument.getPage.mock.calls.length;
    const apodoseis_prin = pdfPage.render.mock.calls.length;
    unmount();
    apeleftherose_pdfjs();
    await anamoni(PAUSI_ALYSIDAS_MS);
    // μετά την αποχώρηση δεν ζητείται σελίδα ούτε γίνεται απόδοση στον καμβά
    expect(pdfDocument.getPage.mock.calls.length).toBe(selides_prin);
    expect(pdfPage.render.mock.calls.length).toBe(apodoseis_prin);
  });

  it('ακυρώνει την απόδοση σελίδας που τρέχει όταν απομακρύνεται από τη σελίδα', async () => {
    // η απόδοση της σελίδας δεν τελειώνει ποτέ· η ακύρωσή της είναι ό,τι σταματά την εργασία στον καμβά
    const akyrosi = vi.fn();
    pdfPage.render.mockImplementation(() => ({ promise: new Promise<void>(() => undefined), cancel: akyrosi }));
    const periballon = ftiaxe_periballon_test({ apothiki: await ftiaxe_apothiki_dyadikon() });
    const apodoseis_prin = pdfPage.render.mock.calls.length;
    const { unmount } = render(
      me_periballon_test(
        <ParoxeApothekisis kodikosMathimatos="PLI201">
          <MemoryRouter initialEntries={['/provoli/arx-1/1']}>
            <Routes>
              <Route path="/provoli/:arxeioId/:selida" element={<ProvoliPdf />} />
            </Routes>
          </MemoryRouter>
        </ParoxeApothekisis>,
        periballon
      )
    );
    await waitFor(() => expect(pdfPage.render.mock.calls.length).toBeGreaterThan(apodoseis_prin), { timeout: 2000 });
    const akyroseis_prin = akyrosi.mock.calls.length;
    unmount();
    // η απομάκρυνση ακυρώνει την τρέχουσα απόδοση ακριβώς μία φορά
    expect(akyrosi.mock.calls.length).toBe(akyroseis_prin + 1);
  });
});

describe('ProvoliPdf — ζουμ και πλοήγηση', () => {
  beforeEach(() => {
    void ftiaxe_mock_pdfjs();
  });

  afterEach(() => {
    cleanup();
    katastesi_mock_pdfjs();
  });

  it('ζει μεγέθυνση και σμίκρυνση μέχρι τα όρια', async () => {
    await apodosi_provolis('/provoli/arx-1/1');
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1 από 2'));
    const enedeixi = () => document.querySelector('[data-testid="provoli-klimaka-endeixi"]')!;
    expect(enedeixi().textContent).toContain('150%');
    fireEvent.click(document.querySelector('[data-testid="provoli-megenthinsi"]')!);
    expect(enedeixi().textContent).toContain('175%');
    fireEvent.click(document.querySelector('[data-testid="provoli-megenthinsi"]')!);
    expect(enedeixi().textContent).toContain('200%');
    fireEvent.click(document.querySelector('[data-testid="provoli-megenthinsi"]')!);
    expect(enedeixi().textContent).toContain('225%');
    fireEvent.click(document.querySelector('[data-testid="provoli-megenthinsi"]')!);
    expect(enedeixi().textContent).toContain('250%');
    fireEvent.click(document.querySelector('[data-testid="provoli-megenthinsi"]')!);
    expect(enedeixi().textContent).toContain('275%');
    fireEvent.click(document.querySelector('[data-testid="provoli-megenthinsi"]')!);
    expect(enedeixi().textContent).toContain('300%');
    // το μέγιστο είναι 3.0
    expect(document.querySelector('[data-testid="provoli-megenthinsi"]')?.hasAttribute('disabled')).toBe(true);
    fireEvent.click(document.querySelector('[data-testid="provoli-smikrynsi"]')!);
    expect(enedeixi().textContent).toContain('275%');
    // το ελάχιστο είναι 0.75
    fireEvent.click(document.querySelector('[data-testid="provoli-smikrynsi"]')!);
    fireEvent.click(document.querySelector('[data-testid="provoli-smikrynsi"]')!);
    fireEvent.click(document.querySelector('[data-testid="provoli-smikrynsi"]')!);
    fireEvent.click(document.querySelector('[data-testid="provoli-smikrynsi"]')!);
    fireEvent.click(document.querySelector('[data-testid="provoli-smikrynsi"]')!);
    fireEvent.click(document.querySelector('[data-testid="provoli-smikrynsi"]')!);
    fireEvent.click(document.querySelector('[data-testid="provoli-smikrynsi"]')!);
    fireEvent.click(document.querySelector('[data-testid="provoli-smikrynsi"]')!);
    fireEvent.click(document.querySelector('[data-testid="provoli-smikrynsi"]')!);
    expect(enedeixi().textContent).toContain('75%');
    expect(document.querySelector('[data-testid="provoli-smikrynsi"]')?.hasAttribute('disabled')).toBe(true);
    fireEvent.click(document.querySelector('[data-testid="provoli-epanaphora-klimakas"]')!);
    expect(enedeixi().textContent).toContain('150%');
  });

  it('πλοηγείται μεταξύ σελίδων με τα κουμπιά', async () => {
    await apodosi_provolis('/provoli/arx-1/1');
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1 από 2'));
    const selida = () => document.querySelector('[data-testid="provoli-selida"]')!;
    expect(selida().textContent).toContain('Σελίδα 1 από 2');
    fireEvent.click(document.querySelector('[data-testid="provoli-epomeno"]')!);
    expect(selida().textContent).toContain('Σελίδα 2 από 2');
    // το επόμενο είναι απενεργοποιημένο στην τελευταία σελίδα
    expect(einai_apenenergismeno('provoli-epomeno')).toBe(true);
    fireEvent.click(document.querySelector('[data-testid="provoli-proigoumeno"]')!);
    expect(selida().textContent).toContain('Σελίδα 1 από 2');
    // το προηγούμενο είναι απενεργοποιημένο στην πρώτη σελίδα
    expect(einai_apenenergismeno('provoli-proigoumeno')).toBe(true);
  });

  it('επαναφέρει τη σελίδα όταν η εισαγωγή είναι μη έγκυρη', async () => {
    await apodosi_provolis('/provoli/arx-1/1');
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1'));
    const eisodos = document.querySelector('[data-testid="provoli-metavasi-selidas"]')!;
    fireEvent.change(eisodos, { target: { value: 'zzz' } });
    fireEvent.blur(eisodos);
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1'));
  });

  it('επαναφέρει τη σελίδα όταν η εισαγωγή είναι πέρα από το τέλος', async () => {
    await apodosi_provolis('/provoli/arx-1/1');
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 1'));
    const eisodos = document.querySelector('[data-testid="provoli-metavasi-selidas"]')!;
    fireEvent.change(eisodos, { target: { value: '99' } });
    fireEvent.blur(eisodos);
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-selida"]')?.textContent).toContain('Σελίδα 2'));
  });
});

describe('ProvoliPdf — απομάκρυνση με εκκρεμή φόρτωση', () => {
  beforeEach(() => {
    void ftiaxe_mock_pdfjs();
  });

  afterEach(() => {
    cleanup();
    katastesi_mock_pdfjs();
  });

  it('σταματά τη μέτρηση σελίδων όταν απομακρύνεται νωρίς', async () => {
    // η οθόνη φεύγει αμέσως μετά την εκκίνηση, πριν τελειώσει οποιαδήποτε ανάγνωση
    const periballon = ftiaxe_periballon_test({ apothiki: await ftiaxe_apothiki_dyadikon() });
    const metrisi_prin = mockPdfjs.getDocument.mock.calls.length;
    const { unmount } = render(
      me_periballon_test(
        <ParoxeApothekisis kodikosMathimatos="PLI201">
          <MemoryRouter initialEntries={['/provoli/arx-1/1']}>
            <Routes>
              <Route path="/provoli/:arxeioId/:selida" element={<ProvoliPdf />} />
            </Routes>
          </MemoryRouter>
        </ParoxeApothekisis>,
        periballon
      )
    );
    unmount();
    await anamoni(PAUSI_ALYSIDAS_MS);
    // η αλυσίδα που συνεχίζει μετά την αποχώρηση δεν φτάνει στη μέτρηση
    expect(mockPdfjs.getDocument.mock.calls.length).toBe(metrisi_prin);
  });

  it('δεν μετράει ούτε αποδίδει σελίδες όταν απομακρύνεται πολύ νωρίς και οι αναγνώσεις ολοκληρωθούν μετά', async () => {
    const apothiki = new KratimenoApothiki(await ftiaxe_apothiki_dyadikon());
    const periballon = ftiaxe_periballon_test({ apothiki });
    const metrisi_prin = mockPdfjs.getDocument.mock.calls.length;
    const selides_prin = pdfDocument.getPage.mock.calls.length;
    const apodoseis_prin = pdfPage.render.mock.calls.length;
    const { unmount } = render(
      me_periballon_test(
        <ParoxeApothekisis kodikosMathimatos="PLI201">
          <MemoryRouter initialEntries={['/provoli/arx-1/1']}>
            <Routes>
              <Route path="/provoli/:arxeioId/:selida" element={<ProvoliPdf />} />
            </Routes>
          </MemoryRouter>
        </ParoxeApothekisis>,
        periballon
      )
    );
    unmount();
    apothiki.apeleftherose();
    await anamoni(PAUSI_ALYSIDAS_MS);
    expect(mockPdfjs.getDocument.mock.calls.length).toBe(metrisi_prin);
    expect(pdfDocument.getPage.mock.calls.length).toBe(selides_prin);
    expect(pdfPage.render.mock.calls.length).toBe(apodoseis_prin);
  });
});

describe('ProvoliPdf — σφάλμα απόδοσης', () => {
  beforeEach(() => {
    void ftiaxe_mock_pdfjs();
  });

  afterEach(() => {
    cleanup();
    katastesi_mock_pdfjs();
  });

  it('δεν έχει καννάς 2d — δείχνει σφάλμα αποστολής', async () => {
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = () => null;
    try {
      await apodosi_provolis('/provoli/arx-1/1');
      await waitFor(() => expect(document.querySelector('[data-testid="provoli-sfalma-apostolis"]')).not.toBeNull());
    } finally {
      HTMLCanvasElement.prototype.getContext = origGetContext;
    }
  });

  it('δεν έχει καννάα — η απόδοση επιστρέφει σφάλμα', async () => {
    pdfPage.render.mockImplementation(() => ({ promise: Promise.reject(new Error('ΣΦΑΛΜΑ')), cancel: vi.fn() }));
    await apodosi_provolis('/provoli/arx-1/1');
    await waitFor(() => expect(document.querySelector('[data-testid="provoli-sfalma-apostolis"]')).not.toBeNull());
  });
});

describe('ProvoliPdf — κενή ταυτότητα αρχείου', () => {
  it('δεν έχει κωδικό μαθήματος — δείχνει Άγνωστο αρχείο', async () => {
    const apothiki = await ftiaxe_apothiki_dyadikon();
    const periballon = ftiaxe_periballon_test({ apothiki });
    render(
      me_periballon_test(
        <MemoryRouter initialEntries={['/provoli/arx-1/1']}>
          <ProvoliPdf />
        </MemoryRouter>,
        periballon
      )
    );
    await waitFor(() => expect(document.querySelector('[title="Άγνωστο αρχείο"]')).not.toBeNull());
    expect(document.querySelector('[title="Άγνωστο αρχείο"]')?.textContent).toContain('Άγνωστο αρχείο');
  });
});
