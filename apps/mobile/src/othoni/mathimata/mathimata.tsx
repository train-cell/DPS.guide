import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { IonButton, IonProgressBar } from '@ionic/react';
import type { Mathima, Arxeio } from '@dps/core';
import { Karta, OloniKatastasis, Pilegma, ProskelesioOmonimas } from '../../koinima/index.js';
import type { Katastasi } from '../../kathstasi/index.js';
import { fortosi, sfalma } from '../../kathstasi/index.js';
import { xrisiPeriballontos } from '../../periballon/index.js';
import { katagrapse_leitner_apantisi, xrisiApothekisis } from '../../apothiki/index.js';
import { analise_odigo_md, fortose_mathimata_apo_apothiki } from '../../ypiresies/index.js';
import { diadromi_sto_profil } from '../../ypiresies/profil.js';
import { topiki_imerominia_iso } from '@dps/core';
import { analise_erwtisi_autoelegchou } from '../odigos/odigos.js';
import {
  epanasygxronise_mathimata_apo_apothiki,
  type ProodosSygxronismouEvent,
} from '../../ypiresies/syndesi-eclass.js';
import {
  fortose_eurethrio,
  fortose_simeioseis_arxeion,
  type SimeiosiArxeiou,
} from '../../provoli-pdf/provoli-ypiresies.js';
import { katagrapse_tilemetria, me_tilemetria } from '../../tilemetria/tilemetria.js';
import { FwnitikiKarta } from './fwnitiki-karta.js';

/** Μετατρέπει μέγεθος byte σε ευανάγνωστη μορφή KB/MB. */
export function morfopoiise_megethos_arxeiou(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return 'Άγνωστο';
  }
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb.toFixed(1)} KB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

/** Προβολή δέντρου αρχείων μαθήματος με συνδέσμους προς το PDF reader. */
export function DentroArxeionMathimatos({
  mathima,
}: {
  readonly mathima: Mathima;
}) {
  const periballon = xrisiPeriballontos();
  const { rytheseis } = xrisiApothekisis();
  const profilId = rytheseis.energoProfilId;
  const [arxeia, setArxeia] = useState<readonly Arxeio[]>([]);
  const [simeioseis, setSimeioseis] = useState<ReadonlyMap<string, SimeiosiArxeiou>>(new Map());
  const [fortonei, setFortonei] = useState(true);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fortose_eurethrio(periballon.apothiki, mathima.kodikos, profilId),
      fortose_simeioseis_arxeion(periballon.apothiki, mathima.kodikos, profilId),
    ]).then(([apotelema, neesSimeioseis]) => {
      if (active) {
        setSimeioseis(neesSimeioseis);
        if (apotelema.ok) {
          setArxeia(apotelema.timi);
        }
        setFortonei(false);
      }
    });
    return () => {
      active = false;
    };
  }, [periballon.apothiki, mathima, profilId]);

  if (fortonei || arxeia.length === 0) {
    return null;
  }

  return (
    <div className="mathima-dentro-arxeion" data-testid={`mathima-dentro-arxeion-${mathima.kodikos}`}>
      <span className="dentro-arxeion-titlos">Έγγραφα &amp; Αρχεία ({arxeia.length})</span>
      <ul className="dentro-arxeion-lista">
        {arxeia.map((arxeio) => {
          const onomaArxeiou = arxeio.diadromi.split('/').pop() || arxeio.id;
          const simeiosi = simeioseis.get(arxeio.id);
          return (
            <li key={arxeio.id} className="dentro-arxeio-stoixeio">
              <Link
                to={`/provoli/${encodeURIComponent(arxeio.id)}/1`}
                className="dentro-arxeio-link"
                data-testid="arxeio-pdf-link"
              >
                <span className="arxeio-onoma">📄 {onomaArxeiou}</span>
                <span className="arxeio-megethos">{morfopoiise_megethos_arxeiou(arxeio.megethos)}</span>
              </Link>
              {simeiosi && (
                <p className="arxeio-simeiosi" data-testid="arxeio-simeiosi">
                  {simeiosi.katastasi === 'apotyxia' ? '⚠️ Δεν διαβάστηκε' : 'Χωρίς ανάλυση κειμένου'}
                  {simeiosi.aitia ? `: ${simeiosi.aitia}` : ''}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Ετικέτα που σημαίνει ότι το μάθημα είναι ήδη συγχρονισμένο. */
export const MINIMA_SYNXRONISMENOU = 'Συγχρονισμένο';

/** Υπότιτλος της οθόνης με τα μαθήματα του χρήστη. */
export const YPOKEIMENO_MATHIMATON = 'Τα μαθήματά σου, όπως τα βλέπει το eClass.';

/** Μήνυμα κενής λίστας με οδηγίες, όχι απλώς «τίποτα». */
export const MINIMA_KENOY_LISTAS = 'Δεν έχεις εγγραφεί σε κανένα μάθημα ακόμη. Ξεκίνα από την αρχική σελίδα.';

/** Μήνυμα όταν η λίστα μαθημάτων δεν φορτώθηκε. */
export const MINIMA_SFALMATOS_LISTAS = 'Δεν ήταν δυνατή η φόρτωση των μαθημάτων από το eClass.';

/** Κωδικός σφάλματος δικτύου, κοινός σε όλα τα φορτωτά δεδομένα. */
export const KODIKOS_SFALMATOS_DIKTYOU = 'DIKTYO';

/** Στάδια της διαδικασίας συγχρονισμού από το LMS. */
export const STADIA_SYGXRONISMOU: readonly string[] = [
  'Σύνδεση στο LMS & ανάκτηση λίστας μαθημάτων...',
  'Έλεγχος νέων αρχείων & λήψη...',
  'Κρυπτογράφηση & αποθήκευση στο vault...',
];

/** Ιδιότητες προόδου συγχρονισμού. */
export interface ProodosSygxronismouProps {
  readonly stadio?: number;
  readonly pososto?: number;
  /** Πραγματικό μήνυμα τρέχοντος βήματος (π.χ. «Συγχρονισμός CS101 (1 από 2)...»). */
  readonly keimeno?: string;
  /** Αν true και δεν έχει δοθεί pososto, εμφανίζει indeterminate μπάρα αντί ψεύτικου %. */
  readonly aoristo?: boolean;
}

/** Component αναλυτικής προόδου συγχρονισμού με πραγματικά γεγονότα (χωρίς ψεύτικο timer). */
export function ProodosSygxronismou({
  stadio = 1,
  pososto,
  keimeno,
  aoristo = false,
}: ProodosSygxronismouProps) {
  const trexonStadio = Math.max(1, Math.min(STADIA_SYGXRONISMOU.length, stadio));
  const telikoPososto = pososto !== undefined
    ? Math.max(0, Math.min(100, Math.round(pososto)))
    : aoristo
      ? undefined
      : Math.round((trexonStadio / STADIA_SYGXRONISMOU.length) * 100);
  const trexonKeimeno = keimeno ?? STADIA_SYGXRONISMOU[trexonStadio - 1] ?? STADIA_SYGXRONISMOU[0];

  return (
    <div
      className="proodos-sygxronismou-kouti"
      data-testid="mathimata-proodos-sygxronismou"
      role="status"
      aria-live="polite"
    >
      <div className="proodos-sygxronismou-kefali">
        <span className="proodos-sygxronismou-stadio-titlos">
          Στάδιο {trexonStadio} από {STADIA_SYGXRONISMOU.length}
        </span>
        {telikoPososto !== undefined && (
          <span className="proodos-sygxronismou-pososto" data-testid="proodos-pososto">
            {telikoPososto}%
          </span>
        )}
      </div>

      <div
        className="proodos-sygxronismou-mpara-periexon"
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

      <div className="proodos-sygxronismou-keimeno">
        {trexonKeimeno}
      </div>

      <ul className="proodos-sygxronismou-stadia-lista">
        {STADIA_SYGXRONISMOU.map((titlosStadiou, deiktis) => {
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

/** Κάρτα ενός μαθήματος που οδηγεί στον χάρτη ενοτήτων του με ακριβή κατάσταση συγχρονισμού. */
export function KartaMathimatos({
  mathima,
  einaiTrexon,
}: {
  readonly mathima: Mathima;
  readonly einaiTrexon?: boolean;
}) {
  const { allaxe_kodiko_mathimatos, kodikosMathimatos } = xrisiApothekisis();
  const energos = einaiTrexon ?? (kodikosMathimatos === mathima.kodikos);
  const statusLabel = mathima.katastasi_sygxronismou
    ? mathima.katastasi_sygxronismou
    : mathima.epilegmeno
      ? MINIMA_SYNXRONISMENOU
      : 'Εκκρεμεί';
  const einaiEpityxes = statusLabel === MINIMA_SYNXRONISMENOU;

  const akseis = (
    <div className="karta-mathimatos-akseis">
      {energos && <Pilegma entono keimeno="Ενεργό" />}
      {mathima.ects !== undefined && <Pilegma keimeno={`${mathima.ects} ECTS`} />}
      <Pilegma entono={einaiEpityxes} keimeno={statusLabel} />
    </div>
  );

  const ypokeimeno = [
    mathima.kodikos,
    mathima.examino,
    mathima.kathigitis ? `Καθ.: ${mathima.kathigitis}` : undefined,
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <Link
      to="/xartis"
      data-testid="mathimata-karta"
      className="karta-mathimatos-link"
      onClick={() => {
        allaxe_kodiko_mathimatos(mathima.kodikos);
      }}
    >
      <Karta titlos={mathima.titlos} ypokeimeno={ypokeimeno} akseis={akseis} />
    </Link>
  );
}

/** Λίστα μαθημάτων με φόρτωση, κενό, σφάλμα και δεδομένα πάνω από το OloniKatastasis. */
export default function Mathimata() {
  const periballon = xrisiPeriballontos();
  const { kodikosMathimatos, rytheseis, ananeose } = xrisiApothekisis();
  const profilId = rytheseis.energoProfilId;
  const [katastasi, setKatastasi] = useState<Katastasi<readonly Mathima[]>>(fortosi<readonly Mathima[]>());
  const [prospatheies, setProspatheies] = useState(0);
  const [anazitisi, setAnazitisi] = useState('');
  const [filtro, setFiltro] = useState<'ola' | 'sygxronismena' | 'ekkremei'>('ola');
  const [sygxronizetai, setSygxronizetai] = useState(false);
  const [proodosEvent, setProodosEvent] = useState<ProodosSygxronismouEvent | null>(null);
  const [minimaSygxronismou, setMinimaSygxronismou] = useState<{
    readonly typos: 'epitychia' | 'sfalma';
    readonly keimeno: string;
  } | null>(null);
  const [emfanisiFwnitikis, setEmfanisiFwnitikis] = useState(false);
  const [fwnitikiErwtisi, setFwnitikiErwtisi] = useState<{
    readonly erwtisi: string;
    readonly apantisi: string;
    readonly ennoia: string;
    readonly lexeisKleidia: readonly string[];
  } | null>(null);
  const [sfalmaFwnitikis, setSfalmaFwnitikis] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const katagrapse_fwnitiki = async (ennoia: string, sosto: boolean): Promise<void> => {
    if (!kodikosMathimatos) return;
    setSfalmaFwnitikis(null);
    try {
      const res = await katagrapse_leitner_apantisi(
        periballon.apothiki,
        kodikosMathimatos,
        ennoia,
        sosto,
        topiki_imerominia_iso(periballon.rologi.tora()),
        profilId,
      );
      if (res.ok) await ananeose?.();
      else setSfalmaFwnitikis(res.sfalma.minima);
    } catch (aitia) {
      setSfalmaFwnitikis(aitia instanceof Error ? aitia.message : 'άγνωστη αιτία');
    }
  };

  useEffect(() => {
    if (!emfanisiFwnitikis || !kodikosMathimatos) {
      setFwnitikiErwtisi(null);
      return;
    }
    let active = true;
    void (async () => {
      const dir = diadromi_sto_profil(`${kodikosMathimatos}/.spoudes/odigoi`, profilId);
      const listed = await periballon.apothiki.lista(dir);
      if (!active || !listed.ok) {
        if (active) setFwnitikiErwtisi(null);
        return;
      }
      for (const path of listed.timi.filter((f) => f.endsWith('.md')).sort()) {
        const raw = await periballon.apothiki.diavase_keimeno(path);
        if (!active || !raw.ok) continue;
        const unitId = path.split('/').pop()?.replace(/\.md$/, '') ?? 'en';
        const parsed = analise_odigo_md(unitId, raw.timi);
        const firstLine = parsed?.tmimata.autoelegchos?.keimena[0];
        if (firstLine) {
          const qa = analise_erwtisi_autoelegchou(firstLine, 0, unitId);
          const keywords = qa.apantisi
            .split(/[\s.,;:!?()«»"']+/)
            .map((w) => w.trim().toLowerCase())
            .filter((w) => w.length >= 4)
            .slice(0, 5);
          if (active) {
            setFwnitikiErwtisi({
              erwtisi: qa.erwtisi,
              apantisi: qa.apantisi,
              ennoia: qa.ennoia,
              lexeisKleidia: keywords,
            });
          }
          return;
        }
      }
      if (active) setFwnitikiErwtisi(null);
    })();
    return () => {
      active = false;
    };
  }, [emfanisiFwnitikis, kodikosMathimatos, profilId, periballon.apothiki]);

  useEffect(() => {
    let zontas = true;
    void fortose_mathimata_apo_apothiki(periballon.apothiki, profilId)
      .then((apothike) => {
        if (zontas) {
          setKatastasi(apothike);
        }
      })
      .catch((sfalmaLoad) => {
        katagrapse_tilemetria('error', 'Apotyxia fortosis mathimaton apo apothiki', {
          sfalma: sfalmaLoad instanceof Error ? sfalmaLoad.message : String(sfalmaLoad),
        });
        if (zontas) {
          setKatastasi(sfalma({ kodikos: KODIKOS_SFALMATOS_DIKTYOU, minima: MINIMA_SFALMATOS_LISTAS }));
        }
      });
    return () => {
      zontas = false;
    };
  }, [periballon.apothiki, profilId, prospatheies]);

  const epanalipsi = useCallback(() => {
    setKatastasi(fortosi<readonly Mathima[]>());
    setProspatheies((prospathia) => prospathia + 1);
  }, []);

  const sygxronise = useCallback(async (epilegmenoiKodikoi?: readonly string[]) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setSygxronizetai(true);
    setProodosEvent({
      stadio: 1,
      trexon: 0,
      synolo: epilegmenoiKodikoi?.length ?? 0,
      minima: STADIA_SYGXRONISMOU[0] ?? 'Σύνδεση στο LMS...',
    });
    setMinimaSygxronismou(null);

    try {
      await me_tilemetria(
        'sygxronismos_mathimaton',
        async () => {
          const result = await epanasygxronise_mathimata_apo_apothiki(periballon, {
            ...(epilegmenoiKodikoi && epilegmenoiKodikoi.length > 0
              ? { epilegmenoi_kodikoi: epilegmenoiKodikoi }
              : {}),
            simatodotis: controller.signal,
            onProodos: (ev) => setProodosEvent(ev),
          });
          if (!result.ok) {
            setMinimaSygxronismou({ typos: 'sfalma', keimeno: result.sfalma.minima });
            return;
          }
          const refreshed = await fortose_mathimata_apo_apothiki(periballon.apothiki, profilId);
          setKatastasi(refreshed);
          await ananeose?.();
          const apotyxies = result.timi.filter((m) => m.katastasi_sygxronismou?.startsWith('Αποτυχία'));
          setMinimaSygxronismou({
            typos: apotyxies.length > 0 ? 'sfalma' : 'epitychia',
            keimeno: apotyxies.length > 0
              ? `Ο συγχρονισμός ολοκληρώθηκε με ${apotyxies.length} αποτυχίες (${apotyxies.map((m) => m.kodikos).join(', ')}). Μπορείς να επαναλάβεις μόνο τα αποτυχημένα.`
              : `Ο συγχρονισμός ολοκληρώθηκε για ${result.timi.length} μαθήματα.`,
          });
        },
        { onoma_leitourgias: 'sygxronise' }
      );
    } catch {
      setMinimaSygxronismou({
        typos: 'sfalma',
        keimeno: 'Ο συγχρονισμός απέτυχε. Έλεγξε τη σύνδεση και δοκίμασε ξανά.',
      });
    } finally {
      abortRef.current = null;
      setSygxronizetai(false);
    }
  }, [periballon, profilId, ananeose]);

  const apotyxhmenaMathimata =
    katastasi.katastasi === 'etimo'
      ? katastasi.dedomena
          .filter((m) => m.katastasi_sygxronismou?.startsWith('Αποτυχία'))
          .map((m) => m.kodikos)
      : [];

  const kenoCta = (
    <Link to="/proedri" className="pilegma pilegma-entono" data-testid="mathimata-keno-cta">
      Σύνδεση στο eClass →
    </Link>
  );

  const realPososto =
    proodosEvent && proodosEvent.synolo > 0 && proodosEvent.trexon > 0
      ? Math.round((proodosEvent.trexon / proodosEvent.synolo) * 100)
      : undefined;

  return (
    <div className="episkefsi" data-testid="mathimata-ekran">
      <ProskelesioOmonimas titlos="Μαθήματα" ypokeimeno={YPOKEIMENO_MATHIMATON} />
      <div className="mathimata-sygxronismos" data-testid="mathimata-sygxronismos">
        <IonButton type="button" onClick={() => void sygxronise()} disabled={sygxronizetai}>
          {sygxronizetai ? 'Συγχρονισμός σε εξέλιξη…' : 'Συγχρονισμός από LMS'}
        </IonButton>
        {sygxronizetai && (
          <IonButton
            type="button"
            fill="outline"
            data-testid="mathimata-sygxronismos-akyrosi"
            onClick={() => abortRef.current?.abort()}
          >
            Ακύρωση
          </IonButton>
        )}
        {!sygxronizetai && apotyxhmenaMathimata.length > 0 && (
          <IonButton
            type="button"
            fill="outline"
            data-testid="mathimata-retry-failed"
            onClick={() => void sygxronise(apotyxhmenaMathimata)}
          >
            Επανάληψη αποτυχημένων ({apotyxhmenaMathimata.length})
          </IonButton>
        )}
        <button
          type="button"
          className="pilegma pilegma-entono"
          data-testid="mathimata-toggle-voice-btn"
          onClick={() => setEmfanisiFwnitikis((p) => !p)}
          aria-expanded={emfanisiFwnitikis}
        >
          {emfanisiFwnitikis ? 'Απόκρυψη Φωνητικής' : '🎙️ Φωνητική Εξέταση'}
        </button>
        {emfanisiFwnitikis && (
          fwnitikiErwtisi !== null ? (
            <FwnitikiKarta
              erwtisi={fwnitikiErwtisi.erwtisi}
              stoxosApantisi={fwnitikiErwtisi.apantisi}
              lexeisKleidia={fwnitikiErwtisi.lexeisKleidia}
              ennoia={fwnitikiErwtisi.ennoia}
              onEpityxia={() => void katagrapse_fwnitiki(fwnitikiErwtisi.ennoia, true)}
              onApotyxia={() => void katagrapse_fwnitiki(fwnitikiErwtisi.ennoia, false)}
            />
          ) : (
            <div data-testid="mathimata-voice-empty">
              <Karta
                titlos="Φωνητική Εξέταση"
                ypokeimeno="Δεν υπάρχουν ακόμη ερωτήσεις αυτοελέγχου για το επιλεγμένο μάθημα. Δημιούργησε πρώτα έναν οδηγό μελέτης στον Χάρτη."
              />
            </div>
          )
        )}
        {emfanisiFwnitikis && sfalmaFwnitikis !== null && (
          <p role="alert" data-testid="mathimata-voice-sfalma">
            Η απάντησή σου δεν αποθηκεύτηκε: {sfalmaFwnitikis}
          </p>
        )}
        {sygxronizetai && (
          <ProodosSygxronismou
            stadio={proodosEvent?.stadio ?? 1}
            aoristo={realPososto === undefined}
            {...(realPososto !== undefined ? { pososto: realPososto } : {})}
            {...(proodosEvent?.minima ? { keimeno: proodosEvent.minima } : {})}
          />
        )}
        {minimaSygxronismou !== null && !sygxronizetai && (
          <p role={minimaSygxronismou.typos === 'sfalma' ? 'alert' : 'status'}>
            {minimaSygxronismou.keimeno}
          </p>
        )}
      </div>
      <OloniKatastasis
        katastasi={katastasi}
        adeioMinima={MINIMA_KENOY_LISTAS}
        adeioAksi={kenoCta}
        epanalipsi={epanalipsi}
      >
        {(mathimata) => {
          if (mathimata.length === 0) {
            return (
              <div className="odoni-lista" data-testid="mathimata-lista">
                <div className="mathimata-keno-kouti" data-testid="mathimata-keno-perioxi">
                  <Karta
                    titlos="Δεν υπάρχουν μαθήματα"
                    ypokeimeno={MINIMA_KENOY_LISTAS}
                    akseis={kenoCta}
                  />
                </div>
              </div>
            );
          }

          const kathara = anazitisi.trim().toLowerCase();
          const filtroMathimata = mathimata.filter((m) => {
            const tairiaseiKeimeno =
              kathara.length === 0 ||
              m.kodikos.toLowerCase().includes(kathara) ||
              m.titlos.toLowerCase().includes(kathara) ||
              (m.kathigitis && m.kathigitis.toLowerCase().includes(kathara));

            if (!tairiaseiKeimeno) {
              return false;
            }

            if (filtro === 'sygxronismena') {
              return m.epilegmeno || m.katastasi_sygxronismou === MINIMA_SYNXRONISMENOU;
            }
            if (filtro === 'ekkremei') {
              return !m.epilegmeno && m.katastasi_sygxronismou !== MINIMA_SYNXRONISMENOU;
            }
            return true;
          });

          return (
            <>
              {mathimata.length > 1 && (
                <div className="mathimata-anazitisi-kouti">
                  <input
                    type="search"
                    className="proedri-travla-gramma"
                    placeholder="🔍 Αναζήτηση μαθήματος (π.χ. ΠΛΗ, Αλγόριθμοι)..."
                    value={anazitisi}
                    onChange={(e) => setAnazitisi(e.target.value)}
                    aria-label="Αναζήτηση μαθήματος"
                  />
                  <div className="kapsoules-filtra-mpara">
                    <button
                      type="button"
                      className={filtro === 'ola' ? 'kapsoula-filtrou energi' : 'kapsoula-filtrou'}
                      onClick={() => setFiltro('ola')}
                    >
                      Όλα ({mathimata.length})
                    </button>
                    <button
                      type="button"
                      className={filtro === 'sygxronismena' ? 'kapsoula-filtrou energi' : 'kapsoula-filtrou'}
                      onClick={() => setFiltro('sygxronismena')}
                    >
                      Συγχρονισμένα
                    </button>
                    <button
                      type="button"
                      className={filtro === 'ekkremei' ? 'kapsoula-filtrou energi' : 'kapsoula-filtrou'}
                      onClick={() => setFiltro('ekkremei')}
                    >
                      Εκκρεμή
                    </button>
                  </div>
                </div>
              )}
              <div className="odoni-lista" data-testid="mathimata-lista">
                {filtroMathimata.length === 0 ? (
                  <Karta
                    titlos="Δεν βρέθηκαν μαθήματα"
                    ypokeimeno="Δεν υπάρχει μάθημα που να ταιριάζει με την αναζήτηση."
                  />
                ) : (
                  filtroMathimata.map((mathima) => (
                    <div
                      key={mathima.kodikos}
                      className="mathima-kartela"
                      data-testid={`mathima-kartela-${mathima.kodikos}`}
                    >
                      <KartaMathimatos
                        mathima={mathima}
                        einaiTrexon={mathima.kodikos === kodikosMathimatos}
                      />
                      <DentroArxeionMathimatos mathima={mathima} />
                    </div>
                  ))
                )}
              </div>
            </>
          );
        }}
      </OloniKatastasis>
    </div>
  );
}
