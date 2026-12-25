import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { IonButton, IonProgressBar } from '@ionic/react';
import type { Enotita, KatastasiMathisis, KoutiLeitner, PaketoKartonPayload } from '@dps/core';
import { topiki_imerominia_iso } from '@dps/core';
import { Karta, OloniKatastasis, Pilegma, ProskelesioOmonimas } from '../../koinima/index.js';
import { fortosi, type Katastasi } from '../../kathstasi/index.js';
import {
  fortose_proodho,
  grapse_proodho,
  katagrapse_checkin,
  katagrapse_leitner_apantisi,
  xrisiApothekisis,
} from '../../apothiki/index.js';
import { xrisiPeriballontos } from '../../periballon/index.js';
import { fortose_odigo_apo_apothiki, fortose_xartis_apo_apothiki } from '../../ypiresies/index.js';
import type { OdigosEnotitas } from '../../ypiresies/index.js';
import { LEKIKIA_TMIMATON, EPKEFALIDES_TMIMATON } from '../../ypiresies/index.js';
import { analise_parapompi, diadromi_provolis, stilise_parapompi } from '../../provoli-pdf/index.js';
import { useCourseAiPrivacy } from '../../ypiresies/ai-generation-approval.js';
import { generateCourseGuide } from '../../ypiresies/pipeline-analisis.js';
import { PROEPILOGI_GEMINI_MONTELO } from '../../ypiresies/ai-models.js';
import { entopise_paroxo_montelou } from '../../ypiresies/ai-providers.js';
import { diadromi_sto_profil } from '../../ypiresies/profil.js';
import type { ApotelesmaExetasis, AutoelegchosErwtisi as AutoelegchosExetasis } from '../../ypiresies/exetasi-simulator.js';
import { DEFAULT_OLLAMA_ENDPOINT, GEMINI_ENDPOINT } from '../../vault/runtime.js';
import { katagrapse_tilemetria, me_tilemetria } from '../../tilemetria/tilemetria.js';
import { DokimastikiExetasi } from './dokimastiki-exetasi.js';
import { Mnemonika } from './mnemonika.js';
import { AntallagiDeck } from './antallagi-deck.js';

/** Μία παραπομπή τμήματος οδηγού: tap ανοίγει το PDF στη σωστή σελίδα, αλλιώς μένει απλό κείμενο. */
export function ParapompiTmimatos({ parapompi }: { readonly parapompi: string }) {
  const navigate = useNavigate();
  const analise = analise_parapompi(parapompi);
  if (analise === null) {
    return <p className="odigos-parapompi">{parapompi}</p>;
  }
  const dromos = diadromi_provolis(analise);
  if (dromos === null) {
    return <p className="odigos-parapompi">{parapompi}</p>;
  }
  return (
    <button
      type="button"
      className="odigos-parapompi odigos-parapompi-koumpi"
      data-testid="odigos-parapompi"
      onClick={() => {
        navigate(dromos);
      }}
    >
      {stilise_parapompi(analise)}
    </button>
  );
}

/** Στάδια της διαδικασίας δημιουργίας οδηγού μελέτης. */
export const STADIA_DIMIOURGIAS_ODIGOU: readonly string[] = [
  'Ανάγνωση τοπικά αποθηκευμένου υλικού...',
  'Εξαγωγή εννοιών & λυμένων παραδειγμάτων...',
  'Σύνθεση οδηγού 7 ενοτήτων & παραπομπών...',
];

/** Ιδιότητες προόδου δημιουργίας οδηγού μελέτης. */
export interface ProodosDimiourgiasOdigouProps {
  readonly stadio?: number;
  readonly pososto?: number;
  readonly aoristo?: boolean;
}

/** Component πολυσταδιακής προόδου δημιουργίας οδηγού μελέτης (χωρίς ψεύτικο timer). */
export function ProodosDimiourgiasOdigou({
  stadio = 1,
  pososto,
  aoristo = false,
}: ProodosDimiourgiasOdigouProps) {
  const trexonStadio = Math.max(1, Math.min(STADIA_DIMIOURGIAS_ODIGOU.length, stadio));
  const telikoPososto = pososto !== undefined
    ? Math.max(0, Math.min(100, Math.round(pososto)))
    : aoristo
      ? undefined
      : Math.round((trexonStadio / STADIA_DIMIOURGIAS_ODIGOU.length) * 100);
  const trexonKeimeno = STADIA_DIMIOURGIAS_ODIGOU[trexonStadio - 1];

  return (
    <div
      className="proodos-analisis-plaisio"
      data-testid="odigos-proodos-analisis"
      role="status"
      aria-live="polite"
    >
      <div className="proodos-analisis-kefali">
        <span className="proodos-analisis-titlos">
          Ανάλυση &amp; Δημιουργία Οδηγού (Στάδιο {trexonStadio}/{STADIA_DIMIOURGIAS_ODIGOU.length})
        </span>
        {telikoPososto !== undefined && (
          <span className="proodos-analisis-pososto" data-testid="odigos-proodos-pososto">
            {telikoPososto}%
          </span>
        )}
      </div>

      <div
        className="proodos-mpara-kouti"
        role="progressbar"
        aria-valuenow={telikoPososto}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={trexonKeimeno}
      >
        {telikoPososto === undefined ? (
          <IonProgressBar type="indeterminate" />
        ) : (
          <IonProgressBar value={telikoPososto / 100} />
        )}
      </div>

      <div className="proodos-analisis-trexon-keimeno">
        {trexonKeimeno}
      </div>

      <ul className="proodos-analisis-stadia-lista">
        {STADIA_DIMIOURGIAS_ODIGOU.map((titlosStadiou, deiktis) => {
          const arithmos = deiktis + 1;
          const olokliromeno = trexonStadio > arithmos;
          const trexon = trexonStadio === arithmos;
          return (
            <li
              key={titlosStadiou}
              className={`proodos-stadio-stoixeio${olokliromeno ? ' olokliromeno' : ''}${trexon ? ' trexon' : ''}`}
            >
              <span className="proodos-stadio-simio">
                {olokliromeno ? '✓' : arithmos}
              </span>
              <span className="proodos-stadio-titlos">{titlosStadiou}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Επιστρέφει τη λεζάντα για το κουτί Leitner (1 έως 5). */
export function lezanta_leitner_koutioy(kouti?: number): string {
  if (kouti === 5) return 'Κουτί 5: Κατοχυρωμένη';
  if (kouti === 4) return 'Κουτί 4';
  if (kouti === 3) return 'Κουτί 3';
  if (kouti === 2) return 'Κουτί 2';
  return 'Κουτί 1';
}

/** Δεδομένα μίας ερώτησης αυτοελέγχου. */
export interface ErwtisiAutoelegchouDedomena {
  readonly erwtisi: string;
  readonly apantisi: string;
  readonly ennoia: string;
}

/** Αναλύει μία γραμμή αυτοελέγχου σε ερώτηση, απάντηση και έννοια. */
export function analise_erwtisi_autoelegchou(
  keimeno: string,
  index: number,
  enotitaId: string
): ErwtisiAutoelegchouDedomena {
  // Αφαίρεση τυχόν inline παραπομπής [[id:σελίδα]] από το τέλος της απάντησης
  const xorisParapompi = keimeno.replace(/\[\[\s*[^:[\]]+?\s*:\s*(?:(?:σελ\.?|σ\.?)\s*)?\d+(?:\s*[\u2013\u2014-]\s*\d+)?\s*\]\]/g, '').trim();
  const match = xorisParapompi.match(/^(.*?)(?:Απάντηση:)\s*(.*)$/s);
  let erwtisi = xorisParapompi;
  let apantisi = 'Ανατρέξτε στην αντίστοιχη πηγή της ενότητας.';
  if (match) {
    const q = match[1]?.trim();
    const a = match[2]?.trim();
    if (q) erwtisi = q;
    if (a) apantisi = a;
  }
  erwtisi = erwtisi.replace(/^Ερώτηση:\s*/i, '').trim();
  apantisi = apantisi.replace(/^[«"']\s*/, '').replace(/\s*[»"']$/, '').trim();
  const ennoia = erwtisi || `${enotitaId}-erwtisi-${index + 1}`;
  return { erwtisi, apantisi, ennoia };
}

export interface AutoelegchosErwtisiProps {
  readonly erwtisi: string;
  readonly apantisi: string;
  readonly ennoia: string;
  readonly arithmos: number;
  readonly kouti?: number;
  readonly onApantisi?: (sosto: boolean) => Promise<void> | void;
  readonly arxikaAnoixto?: boolean;
}

export function AutoelegchosErwtisi({
  erwtisi,
  apantisi,
  arithmos,
  kouti = 1,
  onApantisi,
  arxikaAnoixto = false,
}: AutoelegchosErwtisiProps) {
  const [anoixto, setAnoixto] = useState(arxikaAnoixto);
  const [ypovoli, setYpovoli] = useState(false);

  const xeirismosApantisis = async (sosto: boolean) => {
    setYpovoli(true);
    try {
      if (onApantisi) {
        await onApantisi(sosto);
      }
    } finally {
      setYpovoli(false);
    }
  };

  return (
    <div className="odigos-autoelegchos-kouti">
      <div className="odigos-autoelegchos-kefali">
        <p className="odigos-autoelegchos-erwtisi">
          <strong>Ερώτηση {arithmos}:</strong> {erwtisi}
        </p>
        <Pilegma keimeno={lezanta_leitner_koutioy(kouti)} entono={kouti === 5} />
      </div>
      <button
        type="button"
        className="pilegma odigos-autoelegchos-toggle"
        onClick={() => {
          setAnoixto((palio) => !palio);
        }}
      >
        {anoixto ? 'Απόκρυψη' : 'Εμφάνιση απάντησης'}
      </button>
      {anoixto && (
        <div className="odigos-autoelegchos-apantisi">
          <p>
            <strong>Απάντηση:</strong> {apantisi}
          </p>
        </div>
      )}
      <div className="odigos-autoelegchos-draseis">
        <button
          type="button"
          className="pilegma pilegma-entono odigos-autoelegchos-koumpi"
          data-testid="autoelegchos-apantisi-koumpi"
          disabled={ypovoli}
          onClick={() => {
            void xeirismosApantisis(true);
          }}
        >
          Το ήξερα
        </button>
        <button
          type="button"
          className="pilegma odigos-autoelegchos-koumpi"
          data-testid="autoelegchos-apantisi-koumpi"
          disabled={ypovoli}
          onClick={() => {
            void xeirismosApantisis(false);
          }}
        >
          Χρειάζομαι επανάληψη
        </button>
      </div>
    </div>
  );
}

export interface AutoelegchosAkordeonProps {
  readonly keimena: readonly string[];
  readonly kodikosMathimatos: string;
  readonly enotitaId: string;
}

export function AutoelegchosAkordeon({
  keimena,
  kodikosMathimatos,
  enotitaId,
}: AutoelegchosAkordeonProps) {
  const periballon = xrisiPeriballontos();
  const apothiki = xrisiApothekisis();
  const profilId = apothiki.rytheseis.energoProfilId;
  const [sfalmaApothikeusis, setSfalmaApothikeusis] = useState<string | null>(null);
  const [katastaseis, setKatastaseis] = useState<Record<string, KatastasiMathisis>>(() => {
    const arxiko: Record<string, KatastasiMathisis> = {};
    for (const item of apothiki.proodhos.katastasiMathisis ?? []) {
      arxiko[item.ennoia] = item;
    }
    return arxiko;
  });

  useEffect(() => {
    let mounted = true;
    if (!kodikosMathimatos) return;
    void fortose_proodho(periballon.apothiki, kodikosMathimatos, profilId).then((proodhos) => {
      if (mounted && proodhos.katastasiMathisis) {
        const mathisi = proodhos.katastasiMathisis;
        setKatastaseis((palies) => {
          const map = { ...palies };
          for (const item of mathisi) {
            map[item.ennoia] = item;
          }
          return map;
        });
      }
    });
    return () => {
      mounted = false;
    };
  }, [periballon.apothiki, kodikosMathimatos, profilId]);

  const xeirismosApantisisGiaEnnoia = async (ennoia: string, sosto: boolean) => {
    setSfalmaApothikeusis(null);
    if (kodikosMathimatos) {
      try {
        const simera = topiki_imerominia_iso(periballon.rologi.tora());
        const res = await katagrapse_leitner_apantisi(
          periballon.apothiki,
          kodikosMathimatos,
          ennoia,
          sosto,
          simera,
          profilId,
        );
        if (res.ok) {
          setKatastaseis((palies) => {
            const map = { ...palies };
            for (const item of res.timi) {
              map[item.ennoia] = item;
            }
            return map;
          });
          await apothiki.ananeose?.();
        } else {
          setSfalmaApothikeusis(res.sfalma.minima);
        }
      } catch (sfalma) {
        katagrapse_tilemetria('warn', 'Apotyxia katagrafis apantisis Leitner ston odigo', {
          kodikosMathimatos,
          sfalma: sfalma instanceof Error ? sfalma.message : String(sfalma),
        });
        setSfalmaApothikeusis('Η αποθήκευση της απάντησης απέτυχε.');
      }
      return;
    }
    const trexonKouti = katastaseis[ennoia]?.kouti ?? 1;
    const neoKouti = sosto ? ((Math.min(5, trexonKouti + 1) as KoutiLeitner)) : (1 as KoutiLeitner);
    setKatastaseis((palies) => ({
      ...palies,
      [ennoia]: {
        ennoia,
        kouti: neoKouti,
        epomeni_epanalipsi: '',
        sosta_seiri: sosto ? (palies[ennoia]?.sosta_seiri ?? 0) + 1 : 0,
      },
    }));
  };

  const erwtiseis = useMemo(() => {
    return keimena.map((keimeno, index) =>
      analise_erwtisi_autoelegchou(keimeno, index, enotitaId)
    );
  }, [keimena, enotitaId]);

  return (
    <div className="odigos-autoelegchos-lista">
      {sfalmaApothikeusis !== null && (
        <p role="alert" className="karta-ypokeimeno">{sfalmaApothikeusis}</p>
      )}
      {erwtiseis.map((e, index) => (
        <AutoelegchosErwtisi
          key={`${e.ennoia}-${index}`}
          arithmos={index + 1}
          erwtisi={e.erwtisi}
          apantisi={e.apantisi}
          ennoia={e.ennoia}
          kouti={katastaseis[e.ennoia]?.kouti ?? 1}
          onApantisi={(sosto) => xeirismosApantisisGiaEnnoia(e.ennoia, sosto)}
        />
      ))}
    </div>
  );
}

/** Οδηγός μελέτης της ενότητας από τη διαδρομή, με επιστροφή στον χάρτη και άσκηση στον tutor. */
export default function OdigosMeletis() {
  const params = useParams<{ enotitaId: string }>();
  const [searchParams] = useSearchParams();
  const enotitaId = params.enotitaId ?? '';
  const navigate = useNavigate();
  const periballon = xrisiPeriballontos();
  const apothiki = xrisiApothekisis();
  const mathimaParam = searchParams.get('mathima')?.trim() ?? '';
  const kodikosMathimatos = mathimaParam || apothiki.kodikosMathimatos;
  const [katastasi, setKatastasi] = useState<Katastasi<OdigosEnotitas>>(fortosi<OdigosEnotitas>());
  const [energiEnotita, setEnergiEnotita] = useState<Enotita | null>(null);
  const [minimaErgaleiou, setMinimaErgaleiou] = useState<string | null>(null);
  const [dimiourgeitai, setDimiourgeitai] = useState(false);
  const [stadioAnalisis, setStadioAnalisis] = useState(1);
  const abortRef = useRef<AbortController | null>(null);
  const profilId = apothiki.rytheseis.energoProfilId ?? '';

  useEffect(() => {
    if (mathimaParam && mathimaParam !== apothiki.kodikosMathimatos) {
      apothiki.allaxe_kodiko_mathimatos(mathimaParam);
    }
  }, [mathimaParam, apothiki]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [kodikosMathimatos, enotitaId, profilId]);
  const privacy = useCourseAiPrivacy(periballon.apothiki, kodikosMathimatos, kodikosMathimatos, profilId);
  const selectedModel = apothiki.rytheseis.onomaMontelou || PROEPILOGI_GEMINI_MONTELO;
  const selectedProvider = entopise_paroxo_montelou(selectedModel, apothiki.rytheseis.paroxosLlm);
  const selectedEndpoint = selectedProvider === 'gemini'
    ? GEMINI_ENDPOINT
    : (apothiki.rytheseis.urlOllama || DEFAULT_OLLAMA_ENDPOINT);
  const geminiSelected = selectedProvider === 'gemini';

  useEffect(() => {
    let mounted = true;
    setKatastasi(fortosi<OdigosEnotitas>());
    void Promise.all([
      fortose_odigo_apo_apothiki(
        periballon.apothiki,
        kodikosMathimatos,
        enotitaId,
        profilId || undefined,
      ),
      kodikosMathimatos
        ? fortose_xartis_apo_apothiki(periballon.apothiki, kodikosMathimatos, profilId || undefined)
        : Promise.resolve(null),
    ]).then(([apokrisis, xartisRes]) => {
      if (!mounted) return;
      setKatastasi(apokrisis);
      if (xartisRes && xartisRes.katastasi === 'etimo') {
        setEnergiEnotita(xartisRes.dedomena.enotites.find((e) => e.id === enotitaId) ?? null);
      } else {
        setEnergiEnotita(null);
      }
    });
    return () => {
      mounted = false;
    };
  }, [periballon.apothiki, kodikosMathimatos, enotitaId, profilId]);

  const dimiourgia_odigo = useCallback(async (): Promise<void> => {
    if (!kodikosMathimatos || !enotitaId || dimiourgeitai) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setDimiourgeitai(true);
    setStadioAnalisis(1);
    setKatastasi(fortosi<OdigosEnotitas>());

    try {
      await me_tilemetria(
        'dimiourgia_odigou',
        async () => {
          const result = await generateCourseGuide(
            periballon,
            kodikosMathimatos,
            enotitaId,
            selectedModel,
            privacy.authorizeGeneration,
            selectedProvider,
            { ...(profilId ? { profilId } : {}), endpoint: selectedEndpoint, signal: controller.signal },
          );
          if (controller.signal.aborted) return;
          if (!result.ok) {
            setKatastasi({ katastasi: 'sfalma', sfalma: result.sfalma });
            return;
          }
          setStadioAnalisis(3);
          const loaded = await fortose_odigo_apo_apothiki(
            periballon.apothiki,
            kodikosMathimatos,
            enotitaId,
            profilId || undefined,
          );
          if (controller.signal.aborted) return;
          setKatastasi(loaded);
          if (loaded.katastasi === 'adeio') {
            setKatastasi({ katastasi: 'sfalma', sfalma: { kodikos: 'MI_EGKYRO_SXIMA', minima: 'Ο οδηγός παράχθηκε αλλά δεν μπόρεσε να φορτωθεί.' } });
          }
        },
        { kodikosMathimatos, enotitaId, selectedModel, selectedProvider }
      );
    } catch (reason) {
      if (!controller.signal.aborted) {
        setKatastasi({
          katastasi: 'sfalma',
          sfalma: {
            kodikos: 'DIKTYO',
            minima: reason instanceof Error ? reason.message : 'Δεν δημιουργήθηκε ο οδηγός.',
          },
        });
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setDimiourgeitai(false);
      }
    }
  }, [dimiourgeitai, enotitaId, kodikosMathimatos, periballon, privacy.authorizeGeneration, profilId, selectedEndpoint, selectedModel, selectedProvider]);

  const arxikoTool = searchParams.get('tool');
  const [energoErgaleio, setEnergoErgaleio] = useState<'kanoniko' | 'exetasi' | 'mnemonika' | 'antallagi'>(
    arxikoTool === 'exetasi' || arxikoTool === 'mnemonika' || arxikoTool === 'antallagi' ? arxikoTool : 'kanoniko',
  );

  // Πραγματικές ερωτήσεις, όροι μνημονικών και flashcards από τον φορτωμένο οδηγό & χάρτη (D10: μηδέν placeholders)
  const realErwtiseis = useMemo<readonly AutoelegchosExetasis[]>(() => {
    if (katastasi.katastasi !== 'etimo') return [];
    const autoLines = katastasi.dedomena?.tmimata?.autoelegchos?.keimena ?? [];
    const parsed = autoLines
      .map((line, index) => analise_erwtisi_autoelegchou(line, index, enotitaId))
      .filter((item) => item.erwtisi.length > 0 && item.apantisi.length > 0);
    return parsed.map((item, idx) => ({
      erwtisi: item.erwtisi,
      apantisi: item.apantisi,
      ennoia: energiEnotita?.ennoies[idx] ?? energiEnotita?.ennoies[0] ?? item.ennoia,
      enotita_id: enotitaId,
    }));
  }, [katastasi, enotitaId, energiEnotita]);

  const realOroiMnemonikon = useMemo<readonly string[]>(() => {
    if (energiEnotita && energiEnotita.ennoies.length > 0) {
      return energiEnotita.ennoies;
    }
    if (katastasi.katastasi === 'etimo') {
      const terms = realErwtiseis.map((e) => e.ennoia).filter(Boolean);
      if (terms.length > 0) return terms;
      return katastasi.dedomena?.titlos ? [katastasi.dedomena.titlos] : [];
    }
    return [];
  }, [energiEnotita, katastasi, realErwtiseis]);

  const realPaketoDeck = useMemo<PaketoKartonPayload | undefined>(() => {
    if (katastasi.katastasi !== 'etimo' || realErwtiseis.length === 0) return undefined;
    return {
      id: `deck-${kodikosMathimatos || 'course'}-${enotitaId}`,
      titlos: `Κάρτες Μελέτης: ${katastasi.dedomena?.titlos ?? enotitaId}`,
      dimiourgithike: periballon.rologi.tora().toISOString(),
      kartes: realErwtiseis.map((q) => ({
        erwtisi: q.erwtisi,
        apantisi: q.apantisi,
        ennoia: q.ennoia,
      })),
    };
  }, [katastasi, realErwtiseis, kodikosMathimatos, enotitaId, periballon.rologi]);

  const xeirismosOloklirosisExetasis = useCallback(
    async (apotelesma: ApotelesmaExetasis) => {
      if (!kodikosMathimatos) return;
      const simera = topiki_imerominia_iso(periballon.rologi.tora());
      try {
        for (const item of apotelesma.analytikes_apantiseis) {
          const res = await katagrapse_leitner_apantisi(
            periballon.apothiki,
            kodikosMathimatos,
            item.ennoia,
            item.einai_sosto,
            simera,
            profilId || undefined,
          );
          if (!res.ok) throw new Error(res.sfalma.minima);
        }
        const trexousa = await fortose_proodho(periballon.apothiki, kodikosMathimatos, profilId || undefined);
        const istoriko = [
          ...(trexousa.apotelesmataExetaseon ?? []),
          {
            imerominia: simera,
            enotitaId,
            telikoSkor: apotelesma.teliko_skor,
            sostes: apotelesma.sostes_apantiseis,
            synolo: apotelesma.synolo_erwtiseon,
          },
        ];
        const saved = await grapse_proodho(
          periballon.apothiki,
          kodikosMathimatos,
          { ...trexousa, apotelesmataExetaseon: istoriko },
          profilId || undefined,
        );
        if (!saved.ok) throw new Error(saved.sfalma.minima);
        await katagrapse_checkin(
          periballon.apothiki,
          kodikosMathimatos,
          enotitaId,
          Math.max(5, apotelesma.synolo_erwtiseon * 2),
          apotelesma.epitixia,
          simera,
          profilId || undefined,
        );
        await apothiki.ananeose?.();
        setMinimaErgaleiou(`Το αποτέλεσμα (${apotelesma.teliko_skor}%) αποθηκεύτηκε στην πρόοδο και ενημέρωσε το Leitner.`);
      } catch (err) {
        setMinimaErgaleiou(
          `Αποτυχία αποθήκευσης αποτελέσματος εξέτασης: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    },
    [kodikosMathimatos, enotitaId, periballon.apothiki, periballon.rologi, profilId, apothiki],
  );

  const xeirismosEisagwgisDeck = useCallback(
    async (paketo: PaketoKartonPayload) => {
      if (!kodikosMathimatos) return;
      const safeDeckId = paketo.id.replace(/[^a-zA-Z0-9._-]/g, '_') || 'imported';
      const path = diadromi_sto_profil(
        `${kodikosMathimatos}/.spoudes/decks/${safeDeckId}.json`,
        profilId || undefined,
      );
      const saved = await periballon.apothiki.grapse_keimeno(path, JSON.stringify(paketo, null, 2));
      if (!saved.ok) {
        setMinimaErgaleiou(`Αποτυχία αποθήκευσης πακέτου καρτών: ${saved.sfalma.minima}`);
        return;
      }
      setMinimaErgaleiou(`Το πακέτο «${paketo.titlos}» (${paketo.kartes.length} κάρτες) αποθηκεύτηκε στο vault.`);
    },
    [kodikosMathimatos, periballon.apothiki, profilId],
  );

  const parametroi = new URLSearchParams({ enotita: enotitaId });
  const kseis = (
    <>
      <IonButton
        size="small"
        fill="outline"
        onClick={() => {
          navigate('/xartis');
        }}
        data-testid="odigos-episostrofh"
      >
        ← Χάρτης
      </IonButton>
      <IonButton
        size="small"
        onClick={() => {
          navigate(`/tutor?${parametroi.toString()}`);
        }}
        data-testid="odigos-tutor"
      >
        Άσκηση στον tutor
      </IonButton>
    </>
  );

  return (
    <div className="odigos-kyrio" data-testid="odigos-ekran">
      <ProskelesioOmonimas
        titlos={
          katastasi.katastasi === 'etimo' ? (katastasi.dedomena?.titlos ?? `Οδηγός ${enotitaId}`) : `Οδηγός ${enotitaId}`
        }
        ypokeimeno="Οδός μελέτης με παραπομπές στο υλικό."
        akseis={kseis}
      />

      <div className="odigos-ergaleia-mpara" role="toolbar" aria-label="Εργαλεία ενίσχυσης μελέτης">
        <button
          type="button"
          className={`pilegma${energoErgaleio === 'exetasi' ? ' pilegma-entono' : ''}`}
          data-testid="odigos-tool-exam"
          onClick={() => setEnergoErgaleio((p) => (p === 'exetasi' ? 'kanoniko' : 'exetasi'))}
        >
          🎯 Προσομοίωση Εξέτασης
        </button>
        <button
          type="button"
          className={`pilegma${energoErgaleio === 'mnemonika' ? ' pilegma-entono' : ''}`}
          data-testid="odigos-tool-mnemonika"
          onClick={() => setEnergoErgaleio((p) => (p === 'mnemonika' ? 'kanoniko' : 'mnemonika'))}
        >
          💡 Μνημονικά
        </button>
        <button
          type="button"
          className={`pilegma${energoErgaleio === 'antallagi' ? ' pilegma-entono' : ''}`}
          data-testid="odigos-tool-p2p"
          onClick={() => setEnergoErgaleio((p) => (p === 'antallagi' ? 'kanoniko' : 'antallagi'))}
        >
          📦 P2P Decks
        </button>
      </div>

      {minimaErgaleiou !== null && (
        <p role="status" className="karta-ypokeimeno">{minimaErgaleiou}</p>
      )}

      {energoErgaleio === 'exetasi' && (
        realErwtiseis.length > 0 && kodikosMathimatos ? (
          <DokimastikiExetasi
            kodikosMathimatos={kodikosMathimatos}
            erwtiseis={realErwtiseis}
            onOloklirosi={(res) => { void xeirismosOloklirosisExetasis(res); }}
          />
        ) : (
          <Karta
            titlos="Δεν υπάρχουν ακόμη ερωτήσεις εξέτασης"
            ypokeimeno="Δημιούργησε πρώτα τον οδηγό μελέτης αυτής της ενότητας ώστε οι ερωτήσεις να προκύψουν από το πραγματικό υλικό του μαθήματος."
          />
        )
      )}

      {energoErgaleio === 'mnemonika' && (
        <Mnemonika
          arxikoiOroi={realOroiMnemonikon}
          thema={energiEnotita?.titlos ?? (katastasi.katastasi === 'etimo' ? katastasi.dedomena.titlos : '')}
        />
      )}

      {energoErgaleio === 'antallagi' && (
        <AntallagiDeck
          {...(realPaketoDeck ? { trexwnPaketo: realPaketoDeck } : {})}
          onEisagwgiEpityxis={(paketo) => { void xeirismosEisagwgisDeck(paketo); }}
        />
      )}
      {katastasi.katastasi === 'adeio' ? (
        <Karta
          titlos="Δημιουργία οδηγού μελέτης"
          ypokeimeno="Αυτός ο οδηγός παράγεται όταν τον ζητήσεις από τα ήδη συγχρονισμένα αρχεία του μαθήματος."
          stoixeia={
            <div className="odoni-lista">
              {geminiSelected && (
                <label className="odoni-xeiris">
                  <input
                    type="checkbox"
                    checked={privacy.optIn}
                    disabled={privacy.loading || privacy.saving || !kodikosMathimatos}
                    onChange={(event) => void privacy.setOptIn(event.target.checked).catch((sfalma) => {
                      katagrapse_tilemetria('warn', 'Apotyxia allagis optIn privacy ston odigo', {
                        sfalma: sfalma instanceof Error ? sfalma.message : String(sfalma),
                      });
                    })}
                    data-testid="odigos-gemini-optin"
                  />
                  Επιτρέπω στο Gemini να λαμβάνει το υλικό αυτού του μαθήματος. Θα επιβεβαιώνω κάθε αποστολή ξεχωριστά.
                </label>
              )}
              {privacy.error !== null && <p role="alert" className="karta-ypokeimeno">{privacy.error}</p>}
              <button
                type="button"
                className="pilegma pilegma-entono"
                disabled={!kodikosMathimatos || dimiourgeitai || privacy.loading || privacy.saving || (geminiSelected && !privacy.optIn)}
                onClick={() => void dimiourgia_odigo()}
                data-testid="odigos-dimiourgia"
              >
                {'Δημιουργία οδηγού'}
              </button>
              {!kodikosMathimatos && <p role="status">Επίλεξε και συγχρόνισε πρώτα ένα μάθημα.</p>}
            </div>
          }
        />
      ) : katastasi.katastasi === 'fortosi' ? (
        <OloniKatastasis katastasi={katastasi} />
      ) : katastasi.katastasi === 'sfalma' ? (
        <Karta
          titlos="Δεν φορτώθηκε ο οδηγός"
          ypokeimeno={katastasi.sfalma.minima}
          stoixeia={
            <div className="odoni-lista">
              {geminiSelected && (
                <label className="odoni-xeiris">
                  <input
                    type="checkbox"
                    checked={privacy.optIn}
                    disabled={privacy.loading || privacy.saving || !kodikosMathimatos}
                    onChange={(event) => void privacy.setOptIn(event.target.checked).catch((sfalma) => {
                      katagrapse_tilemetria('warn', 'Apotyxia allagis optIn privacy ston odigo', {
                        sfalma: sfalma instanceof Error ? sfalma.message : String(sfalma),
                      });
                    })}
                    data-testid="odigos-gemini-optin"
                  />
                  Επιτρέπω στο Gemini να λαμβάνει το υλικό αυτού του μαθήματος. Θα επιβεβαιώνω κάθε αποστολή ξεχωριστά.
                </label>
              )}
              {privacy.error !== null && <p role="alert" className="karta-ypokeimeno">{privacy.error}</p>}
              <button type="button" className="pilegma" onClick={() => void dimiourgia_odigo()} disabled={dimiourgeitai || privacy.loading || privacy.saving || (geminiSelected && !privacy.optIn)}>Δημιουργία ξανά</button>
            </div>
          }
        />
      ) : (
        <>
          {privacy.error !== null && <p role="alert" className="karta-ypokeimeno">{privacy.error}</p>}
          <OloniKatastasis katastasi={katastasi}>
            {(odigos) => {
              if (!odigos || !odigos.tmimata) return null;
              return (
                <>
                  {LEKIKIA_TMIMATON.map((kleidi) => {
                    const tmima = odigos.tmimata[kleidi];
                    if (!tmima) return null;
                    return (
                      <section key={kleidi}>
                        <h2 className="odigos-epikefalida" data-testid="odigos-epikefalida">
                          {EPKEFALIDES_TMIMATON[kleidi]}
                        </h2>
                        {kleidi === 'autoelegchos' ? (
                          <AutoelegchosAkordeon
                            keimena={tmima.keimena}
                            kodikosMathimatos={kodikosMathimatos}
                            enotitaId={enotitaId}
                          />
                        ) : (
                          <div className="odigos-paragrafos">
                            {tmima.keimena.map((keimeno) => (
                              <p key={keimeno}>{keimeno}</p>
                            ))}
                          </div>
                        )}
                        <ParapompiTmimatos parapompi={tmima.parapompi} />
                      </section>
                    );
                  })}
                </>
              );
            }}
          </OloniKatastasis>
        </>
      )}
      {dimiourgeitai && (
        <ProodosDimiourgiasOdigou
          stadio={stadioAnalisis}
          aoristo
        />
      )}
      {privacy.dialog}
    </div>
  );
}
