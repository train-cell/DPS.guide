// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apotyxia, ok } from '@dps/core';
import { createLocalOcrPort } from './topiko-ocr.js';

const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);

/** Πλαστική απάντηση του `pdfjs-dist`. */
const pdfDocument = { numPages: 1, getPage: vi.fn(), destroy: vi.fn() };
const loadingTask = {
  promise: Promise.resolve(pdfDocument),
  destroy: vi.fn(() => Promise.reject(new Error('Δεν κλείνει το έγγραφο'))),
};
const renderTask = { promise: Promise.resolve() };
const pdfPage = {
  getViewport: vi.fn(({ scale }) => ({ width: 100 * scale, height: 100 * scale })),
  cleanup: vi.fn(),
  render: vi.fn(() => renderTask),
};

/** Πλαστικός καμβάς· το jsdom δεν υλοποιεί canvas 2D context. */
function kanvas(context = true) {
  const assignments: { width: number[]; height: number[] } = { width: [], height: [] };
  let width = 0;
  let height = 0;
  return {
    getContext: vi.fn((type) => (type === '2d' ? (context ? {} : null) : null)),
    get width() {
      return width;
    },
    set width(value: number) {
      assignments.width.push(value);
      width = value;
    },
    get height() {
      return height;
    },
    set height(value: number) {
      assignments.height.push(value);
      height = value;
    },
    assignments,
  };
}

/**
 * Οι επιλογές του Tesseract όπως τις ορίζει το `topiko-ocr.ts`: όλα τοπικά, κάτω από `/ocr/`.
 * Το τεστ τρέχει στην πλατφόρμα web, άρα τα αρχεία έρχονται σε gzip.
 */
const EPILOGES_WORKER_OCR = {
  workerPath: '/ocr/worker.min.js',
  corePath: '/ocr/core/tesseract-core-lstm.wasm.js',
  langPath: '/ocr/lang',
  cachePath: 'dps-ocr-v1',
  cacheMethod: 'write',
  workerBlobURL: false,
  gzip: true,
};

vi.mock('pdfjs-dist', () => ({
  getDocument: vi.fn(),
  GlobalWorkerOptions: { workerSrc: '' },
}));

vi.mock('pdfjs-dist/build/pdf.worker.mjs?url', () => ({
  default: '',
}));

vi.mock('tesseract.js', () => ({
  createWorker: vi.fn(),
}));

vi.mock('../provoli-pdf/pdf-ypiresies.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../provoli-pdf/pdf-ypiresies.js')>();
  return { ...actual, etimose_pdfjs: vi.fn() };
});

/** Στήνει το pdfjs και τον καμβά για μία κλήση OCR σε έγκυρο PDF μίας σελίδας. */
async function ruthmise_ocr_se_pdf(katastasi_kanva: ReturnType<typeof kanvas>) {
  vi.spyOn(document, 'createElement').mockReturnValue(katastasi_kanva as unknown as HTMLElement);
  const getDocument = vi.mocked((await import('pdfjs-dist')).getDocument);
  getDocument.mockReturnValue(loadingTask as unknown as ReturnType<typeof getDocument>);
  pdfDocument.getPage.mockReturnValue(pdfPage);
  const etimose = await import('../provoli-pdf/pdf-ypiresies.js');
  vi.mocked(etimose.etimose_pdfjs).mockResolvedValue(ok(undefined));
  return getDocument;
}

/** Φορτώνει φρέσκο το `topiko-ocr` ώστε η κρατημένη κατάσταση του worker να είναι άδεια. */
async function nea_topiko_ocr() {
  vi.resetModules();
  const { createLocalOcrPort: nea_port } = await import('./topiko-ocr.js');
  const tesseract = await import('tesseract.js');
  const createWorker = vi.mocked(tesseract.createWorker);
  createWorker.mockClear();
  return { pyli: nea_port(), createWorker };
}

describe('topiko-ocr.ts', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('εξάγει το τοπικό port OCR με τη σωστή υπογραφή', () => {
    const pyli = createLocalOcrPort();
    expect(Object.keys(pyli)).toEqual(['anagnorise_pdf_selida']);
    expect(typeof pyli.anagnorise_pdf_selida).toBe('function');
  });

  it('αναγνωρίζει μια σελίδα PDF με τοπικό worker', async () => {
    const canvas = kanvas();
    const worker = { recognize: vi.fn() };
    const { pyli, createWorker } = await nea_topiko_ocr();
    createWorker.mockResolvedValue(worker as unknown as Awaited<ReturnType<typeof createWorker>>);
    vi.mocked(worker.recognize).mockResolvedValue({ data: { text: 'Δοκιμή OCR' } });
    const getDocument = await ruthmise_ocr_se_pdf(canvas);
    const katastrofes_prin = loadingTask.destroy.mock.calls.length;
    const kathaarismoi_selidas_prin = pdfPage.cleanup.mock.calls.length;

    const apotelesma = await pyli.anagnorise_pdf_selida(PDF_BYTES, 1);

    expect(apotelesma).toEqual(ok('Δοκιμή OCR'));
    // το έγγραφο δίνεται σε αντίγραφο των byteof, ώστε ο αρχικός πίνακας να μένει αδιάλειπτος
    const orisma = getDocument.mock.lastCall?.[0] as { data: Uint8Array };
    expect(orisma.data).toBeInstanceOf(Uint8Array);
    expect(orisma.data).not.toBe(PDF_BYTES);
    expect(Array.from(orisma.data)).toEqual(Array.from(PDF_BYTES));
    expect(pdfDocument.getPage).toHaveBeenLastCalledWith(1);
    expect(pdfPage.getViewport).toHaveBeenNthCalledWith(1, { scale: 1 });
    expect(pdfPage.getViewport).toHaveBeenNthCalledWith(2, { scale: 1.6 });
    expect(document.createElement).toHaveBeenCalledWith('canvas');
    expect(canvas.getContext).toHaveBeenCalledWith('2d', { willReadFrequently: true });
    // ο καμβάς παίρνει τις διαστάσεις της σελίδας και μηδενίζεται στο τέλος
    expect(canvas.assignments.width).toEqual([160, 0]);
    expect(canvas.assignments.height).toEqual([160, 0]);
    // το mock του render είναι χωρίς τύπο ορισμάτων· η τελευταία κλήση φέρει το αντικείμενο απόδοσης
    const ultimi_orismata = pdfPage.render.mock.lastCall as unknown as [{ canvas: unknown; viewport: { width: number; height: number } }] | undefined;
    expect(ultimi_orismata?.[0].canvas).toBe(canvas);
    expect(ultimi_orismata?.[0].viewport).toEqual({ width: 160, height: 160 });
    expect(worker.recognize.mock.calls[0]?.[0]).toBe(canvas);
    expect(pdfPage.cleanup.mock.calls.length).toBe(kathaarismoi_selidas_prin + 1);
    expect(loadingTask.destroy.mock.calls.length).toBe(katastrofes_prin + 1);
  });

  it('στήνει τον worker με τις τοπικές διαδρομές /ocr/* και χωρίς δικτυακή διεύθυνση', async () => {
    const canvas = kanvas();
    const { pyli: nea, createWorker } = await nea_topiko_ocr();
    const worker = { recognize: vi.fn().mockResolvedValue({ data: { text: 'Τοπικά' } }), terminate: vi.fn() };
    createWorker.mockResolvedValue(worker as unknown as Awaited<ReturnType<typeof createWorker>>);
    await ruthmise_ocr_se_pdf(canvas);

    await nea.anagnorise_pdf_selida(PDF_BYTES, 1);

    expect(createWorker).toHaveBeenCalledTimes(1);
    expect(createWorker).toHaveBeenCalledWith('ell+eng', 1, EPILOGES_WORKER_OCR);
    // καμία κλήση του worker δεν περνάει http(s) διεύθυνση, ούτε σε κάποια επιλογή ούτε στη γλώσσα
    expect(JSON.stringify(createWorker.mock.calls)).not.toMatch(/https?:\/\//i);
  });

  it('ξαναδοκιμάζει τον worker μετά από αποτυχία αρχικοποίησης', async () => {
    const canvas = kanvas();
    const { pyli: nea, createWorker } = await nea_topiko_ocr();
    createWorker.mockRejectedValueOnce(new Error('Αποτυχία φόρτωσης OCR'));
    const worker = { recognize: vi.fn().mockResolvedValue({ data: { text: 'Μετά την επανάληψη' } }), terminate: vi.fn() };
    createWorker.mockResolvedValueOnce(worker as unknown as Awaited<ReturnType<typeof createWorker>>);
    await ruthmise_ocr_se_pdf(canvas);

    const proti = await nea.anagnorise_pdf_selida(PDF_BYTES, 1);
    expect(proti).toEqual(apotyxia('MI_EGKYRO_SXIMA', 'Το τοπικό OCR απέτυχε στη σελίδα 1.'));
    expect(createWorker).toHaveBeenCalledTimes(1);

    // η αποτυχία δεν κλειδώνει το OCR: η επόμενη κλήση ξαναστήνει τον worker και πετυχαίνει
    const deuteri = await nea.anagnorise_pdf_selida(PDF_BYTES, 1);
    expect(createWorker).toHaveBeenCalledTimes(2);
    expect(deuteri).toEqual(ok('Μετά την επανάληψη'));
  });

  it('απορρίπτει μη έγκυρο αριθμό σελίδας (ακέραιος, κάτω, πάνω) χωρίς να φτάνει στη σελίδα', async () => {
    const canvas = kanvas();
    const { pyli, createWorker } = await nea_topiko_ocr();
    const worker = { recognize: vi.fn().mockResolvedValue({ data: { text: 'Σελίδα 1' } }), terminate: vi.fn() };
    createWorker.mockResolvedValue(worker as unknown as Awaited<ReturnType<typeof createWorker>>);
    const getDocument = await ruthmise_ocr_se_pdf(canvas);
    const selides_prin = pdfDocument.getPage.mock.calls.length;
    const minima = 'Ο αριθμός σελίδας για το OCR δεν είναι έγκυρος.';

    for (const arithmos of [1.5, 0, 10]) {
      expect(await pyli.anagnorise_pdf_selida(PDF_BYTES, arithmos)).toEqual(
        apotyxia('MI_EGKYRO_SXIMA', minima),
      );
    }
    // μόνο η έγκυρη σελίδα 1 ζητά σελίδα από το έγγραφο
    expect(await pyli.anagnorise_pdf_selida(PDF_BYTES, 1)).toEqual(ok('Σελίδα 1'));
    expect(pdfDocument.getPage.mock.calls.length - selides_prin).toBe(1);
    expect(getDocument).toHaveBeenCalled();
  });

  it('πετάει σφάλμα όταν ο καμβάς δεν έχει context', async () => {
    const canvas = kanvas(false);
    const { pyli, createWorker } = await nea_topiko_ocr();
    await ruthmise_ocr_se_pdf(canvas);

    const apotelesma = await pyli.anagnorise_pdf_selida(PDF_BYTES, 1);

    expect(apotelesma).toEqual(apotyxia('MI_YPOSTIRIZOMENO', 'Δεν είναι διαθέσιμος καμβάς για το τοπικό OCR.'));
    // χωρίς καμβά δεν ξεκινά ούτε ο worker
    expect(createWorker).not.toHaveBeenCalled();
  });

  it('πετάει σφάλμα όταν δεν φορτώνει η βιβλιοθήκη pdfjs', async () => {
    const { pyli } = await nea_topiko_ocr();
    const getDocument = vi.mocked((await import('pdfjs-dist')).getDocument);
    const klisis_prin = getDocument.mock.calls.length;
    const etimose = await import('../provoli-pdf/pdf-ypiresies.js');
    vi.mocked(etimose.etimose_pdfjs).mockResolvedValue(apotyxia('MI_YPOSTIRIZOMENO', 'Η βιβλιοθήκη προβολής PDF δεν φορτώθηκε.'));

    const apotelesma = await pyli.anagnorise_pdf_selida(PDF_BYTES, 1);

    expect(apotelesma).toEqual(apotyxia('MI_YPOSTIRIZOMENO', 'Η βιβλιοθήκη προβολής PDF δεν φορτώθηκε.'));
    expect(getDocument.mock.calls.length).toBe(klisis_prin);
  });

  it('πετάει σφάλμα όταν περνάει το pdfjs', async () => {
    const { pyli } = await nea_topiko_ocr();
    const getDocument = vi.mocked((await import('pdfjs-dist')).getDocument);
    getDocument.mockImplementation(() => {
      throw new Error('Δεν ανοίγει το PDF');
    });

    const etimose = await import('../provoli-pdf/pdf-ypiresies.js');
    vi.mocked(etimose.etimose_pdfjs).mockResolvedValue(ok(undefined));

    const apotelesma = await pyli.anagnorise_pdf_selida(PDF_BYTES, 1);
    expect(apotelesma).toEqual(apotyxia('MI_EGKYRO_SXIMA', 'Το τοπικό OCR απέτυχε στη σελίδα 1.'));
  });
});
