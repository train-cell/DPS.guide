import { useCallback, useEffect, useMemo, useState } from 'react';
import type { MouseEvent as GeventoPedomati } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Enotita, ErgasiaImaras, Mathima, XartisMathimatos } from '@dps/core';
import { topiki_imerominia_iso, ypologise_streak_me_pagwma } from '@dps/core';
import { xrisiApothekisis } from '../../apothiki/index.js';
import {
  allaxe_aristeia,
  katagrapse_checkin,
  katagrapse_pagoma_streak,
  pare_programma_profil,
} from '../../apothiki/index.js';
import { xrisiPeriballontos } from '../../periballon/index.js';
import {
  Karta,
  MetrikosRing,
  OloniKatastasis,
  Pilegma,
  ProskelesioOmonimas,
} from '../../koinima/index.js';
import { fortosi, xoris_katastasi, type Katastasi } from '../../kathstasi/index.js';
import {
  fortose_mathimata_apo_apothiki,
  fortose_xartis_apo_apothiki,
  lepita_aristeias,
  pososto_aristeias,
} from '../../ypiresies/index.js';
import { EikonidioPanepistimiou, PANEPISTIMIA_LISTA } from '../../design/eikonidia-panepistimion.js';
import type { PanepistimioId } from '../../design/eikonidia-panepistimion.js';
import { stilise_imerominia } from '../../programma/programma-vohthia.js';
import { draft_apo_rytheseis } from '../../programma/programma.js';
import {
  fortose_dedomena_planou,
  ypologise_koino_programma,
  type DedomenaMathimatosPlanou,
} from '../../programma/koino-programma.js';
import { diadromi_odigou } from '../../navigasi/dromoi.js';
import { GapRadar } from './gap-radar.js';
import { StreakFreezeModal } from './streak-freeze-modal.js';
import { EpivevaiosiProfil } from '../rythisies/epivevaiosi-profil.js';

export { GapRadar, StreakFreezeModal };

/** Πόσες ενότητες του χάρτη προτείνονται ως στόχοι της ημέρας. */
const PLITOS_STOCHOIS = 3;

/** Κείμενο πότε η ενότητα δεν έχει εκτιμώμενη διάρκεια. */
const LEPTA_CHORIS_EKTIMISI = 'χωρίς εκτίμηση';

/** Κείμενο του κουμπιού σήμανσης όσο η ενότητα δεν έχει ολοκληρωθεί. */
export const KEIMENO_STOXOU = 'Σημείωση ως ολοκληρωμένη';

/** Κείμενο του κουμπιού σήμανσης όταν η ενότητα έχει ολοκληρωθεί. */
export const KEIMENO_TELIOU = 'Ολοκληρώθηκε';

/** Ιδιότητες των μπλοκ της οθόνης Σήμερα, που παίρνουν έτοιμες ενότητες. */
export interface SimeraEnotitesProps {
  readonly enotites: readonly Enotita[];
}

/** Δακτύλιος προόδου μαθήματος: συνολικά λεπτά μελέτης και ποσοστό από τις αποθηκευμένες ολοκληρώσεις. */
export function MetrikesSimeras({ enotites }: SimeraEnotitesProps) {
  const apothiki = xrisiApothekisis();
  const telies = apothiki.proodhos.aristeiesEnotiton;
  const synolika_leqta = lepita_aristeias(enotites);
  const pososto = pososto_aristeias(enotites, telies);

  return (
    <div data-testid="simera-daiktylos">
      <Karta
        titlos="Πρόοδος μαθήματος"
        ypokeimeno={`${synolika_leqta} λεπτά αναμένουν στο σύνολο του μαθήματος`}
        stoixeia={
          <div className="karta-metrika">
            <MetrikosRing
              pososto={pososto}
              ypokeimeno={`${telies.length} από ${enotites.length} ολοκληρωμένες ενότητες`}
              ariaEtiketa="Πρόοδος μαθήματος"
            />
          </div>
        }
      />
    </div>
  );
}

/** Κάρτα Knowledge Gap Radar: διάγραμμα ετοιμότητας ύλης και εντοπισμός κενών γνώσης. */
export function RadarEtoimotitasSimeras({ enotites }: SimeraEnotitesProps) {
  return (
    <div data-testid="simera-radar-perioxi">
      <Karta
        titlos="Διάγραμμα Ετοιμότητας Ύλης"
        ypokeimeno="Οπτική απεικόνιση κατανόησης και κάλυψης ανά ενότητα"
        stoixeia={
          <div className="karta-metrika">
            <GapRadar enotites={enotites} />
          </div>
        }
      />
    </div>
  );
}

/** Ιδιότητες μιας ενότητας-στόχου στην οθόνη Σήμερα. */
export interface StoxoiEnotitasProps {
  readonly enotita: Enotita;
  readonly kodikosMathimatos?: string | undefined;
  readonly tetagmeni: boolean;
  readonly allaxe_telia: (id: string) => Promise<void>;
}

/** Ενότητα-στόχος με τον δεσμό προς τον οδό μελέτης και το κουμπί σήμανσης ολοκλήρωσης. */
export function StoxosEnotitas({ enotita, kodikosMathimatos, tetagmeni, allaxe_telia }: StoxoiEnotitasProps) {
  const baseDromos = diadromi_odigou(enotita.id);
  const dromos =
    baseDromos !== null && kodikosMathimatos
      ? `${baseDromos}?mathima=${encodeURIComponent(kodikosMathimatos)}`
      : baseDromos;
  const simaProspatheias = useCallback(
    async (gevento: GeventoPedomati<HTMLButtonElement>): Promise<void> => {
      gevento.preventDefault();
      await allaxe_telia(enotita.id);
    },
    [allaxe_telia, enotita.id]
  );

  return (
    <div className="simera-stoxos" data-testid="simera-stochos">
      {dromos === null ? (
        <div>
          <span className="simera-stoxos-titlos">{enotita.titlos}</span>
          <p role="status">Η ενότητα έχει μη έγκυρο αναγνωριστικό και δεν μπορεί να ανοιχτεί.</p>
        </div>
      ) : (
        <Link to={dromos} className="simera-stoxos-titlos">
          {kodikosMathimatos ? `${kodikosMathimatos} · ${enotita.titlos}` : enotita.titlos}
        </Link>
      )}
      <div className="odoni-xeiris">
        <Pilegma
          keimeno={
            enotita.lepta_ektimisi === null
              ? LEPTA_CHORIS_EKTIMISI
              : `${enotita.lepta_ektimisi} λεπτά`
          }
        />
        <button
          type="button"
          className={`pilegma${tetagmeni ? ' pilegma-entono' : ''}`}
          aria-pressed={tetagmeni}
          data-testid="simera-telos"
          onClick={simaProspatheias}
        >
          {tetagmeni ? KEIMENO_TELIOU : KEIMENO_STOXOU}
        </button>
      </div>
    </div>
  );
}

/** Ιδιότητες της λίστας «Στοχοί σήμερα» (κοινός planner + προσαρμοστική fallback λίστα - D12). */
export interface StochoiSimerasProps extends SimeraEnotitesProps {
  readonly simerinesErgasies?: readonly ErgasiaImaras[] | undefined;
  readonly dedomenaPlanou?: readonly DedomenaMathimatosPlanou[] | undefined;
  readonly onAllaxeTeliaMathimatos?: ((kodikosMathimatos: string, enotitaId: string) => Promise<void>) | undefined;
}

/** Λίστα «Στοχοί σήμερα» από τον κοινό planner (EDF/προαπαιτούμενα/Leitner), απομονωμένη ανά (μάθημα, ενότητα) (D12). */
export function StochoiSimeras({
  enotites,
  simerinesErgasies,
  dedomenaPlanou,
  onAllaxeTeliaMathimatos,
}: StochoiSimerasProps) {
  const apothiki = xrisiApothekisis();
  const telies = apothiki.proodhos.aristeiesEnotiton;

  const epiloges: {
    readonly enotita: Enotita;
    readonly kodikosMathimatos?: string;
    readonly tetagmeni: boolean;
    readonly etiketa?: string;
    readonly leptaOverride?: number;
  }[] = [];

  if (simerinesErgasies && simerinesErgasies.length > 0) {
    const planouByCourse = new Map((dedomenaPlanou ?? []).map((m) => [m.kodikos, m] as const));
    const activeEnotitesById = new Map(enotites.map((e) => [e.id, e] as const));
    for (const ergasia of simerinesErgasies) {
      const courseData = planouByCourse.get(ergasia.kodikos_mathimatos);
      const isSameCourse =
        !ergasia.kodikos_mathimatos || ergasia.kodikos_mathimatos === apothiki.kodikosMathimatos;
      const matched =
        courseData?.enotites.find((e) => e.id === ergasia.enotita_id) ??
        (isSameCourse ? activeEnotitesById.get(ergasia.enotita_id) : undefined);
      const enotita: Enotita = matched ?? {
        id: ergasia.enotita_id,
        titlos: ergasia.titlos,
        piges: [],
        ennoies: [],
        proapaitoumenes: [],
        seira: 0,
        lepta_ektimisi: Math.round(ergasia.lepta),
        apodosi_exetasis: null,
      };
      const courseTelies = isSameCourse
        ? telies
        : (courseData?.aristeiesEnotiton ?? []);
      epiloges.push({
        enotita,
        ...(ergasia.kodikos_mathimatos ? { kodikosMathimatos: ergasia.kodikos_mathimatos } : {}),
        tetagmeni: courseTelies.includes(ergasia.enotita_id),
        etiketa: ergasia.eidos === 'epanalipsi' ? 'Επανάληψη' : 'Νέα ύλη',
        leptaOverride: Math.round(ergasia.lepta),
      });
    }
  } else {
    // Όταν δεν έχουν οριστεί ακόμη ημερομηνίες εξετάσεων: προτείνουμε τις επόμενες
    // μη ολοκληρωμένες ενότητες με τη σειρά τους (και αν όλες ολοκληρώθηκαν, τις πρώτες 3).
    const miOlokliromenes = enotites.filter((en) => !telies.includes(en.id));
    const pigi = miOlokliromenes.length > 0 ? miOlokliromenes : enotites;
    for (const enotita of pigi.slice(0, PLITOS_STOCHOIS)) {
      epiloges.push({
        enotita,
        ...(apothiki.kodikosMathimatos ? { kodikosMathimatos: apothiki.kodikosMathimatos } : {}),
        tetagmeni: telies.includes(enotita.id),
      });
    }
  }

  const stoichia = epiloges.map((item, idx) => (
    <StoxosEnotitas
      key={`${item.kodikosMathimatos ?? 'active'}::${item.enotita.id}-${item.etiketa ?? idx}`}
      enotita={
        item.leptaOverride !== undefined
          ? { ...item.enotita, lepta_ektimisi: item.leptaOverride }
          : item.enotita
      }
      kodikosMathimatos={
        item.kodikosMathimatos && item.kodikosMathimatos !== apothiki.kodikosMathimatos
          ? item.kodikosMathimatos
          : undefined
      }
      tetagmeni={item.tetagmeni}
      allaxe_telia={
        item.kodikosMathimatos &&
        item.kodikosMathimatos !== apothiki.kodikosMathimatos &&
        onAllaxeTeliaMathimatos
          ? (id) => onAllaxeTeliaMathimatos(item.kodikosMathimatos as string, id)
          : apothiki.allaxe_telia
      }
    />
  ));

  return (
    <div data-testid="simera-stoxoi">
      <Karta titlos="Στοχοί σήμερα" stoixeia={stoichia} />
    </div>
  );
}

/** Οθόνη «Σήμερα»: η αρχική καρτέλα με πρόοδο μαθήματος και τους προσαρμοστικούς στόχους της ημέρας. */
export function Simera() {
  const navigate = useNavigate();
  const apothiki = xrisiApothekisis();
  const periballon = xrisiPeriballontos();
  const profilId = apothiki.rytheseis.energoProfilId;
  const [katastasi, set_katastasi] = useState<Katastasi<XartisMathimatos>>(
    fortosi<XartisMathimatos>()
  );
  const [proseis, set_proseis] = useState(0);
  const [mathimata, setMathimata] = useState<readonly Mathima[]>([]);
  const [dedomenaPlanou, setDedomenaPlanou] = useState<readonly DedomenaMathimatosPlanou[]>([]);

  useEffect(() => {
    let zontas = true;
    void fortose_mathimata_apo_apothiki(periballon.apothiki, profilId).then((fortotiki) => {
      if (zontas) {
        setMathimata(fortotiki.katastasi === 'etimo' ? fortotiki.dedomena : []);
      }
    });
    return () => {
      zontas = false;
    };
    // Η καρτέλα μένει ζωντανή στο Ionic: το `proodhos` αλλάζει ταυτότητα σε κάθε `ananeose`
    // (sync, νέος χάρτης, check-in από άλλη οθόνη), οπότε ξαναδιαβάζονται μαθήματα και χάρτης.
  }, [periballon.apothiki, profilId, apothiki.proodhos]);

  useEffect(() => {
    let zontas = true;
    void fortose_dedomena_planou(periballon.apothiki, apothiki.rytheseis).then((dedomena) => {
      if (zontas) {
        setDedomenaPlanou(dedomena);
      }
    });
    return () => {
      zontas = false;
    };
  }, [periballon.apothiki, apothiki.rytheseis, apothiki.proodhos, proseis]);

  const epanalipsi = useCallback(() => {
    set_katastasi(fortosi<XartisMathimatos>());
    set_proseis((palies) => palies + 1);
  }, []);

  useEffect(() => {
    let zontas = true;
    void fortose_xartis_apo_apothiki(periballon.apothiki, apothiki.kodikosMathimatos, profilId).then(
      (fortotiki) => {
        if (zontas) {
          set_katastasi(fortotiki);
        }
      }
    );
    return () => {
      zontas = false;
    };
  }, [periballon.apothiki, apothiki.kodikosMathimatos, apothiki.proodhos, profilId, proseis]);

  const koinoPlanno = useMemo(() => {
    const draft = draft_apo_rytheseis(apothiki.rytheseis);
    return ypologise_koino_programma(dedomenaPlanou, draft, periballon.rologi);
  }, [dedomenaPlanou, apothiki.rytheseis, periballon.rologi]);

  const sygxronismena = mathimata.filter(
    (m) =>
      apothiki.rytheseis.mathimataSynch.includes(m.kodikos) ||
      m.katastasi_sygxronismou === 'Συγχρονισμένο' ||
      m.epilegmeno
  );

  const energo = mathimata.find((m) => m.kodikos === apothiki.kodikosMathimatos);

  const titlosEnergou = energo
    ? `${energo.kodikos} - ${energo.titlos}`
    : apothiki.kodikosMathimatos
      ? `${apothiki.kodikosMathimatos} - Μάθημα`
      : 'Δεν έχει επιλεγεί μάθημα';

  const panepistimioId = apothiki.rytheseis.panepistimioId as PanepistimioId;
  const panepistimio = PANEPISTIMIA_LISTA.find((p) => p.id === panepistimioId);

  const xartisDedomena = xoris_katastasi(katastasi);
  const telies = apothiki.proodhos.aristeiesEnotiton;
  const protiErgasia = koinoPlanno.simerinesErgasies[0];
  const protiKodikosMathimatos =
    protiErgasia?.kodikos_mathimatos || apothiki.kodikosMathimatos || (sygxronismena[0]?.kodikos ?? '');
  const protiMiOlokliromeni =
    protiErgasia?.enotita_id ??
    xartisDedomena?.enotites.find((e) => !telies.includes(e.id))?.id ??
    xartisDedomena?.enotites[0]?.id ??
    '';
  const baseDromosProtis = diadromi_odigou(protiMiOlokliromeni);
  const dromosProtisEnotitas =
    baseDromosProtis !== null
      ? protiKodikosMathimatos && protiKodikosMathimatos !== apothiki.kodikosMathimatos
        ? `${baseDromosProtis}?mathima=${encodeURIComponent(protiKodikosMathimatos)}`
        : baseDromosProtis
      : '/mathimata';

  const exetaseis = pare_programma_profil(apothiki.rytheseis).exetaseis;
  const simeraImerominia = topiki_imerominia_iso(periballon.rologi.tora());
  const mellontikesExetaseis = [...exetaseis]
    .filter((e) => (e.imerominia ?? '') >= simeraImerominia)
    .sort((a, b) => (a.imerominia as string).localeCompare(b.imerominia as string));
  const epomeniEksetasi = mellontikesExetaseis[0];
  const imeresGiaEksetasi = epomeniEksetasi
    ? Math.max(
        0,
        Math.ceil(
          (new Date(epomeniEksetasi.imerominia as string).getTime() -
            new Date(simeraImerominia).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : null;

  const [checkinLepta, setCheckinLepta] = useState(30);
  const [checkinMinima, setCheckinMinima] = useState<string | null>(null);
  const [checkinSfalma, setCheckinSfalma] = useState<string | null>(null);
  const [checkinEktelountai, setCheckinEktelountai] = useState(false);
  const [anoiktoStreakModal, setAnoiktoStreakModal] = useState(false);

  const checkins = apothiki.proodhos.checkins ?? [];
  const pagomenesImerominies = apothiki.proodhos.pagomenesImerominies ?? [];
  const streakPagwma = useMemo(
    () =>
      ypologise_streak_me_pagwma(
        checkins.map((c) => c.imerominia),
        pagomenesImerominies,
        simeraImerominia,
        Math.max(0, 2 - pagomenesImerominies.length),
      ),
    [checkins, pagomenesImerominies, simeraImerominia]
  );
  const seri = streakPagwma.trexwnStreak;
  const diathesimaFreezeTokens = Math.max(
    0,
    2 - pagomenesImerominies.length - streakPagwma.xrisimopoihmenaTokens,
  );

  const onAllaxeTeliaMathimatos = useCallback(
    async (kodikos: string, enotitaId: string) => {
      const courseData = dedomenaPlanou.find((m) => m.kodikos === kodikos);
      const yparxei = courseData?.aristeiesEnotiton.includes(enotitaId) ?? false;
      await allaxe_aristeia(periballon.apothiki, kodikos, enotitaId, !yparxei, profilId);
      set_proseis((p) => p + 1);
      await apothiki.ananeose?.();
    },
    [dedomenaPlanou, periballon.apothiki, profilId, apothiki],
  );

  const xeirismosCheckin = useCallback(async () => {
    setCheckinEktelountai(true);
    setCheckinMinima(null);
    setCheckinSfalma(null);
    try {
      const kodikos = protiKodikosMathimatos;
      const enotitaId = protiMiOlokliromeni || (xartisDedomena?.enotites[0]?.id ?? '');
      if (!kodikos || !enotitaId) {
        setCheckinSfalma('Επίλεξε και ανέλυσε πρώτα ένα μάθημα πριν καταγράψεις check-in μελέτης.');
        return;
      }
      await katagrapse_checkin(
        periballon.apothiki,
        kodikos,
        enotitaId,
        checkinLepta,
        false,
        simeraImerominia,
        profilId,
      );
      setCheckinMinima('Καταγράφηκε επιτυχώς!');
      await apothiki.ananeose?.();
      apothiki.allaxe_kodiko_mathimatos(kodikos);
    } catch (sf) {
      setCheckinSfalma(
        sf instanceof Error ? sf.message : 'Η καταγραφή μελέτης απέτυχε κατά την αποθήκευση.',
      );
    } finally {
      setCheckinEktelountai(false);
    }
  }, [
    apothiki,
    protiKodikosMathimatos,
    protiMiOlokliromeni,
    xartisDedomena,
    periballon.apothiki,
    checkinLepta,
    simeraImerominia,
    profilId,
  ]);

  const xeirismosXrisisToken = useCallback(async () => {
    const kodikos = apothiki.kodikosMathimatos || (sygxronismena[0]?.kodikos ?? '');
    if (!kodikos || diathesimaFreezeTokens <= 0) {
      setCheckinSfalma('Δεν υπάρχουν διαθέσιμα Freeze Tokens ή ενεργό μάθημα.');
      setAnoiktoStreakModal(false);
      return;
    }
    const res = await katagrapse_pagoma_streak(
      periballon.apothiki,
      kodikos,
      simeraImerominia,
      profilId,
    );
    if (!res.ok) {
      setCheckinSfalma(res.sfalma.minima);
    } else {
      await apothiki.ananeose?.();
      setCheckinMinima('Το Freeze Token αποθηκεύτηκε και προστάτευσε το σερί σου.');
    }
    setAnoiktoStreakModal(false);
  }, [apothiki, sygxronismena, diathesimaFreezeTokens, periballon.apothiki, simeraImerominia, profilId]);

  const xeirismosEnarxisBlitz = useCallback(() => {
    setAnoiktoStreakModal(false);
    if (protiMiOlokliromeni) {
      const target = diadromi_odigou(protiMiOlokliromeni);
      if (target !== null) {
        const alloMathima = protiKodikosMathimatos && protiKodikosMathimatos !== apothiki.kodikosMathimatos;
        navigate(`${target}?tool=exetasi${alloMathima ? `&mathima=${encodeURIComponent(protiKodikosMathimatos)}` : ''}`);
        return;
      }
    }
    setCheckinSfalma('Δημιούργησε πρώτα χάρτη και οδηγό ενότητας για να ξεκινήσεις Rapid Blitz Quiz.');
  }, [protiMiOlokliromeni, protiKodikosMathimatos, apothiki.kodikosMathimatos, navigate]);

  return (
    <div className="odoni-lista" data-testid="simera-ekran">
      <ProskelesioOmonimas
        titlos="Σήμερα"
        ypokeimeno="Η πρόοδός σου στο μάθημα, με μία ματιά"
        akseis={panepistimio !== undefined ? (
          <div className="simera-panepistimio-badge">
            <EikonidioPanepistimiou id={panepistimioId} megethos={18} />
            <span>{panepistimio.syntomiOnomasia}</span>
          </div>
        ) : undefined}
      />

      <EpivevaiosiProfil />

      <div className="simera-seri-karta">
        <div className="simera-seri-kefali">
          <span className="simera-seri-titlos" data-testid="simera-seri">
            {seri === 1 ? '🔥 1 μέρα σερί' : `🔥 Σερί μελέτης: ${seri} ημέρες`}
          </span>
          <span className="simera-seri-ypotitlos">
            {seri > 0
              ? `🔥 ${seri} ${seri === 1 ? 'μέρα' : 'μέρες'} σερί`
              : 'Κατάγραψε τη σημερινή σου μελέτη για να ξεκινήσεις το σερί!'}
          </span>
          <button
            type="button"
            className="pilegma pilegma-entono"
            data-testid="simera-streak-freeze-btn"
            onClick={() => setAnoiktoStreakModal(true)}
            aria-label="Διαχείριση παγώματος σερί και tokens"
          >
            ❄️ Πάγωμα / Διάσωση Σερί
          </button>
        </div>
      </div>

      <StreakFreezeModal
        anoikto={anoiktoStreakModal}
        trexwnStreak={streakPagwma.trexwnStreak}
        diathesimaTokens={diathesimaFreezeTokens}
        kindynosDiakopis={streakPagwma.kindynosDiakopis}
        onKleisimo={() => setAnoiktoStreakModal(false)}
        onXrisiToken={() => { void xeirismosXrisisToken(); }}
        onEnarxiBlitz={xeirismosEnarxisBlitz}
      />

      <div className="simera-checkin-karta">
        <div className="simera-checkin-header">
          <span className="simera-checkin-titlos">⚡ Γρήγορο Check-in Μελέτης</span>
          <span className="simera-checkin-perigrafi">
            Κατάγραψε τα λεπτά που μελέτησες σήμερα για να συνεχίσεις το σερί σου.
          </span>
        </div>
        <div className="simera-checkin-draseis">
          <input
            type="number"
            min={5}
            max={480}
            step={5}
            aria-label="Λεπτά μελέτης"
            className="simera-checkin-lepta"
            value={checkinLepta}
            onChange={(gevma) => setCheckinLepta(Number(gevma.target.value) || 0)}
          />
          <span className="odoni-xeiris-zeugos">λεπτά</span>
          <button
            type="button"
            className="pilegma pilegma-entono simera-checkin-koumpi"
            data-testid="simera-checkin"
            disabled={checkinEktelountai}
            onClick={() => {
              void xeirismosCheckin();
            }}
          >
            {checkinEktelountai ? 'Καταγραφή…' : 'Καταγραφή μελέτης'}
          </button>
          {checkinMinima !== null && (
            <span className="simera-checkin-minima" role="status">{checkinMinima}</span>
          )}
          {checkinSfalma !== null && (
            <span className="simera-checkin-minima" role="alert">{checkinSfalma}</span>
          )}
        </div>
      </div>

      <div className="simera-draseis-plegma">
        <Link to={dromosProtisEnotitas} className="simera-drasis-karta">
          <span className="simera-drasis-titlos">🚀 Μελέτη</span>
          <span className="simera-drasis-ypotitlos">{dromosProtisEnotitas !== '/mathimata' ? 'Συνέχιση επόμενης ενότητας' : 'Σύνδεση και συγχρονισμός μαθήματος'}</span>
        </Link>
        <Link to="/tutor" className="simera-drasis-karta">
          <span className="simera-drasis-titlos">🤖 AI Tutor</span>
          <span className="simera-drasis-ypotitlos">Ερωτήσεις &amp; Quiz</span>
        </Link>
        <Link to="/xartis" className="simera-drasis-karta">
          <span className="simera-drasis-titlos">🗺️ Ύλη</span>
          <span className="simera-drasis-ypotitlos">Χάρτης προόδου</span>
        </Link>
        <Link to="/programma" className="simera-drasis-karta">
          <span className="simera-drasis-titlos">📅 Πρόγραμμα</span>
          <span className="simera-drasis-ypotitlos">Εξεταστική &amp; Στόχοι</span>
        </Link>
      </div>

      {epomeniEksetasi !== undefined && (
        <Link to="/programma" className="simera-eksetasi-tile">
          <div className="simera-eksetasi-plirofories">
            <span className="simera-eksetasi-titlos">
              Επόμενη εξέταση: {epomeniEksetasi.kodikos_mathimatos}
            </span>
            <span className="simera-eksetasi-ypotitlos">
              {stilise_imerominia(epomeniEksetasi.imerominia) ?? epomeniEksetasi.imerominia}
            </span>
          </div>
          <div className="simera-eksetasi-imeres">
            <span>{imeresGiaEksetasi === 0 ? 'Σήμερα' : `${imeresGiaEksetasi}ημ.`}</span>
          </div>
        </Link>
      )}

      <div className="simera-energo-perioxhi">
        <div className="simera-energo-karta">
          <div className="simera-energo-header">
            <span className="simera-energo-etiketa">ΕΝΕΡΓΟ ΜΑΘΗΜΑ</span>
            <span className="simera-energo-titlos">{titlosEnergou}</span>
          </div>
          {sygxronismena.length > 1 && (
            <div className="kapsoules-filtra-mpara">
              {sygxronismena.map((m) => {
                const einaiEnergo = m.kodikos === apothiki.kodikosMathimatos;
                return (
                  <button
                    key={m.kodikos}
                    type="button"
                    className={einaiEnergo ? 'kapsoula-filtrou energi' : 'kapsoula-filtrou'}
                    onClick={() => {
                      apothiki.allaxe_kodiko_mathimatos(m.kodikos);
                    }}
                    aria-pressed={einaiEnergo}
                  >
                    {m.kodikos}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
      {koinoPlanno.sfalmaProgrammatos !== null && (
        <p role="alert" className="karta-ypokeimeno">{koinoPlanno.sfalmaProgrammatos}</p>
      )}
      <OloniKatastasis
        katastasi={katastasi}
        adeioMinima="Δεν υπάρχουν ενότητες για να προτείνουμε σήμερα."
        epanalipsi={epanalipsi}
      >
        {(xartis) => (
          <>
            <MetrikesSimeras enotites={xartis.enotites} />
            <RadarEtoimotitasSimeras enotites={xartis.enotites} />
            <StochoiSimeras
              enotites={xartis.enotites}
              simerinesErgasies={koinoPlanno.simerinesErgasies}
              dedomenaPlanou={dedomenaPlanou}
              onAllaxeTeliaMathimatos={onAllaxeTeliaMathimatos}
            />
          </>
        )}
      </OloniKatastasis>
    </div>
  );
}

export default Simera;
