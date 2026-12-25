import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { IonButton } from '@ionic/react';
import type { Mathima } from '@dps/core';
import { Karta, OloniKatastasis, Pilegma } from '../../koinima/index.js';
import { adeio, etimo, fortosi, sfalma } from '../../kathstasi/index.js';
import type { Katastasi } from '../../kathstasi/index.js';
import type { Periballon } from '../../periballon/index.js';
import { xrisiPeriballontosProairetika } from '../../periballon/provolos.js';
import { xrisiApothekisis } from '../../apothiki/index.js';
import { fortose_rytheseis, grapse_rytheseis } from '../../apothiki/apothiki-ypiresies.js';
import { syndesi_kai_anaktisi_mathimaton } from '../../ypiresies/index.js';
import { enimerose_kai_energopoiise_profil } from '../../ypiresies/profil.js';
import {
  EikonidioAsfaleias,
  EikonidioPanepistimiou,
  PANEPISTIMIA_LISTA,
  type KatigoriaPanepistimiou,
  type PanepistimioDedomena,
} from '../../design/eikonidia-panepistimion.js';
import { pare_tip_imeras } from './foititika-tips.js';
import { BridgePairingCard } from '../../vault/bridge-pairing.js';
import { katagrapse_tilemetria } from '../../tilemetria/tilemetria.js';
import './proedri.css';

/** Η προεπιλεγμένη διεύθυνση του eClass στο Πανεπιστήμιο Πειραιώς. */
export const PROEDRI_BASE_URL = 'https://thales.cs.unipi.gr';
type LmsTemplate = 'auto' | 'open-eclass' | 'moodle' | 'unsupported';

/** Synolo ton vimaton sto Bevel-style onboarding wizard. */
export const SYNOLA_VIMATA = 4;

/** Filtra kathgorion panepistimion gia tis kapsoules filtron. */
const FILTRA_KATHGORION: readonly { readonly id: KatigoriaPanepistimiou; readonly titlos: string }[] = [
  { id: 'ola', titlos: 'Όλα' },
  { id: 'stem', titlos: 'Πληροφορική/STEM' },
  { id: 'athina', titlos: 'Αθήνα' },
  { id: 'thessaloniki', titlos: 'Θεσσαλονίκη' },
  { id: 'perifereia', titlos: 'Περιφέρεια' },
  { id: 'custom', titlos: 'Custom' },
];

/** Katharizei tonous kai peza grammata gia accent-insensitive anazitisi. */
export function katharise_tonous(keimeno: string): string {
  return keimeno
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/** Proepilegmeno panepistimio gia anaktisi me asfaleia typon. */
const PROEPILEGMENTO_PANEPISTIMIO: PanepistimioDedomena = {
  id: 'unipi',
  onoma: 'Πανεπιστήμιο Πειραιώς',
  syntomiOnomasia: 'ΠΑΠΕΙ',
  baseEclass: 'https://thales.cs.unipi.gr',
  katigoria: 'athina',
  perigrafi: 'Τμήμα Πληροφορικής & eClass ΠΑΠΕΙ',
  lms: 'open-eclass',
};

/** Titloi ton vimaton gia ton deikti proodou. */
const PERIGRAFI_VIMATOS: readonly string[] = [
  'Βήμα 1 από 4 • Φιλοσοφία & Ασφάλεια',
  'Βήμα 2 από 4 • Επιλογή Ιδρύματος',
  'Βήμα 3 από 4 • Σύνδεση & Διαπιστευτήρια',
  'Βήμα 4 από 4 • Ολοκλήρωση & Επισκόπηση',
];

/** Ιδιότητες της οθόνης πρώτης εκτέλεσης. */
export interface ProedriProps {
  /** Περιβάλλον για test fixtures· στην εφαρμογή παρέχεται από το production provider. */
  readonly periballon?: Periballon;
}

/** Οθόνη πρώτης εκτέλεσης: Bevel-style Onboarding Wizard & Σύνδεση στο eClass. */
export default function Proedri({ periballon }: ProedriProps) {
  const navigate = useNavigate();
  const productionPeriballon = xrisiPeriballontosProairetika();
  const apothikiContext = xrisiApothekisis();
  const pyles = periballon ?? productionPeriballon;
  if (pyles === null) throw new Error('Λείπει το production Periballon provider.');
  const [base, setBase] = useState(PROEDRI_BASE_URL);
  const [xristis, setXristis] = useState('');
  const [kodikos, setKodikos] = useState('');
  const [webserviceToken, setWebserviceToken] = useState('');
  const [apothikeusiDiapistevtirion, setApothikeusiDiapistevtirion] = useState(false);
  const [lms, setLms] = useState<LmsTemplate>('open-eclass');
  const [anamemeni, setAnamemeni] = useState(false);
  const [epixeirithike, setEpixeirithike] = useState(false);
  const [katastasi, setKatastasi] = useState<Katastasi<readonly Mathima[]>>(adeio);
  const [epilegmeniKatigoria, setEpilegmeniKatigoria] = useState<KatigoriaPanepistimiou>('ola');
  const [epilegmenoPanepistimioId, setEpilegmenoPanepistimioId] = useState<string>('unipi');
  const [anazitisi, setAnazitisi] = useState('');
  const [trexonVima, setTrexonVima] = useState<number>(1);

  const tipImeras = useMemo(() => pare_tip_imeras(), []);

  const epilegmenoPanepistimio = useMemo<PanepistimioDedomena>(
    () => PANEPISTIMIA_LISTA.find((pan) => pan.id === epilegmenoPanepistimioId) ?? PROEPILEGMENTO_PANEPISTIMIO,
    [epilegmenoPanepistimioId]
  );

  const fildarismenaPanepistimia = useMemo(() => {
    let lista =
      epilegmeniKatigoria === 'ola'
        ? PANEPISTIMIA_LISTA
        : PANEPISTIMIA_LISTA.filter((pan) => pan.katigoria === epilegmeniKatigoria);

    const lexi = katharise_tonous(anazitisi);
    if (lexi.length > 0) {
      lista = lista.filter((pan) => {
        const onoma = katharise_tonous(pan.onoma);
        const syntomi = katharise_tonous(pan.syntomiOnomasia);
        const perigrafi = katharise_tonous(pan.perigrafi);
        const id = katharise_tonous(pan.id);
        const poli = katharise_tonous(pan.poli ?? '');
        return (
          onoma.includes(lexi) ||
          syntomi.includes(lexi) ||
          perigrafi.includes(lexi) ||
          id.includes(lexi) ||
          poli.includes(lexi)
        );
      });
    }
    return lista;
  }, [epilegmeniKatigoria, anazitisi]);

  const canUseWebServiceToken = lms === 'moodle' && webserviceToken.trim().length > 0;
  const xekinisei = lms !== 'unsupported' && (canUseWebServiceToken || (xristis.trim().length > 0 && kodikos.trim().length > 0));

  function epilexe_panepistimio(panepistimio: PanepistimioDedomena): void {
    setEpilegmenoPanepistimioId(panepistimio.id);
    setLms(panepistimio.lms);
    if (panepistimio.baseEclass.length > 0) {
      setBase(panepistimio.baseEclass);
    }
  }

  function allagi_vimatos(neoVima: number): void {
    // Απαγορεύεται μετάβαση στο Βήμα 4 (Επιβεβαίωση) χωρίς επιτυχή σύνδεση (D04).
    if (neoVima === 4 && katastasi.katastasi !== 'etimo') {
      return;
    }
    setTrexonVima(neoVima);
  }

  function proigoumeno_vima(): void {
    setTrexonVima((palio) => Math.max(1, palio - 1));
  }

  async function synecheia_offline(): Promise<void> {
    const runtime = pyles;
    if (!runtime) return;
    setAnamemeni(true);
    try {
      const nowIso = runtime.rologi.tora().toISOString();
      const savedProfile = await enimerose_kai_energopoiise_profil(runtime.apothiki, {
        ekdosi: 1,
        id: 'offline',
        onoma: 'Τοπική λειτουργία (Offline)',
        panepistimioId: 'offline',
        origin: 'offline://local',
        basePath: '',
        baseUrl: '',
        connector: 'offline',
        troposAuth: 'none',
        logariasmosId: 'offline',
        apothikevmenaDiapistevtiria: false,
        dimiourgithike: nowIso,
      });
      if (!savedProfile.ok) {
        setKatastasi(sfalma(savedProfile.sfalma));
        return;
      }
      const settings = await fortose_rytheseis(runtime.apothiki);
      const neesRytheseis = {
        ...settings,
        energoProfilId: 'offline',
        syndedemenoConnector: 'offline' as const,
        baseUrl: '',
        panepistimioId: 'offline',
      };
      const savedSettings = await grapse_rytheseis(runtime.apothiki, neesRytheseis);
      if (!savedSettings.ok) {
        setKatastasi(sfalma(savedSettings.sfalma));
        return;
      }
      await apothikiContext.ananeose?.();
      navigate('/simera');
    } finally {
      setAnamemeni(false);
    }
  }

  async function epomeno_vima(): Promise<void> {
    if (trexonVima < 3) {
      setTrexonVima((palio) => palio + 1);
      return;
    }
    if (trexonVima === 3) {
      if (!xekinisei) {
        setKatastasi(
          sfalma({
            kodikos: 'AUTH_APOTYXIA',
            minima: 'Συμπλήρωσε διαπιστευτήρια LMS για σύνδεση ή επίλεξε «Συνέχεια χωρίς σύνδεση (Offline)».',
          }),
        );
        return;
      }
      // Προχωρά στο Βήμα 4 ΜΟΝΟ αν η σύνδεση ολοκληρωθεί επιτυχώς (D04).
      await pane_syndexi();
      return;
    }
    if (katastasi.katastasi === 'etimo') {
      navigate('/simera');
    }
  }

  async function pane_syndexi(): Promise<boolean> {
    const runtime = pyles;
    if (!runtime) {
      setKatastasi(sfalma({ kodikos: 'AGNOSTO', minima: 'Το περιβάλλον δεν είναι έτοιμο.' }));
      return false;
    }
    setAnamemeni(true);
    setEpixeirithike(true);
    setKatastasi(fortosi());
    try {
      const apotelesmaScraping = await syndesi_kai_anaktisi_mathimaton({
        periballon: runtime,
        base_url: base.trim(),
        onoma_xristi: xristis.trim(),
        kodikos,
        panepistimio_id: epilegmenoPanepistimioId,
        lms,
        apothikeusi_diapistevtirion: apothikeusiDiapistevtirion,
        ...(webserviceToken.trim() ? { webservice_token: webserviceToken.trim() } : {}),
      });

      if (apotelesmaScraping.ok) {
        setKatastasi(etimo(apotelesmaScraping.timi));
        setXristis('');
        setKodikos('');
        setWebserviceToken('');
        await apothikiContext.ananeose?.();
        setTrexonVima(4);
        return true;
      } else {
        setKatastasi(sfalma({
          kodikos: apotelesmaScraping.sfalma.kodikos,
          minima: apotelesmaScraping.sfalma.minima,
        }));
        return false;
      }
    } catch (sfalmaDiakopis) {
      katagrapse_tilemetria('error', 'Aprosmeni diakopi syndesis proedri', {
        sfalma: sfalmaDiakopis instanceof Error ? sfalmaDiakopis.message : String(sfalmaDiakopis),
      });
      setKatastasi(
        sfalma({
          kodikos: 'AGNOSTO',
          minima: 'Η σύνδεση διέκοψε απρόσμενα. Μπορείς να δοκιμάσεις ξανά.',
        })
      );
      return false;
    } finally {
      setAnamemeni(false);
    }
  }

  function ypostiripse(erevma: FormEvent<HTMLFormElement>): void {
    erevma.preventDefault();
    void pane_syndexi();
  }

  function ananevei(): void {
    void pane_syndexi();
  }

  function akriveia(mathimata: readonly Mathima[]) {
    return (
      <div className="proedri-epityxia-perioxh">
        <Karta
          titlos="Επιτυχής σύνδεση"
          ypokeimeno={
            apothikeusiDiapistevtirion
              ? 'Η σύνδεση με το LMS ολοκληρώθηκε. Τα διαπιστευτήρια αποθηκεύτηκαν κρυπτογραφημένα μόνο στη συσκευή σου.'
              : 'Η σύνδεση με το LMS ολοκληρώθηκε. Τα διαπιστευτήρια κρατήθηκαν μόνο για την τρέχουσα συνεδρία (διαγράφονται στο κλείδωμα).'
          }
          stoixeia={<Pilegma keimeno={`Μαθήματα: ${mathimata.length}`} entono />}
        />
      </div>
    );
  }

  return (
    <div className="proedri-plaka" data-testid="proedri-ekran">
      {/* 1. Bevel-style Segmented Progress Bar stin koryfi */}
      <div
        className="onboarding-vima-mpara"
        role="progressbar"
        aria-valuenow={trexonVima}
        aria-valuemin={1}
        aria-valuemax={SYNOLA_VIMATA}
        aria-label={PERIGRAFI_VIMATOS[trexonVima - 1]}
      >
        {[1, 2, 3, 4].map((vima) => (
          <button
            key={vima}
            type="button"
            className={`vima-tmima${trexonVima >= vima ? ' energo' : ''}${trexonVima === vima ? ' trexon' : ''}`}
            onClick={() => allagi_vimatos(vima)}
            aria-label={`Μετάβαση στο Βήμα ${vima}`}
          />
        ))}
      </div>

      <div className="onboarding-vima-deiktis">{PERIGRAFI_VIMATOS[trexonVima - 1]}</div>

      {/* 2. Step 1: Εισαγωγή και κρυπτογραφημένο vault */}
      <div className={`onboarding-vima-periexomeno vima-1${trexonVima === 1 ? ' vima-energo' : ' vima-krifo'}`}>
        <div className="onboarding-iroas-kouti">
          <h1 className="proedri-megalo">DPS.guide</h1>
          <p className="proedri-keimeno">
            Ο βοηθός σου για Open eClass και Moodle: μαθήματα, αρχεία και προετοιμασία εξετάσεων στον
            υπολογιστή ή το κινητό σου.
          </p>
        </div>

        <div className="asfaleia-shma" data-testid="asfaleia-shma">
          <span className="asfaleia-shma-eikonidio">
            <EikonidioAsfaleias megethos={16} />
          </span>
          <span>Κρυπτογραφημένο τοπικό vault • Τα δεδομένα μένουν στη συσκευή</span>
        </div>

        <div className="foititiko-tip-kouti" data-testid="foititiko-tip-kouti">
          <span aria-hidden="true">💡</span>
          <p>{tipImeras}</p>
        </div>

        <IonButton
          type="button"
          fill="outline"
          expand="block"
          disabled={anamemeni}
          data-testid="proedri-offline-epilogi"
          onClick={() => void synecheia_offline()}
        >
          Συνέχεια χωρίς σύνδεση (Offline)
        </IonButton>

        <div className="onboarding-xaraktiristika-karta">
          <span className="onboarding-karta-ypotitlos">Πώς λειτουργεί το DPS.guide</span>
          <div className="onboarding-xaraktiristiko-grammi">
            <div className="onboarding-eikonidio-kouti" aria-hidden="true">
              🔒
            </div>
            <div className="onboarding-xaraktiristiko-keimeno">
              <h3>Κρυπτογράφηση στη συσκευή</h3>
              <p>Τα μαθήματα, τα αρχεία και τα μυστικά κρυπτογραφούνται πριν αποθηκευτούν τοπικά.</p>
            </div>
          </div>
          <div className="onboarding-xaraktiristiko-grammi">
            <div className="onboarding-eikonidio-kouti" aria-hidden="true">
              ⚡
            </div>
            <div className="onboarding-xaraktiristiko-keimeno">
              <h3>Μελέτη χωρίς σύνδεση</h3>
              <p>Το υλικό που έχει ήδη συγχρονιστεί, οι σημειώσεις και το πρόγραμμα μένουν διαθέσιμα offline.</p>
            </div>
          </div>
          <div className="onboarding-xaraktiristiko-grammi">
            <div className="onboarding-eikonidio-kouti" aria-hidden="true">
              🧠
            </div>
            <div className="onboarding-xaraktiristiko-keimeno">
              <h3>Tutor με επιλογή παρόχου</h3>
              <p>Σε Windows/macOS μπορείς να χρησιμοποιήσεις Ollama στον ίδιο υπολογιστή. Στα iPhone και Android, επίλεξε Gemini με opt-in ανά μάθημα και επιβεβαίωση πριν από κάθε δημιουργία ή απενεργοποίησε την AI.</p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Step 2: Epilogi Panepistimiou & eClass Portal */}
      <div className={`onboarding-vima-periexomeno vima-2${trexonVima === 2 ? ' vima-energo' : ' vima-krifo'}`}>
        <div className="onboarding-vima-epikefalida">
          <h2>Επίλεξε Ίδρυμα</h2>
          <p>Σε ποιο πανεπιστήμιο ή πολυτεχνείο σπουδάζεις;</p>
        </div>

        <div
          className="kapsoules-filtra-mpara"
          role="tablist"
          aria-label="Φίλτρα πανεπιστημίων"
          data-testid="filtra-panepistimion"
        >
          {FILTRA_KATHGORION.map((filtro) => {
            const einaiEnergi = epilegmeniKatigoria === filtro.id;
            return (
              <button
                key={filtro.id}
                type="button"
                role="tab"
                aria-selected={einaiEnergi}
                className={`kapsoula-filtrou${einaiEnergi ? ' energi' : ''}`}
                onClick={() => setEpilegmeniKatigoria(filtro.id)}
                data-testid={`filtro-${filtro.id}`}
              >
                {filtro.titlos}
              </button>
            );
          })}
        </div>

        <div className="anazitisi-panepistimiou-perioxh">
          <input
            type="search"
            className="anazitisi-panepistimiou-pedio"
            placeholder="Αναζήτηση σχολής, τμήματος ή πόλης..."
            value={anazitisi}
            onChange={(erevma) => setAnazitisi(erevma.target.value)}
            data-testid="anazitisi-panepistimiou-pedio"
            aria-label="Αναζήτηση σχολής ή πανεπιστημίου"
          />
        </div>

        {fildarismenaPanepistimia.length === 0 ? (
          <div className="lista-panepistimion-keno" data-testid="lista-panepistimion-keno">
            <p>Δεν βρέθηκε ίδρυμα με αυτόν τον όρο.</p>
            <button
              type="button"
              className="kapsoula-filtrou energi"
              onClick={() => {
                setEpilegmeniKatigoria('custom');
                setAnazitisi('');
                setEpilegmenoPanepistimioId('custom');
              }}
              data-testid="koumpi-epilogi-custom"
            >
              Επιλογή Custom eClass URL
            </button>
          </div>
        ) : (
          <div className="lista-panepistimion-grid" data-testid="lista-panepistimion">
            {fildarismenaPanepistimia.map((panepistimio) => {
              const einaiEpilegmeno = epilegmenoPanepistimioId === panepistimio.id;
              return (
                <div
                  key={panepistimio.id}
                  role="button"
                  tabIndex={0}
                  className={`karta-panepistimiou${einaiEpilegmeno ? ' epilegmeni' : ''}`}
                  onClick={() => epilexe_panepistimio(panepistimio)}
                  onKeyDown={(erevma) => {
                    if (erevma.key === 'Enter' || erevma.key === ' ') {
                      epilexe_panepistimio(panepistimio);
                    }
                  }}
                  data-testid={`karta-panepistimiou-${panepistimio.id}`}
                  aria-pressed={einaiEpilegmeno}
                >
                  <EikonidioPanepistimiou id={panepistimio.id} megethos={32} />
                  <div className="karta-panepistimiou-periexomeno">
                    <span className="karta-panepistimiou-titlos">
                      {panepistimio.syntomiOnomasia} — {panepistimio.onoma}
                      {panepistimio.lms === 'unsupported' ? ' · Μη υποστηριζόμενο' : panepistimio.lms === 'moodle' ? ' · Moodle' : panepistimio.lms === 'open-eclass' ? ' · Open eClass' : ' · Αυτόματος εντοπισμός'}
                    </span>
                    <span className="karta-panepistimiou-ypotitlos">{panepistimio.perigrafi}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Step 3: Syndesi sto eClass & Forma Diapistevtirion */}
      <div className={`onboarding-vima-periexomeno vima-3${trexonVima === 3 ? ' vima-energo' : ' vima-krifo'}`}>
        <div className="onboarding-vima-epikefalida">
          <h2>Σύνδεση στο LMS</h2>
          <p>Υποστηρίζονται τα πρότυπα Open eClass και Moodle. SSO-only portals εμφανίζουν σαφές σφάλμα.</p>
        </div>

        <div className="epilegmeno-panepistimio-proepiskopisi">
          <div className="panepistimio-tautotita">
            <EikonidioPanepistimiou id={epilegmenoPanepistimio.id} megethos={28} />
            <span className="panepistimio-onomasia-sygk">
              {epilegmenoPanepistimio.syntomiOnomasia}
            </span>
          </div>
          <button
            type="button"
            className="allagi-panepistimiou-koumpi"
            onClick={() => setTrexonVima(2)}
          >
            Αλλαγή
          </button>
        </div>

        <BridgePairingCard />

        <form className="proedri-travla" data-testid="proedri-forma" onSubmit={ypostiripse}>
          <label className="odoni-xeiris-zeugos" htmlFor="proedri-gramma-base">
            Διεύθυνση LMS
          </label>
          <input
            className="proedri-travla-gramma"
            id="proedri-gramma-base"
            data-testid="proedri-gramma-base"
            name="base"
            type="url"
            inputMode="url"
            autoComplete="url"
            value={base}
            onChange={(erevma) => setBase(erevma.target.value)}
            aria-label="Διεύθυνση LMS"
          />

          <label className="odoni-xeiris-zeugos" htmlFor="proedri-lms-template">Πρότυπο portal</label>
          <select
            id="proedri-lms-template"
            className="proedri-travla-gramma"
            value={lms}
            onChange={(event) => setLms(event.target.value as LmsTemplate)}
            data-testid="proedri-lms-template"
          >
            <option value="auto">Αυτόματος εντοπισμός Open eClass / Moodle</option>
            <option value="open-eclass">Open eClass</option>
            <option value="moodle">Moodle</option>
            <option value="unsupported">Μη υποστηριζόμενο portal</option>
          </select>
          {lms === 'unsupported' && <p role="status">Αυτό το portal δεν έχει συνδετήρα Open eClass ή Moodle.</p>}

          <label className="odoni-xeiris-zeugos" htmlFor="proedri-gramma-xristis">
            Όνομα χρήστη LMS
          </label>
          <input
            className="proedri-travla-gramma"
            id="proedri-gramma-xristis"
            data-testid="proedri-gramma-xristis"
            name="username"
            type="text"
            autoComplete="username"
            required={!canUseWebServiceToken && lms !== 'unsupported'}
            value={xristis}
            onChange={(erevma) => setXristis(erevma.target.value)}
            aria-label="Όνομα χρήστη LMS"
          />

          <label className="odoni-xeiris-zeugos" htmlFor="proedri-gramma-kodikos">
            Κωδικός πρόσβασης LMS
          </label>
          <input
            className="proedri-travla-gramma"
            id="proedri-gramma-kodikos"
            data-testid="proedri-gramma-kodikos"
            name="password"
            type="password"
            autoComplete="current-password"
            required={!canUseWebServiceToken && lms !== 'unsupported'}
            value={kodikos}
            onChange={(erevma) => setKodikos(erevma.target.value)}
            aria-label="Κωδικός πρόσβασης LMS"
          />

          {lms === 'moodle' && (
            <>
              <label className="odoni-xeiris-zeugos" htmlFor="proedri-moodle-token">Προαιρετικό Moodle Web Services token</label>
              <input
              id="proedri-moodle-token"
              className="proedri-travla-gramma"
              type="password"
              autoComplete="off"
              value={webserviceToken}
              onChange={(event) => setWebserviceToken(event.target.value)}
              data-testid="proedri-moodle-token"
              aria-label="Moodle Web Services token"
            />
            </>
          )}

          <label className="odoni-xeiris" htmlFor="proedri-apothikeusi-diapistevtirion">
            <input
              id="proedri-apothikeusi-diapistevtirion"
              data-testid="proedri-apothikeusi-diapistevtirion"
              type="checkbox"
              checked={apothikeusiDiapistevtirion}
              onChange={(event) => setApothikeusiDiapistevtirion(event.target.checked)}
            />
            {canUseWebServiceToken
              ? 'Αποθήκευση του Moodle token στο κρυπτογραφημένο vault για μελλοντικό sync (περιλαμβάνεται στα encrypted backups· ανακαλείται από τις Ρυθμίσεις).'
              : 'Αποθήκευση διαπιστευτηρίων στο κρυπτογραφημένο vault για μελλοντικό sync (περιλαμβάνονται στα encrypted backups· ανακαλούνται από τις Ρυθμίσεις).'}
          </label>

          <p className="proedri-ypostirixtiki">
            {apothikeusiDiapistevtirion
              ? 'Τα στοιχεία κρυπτογραφούνται στο τοπικό vault και δεσμεύονται αποκλειστικά σε αυτή τη διεύθυνση LMS. Μπορείς να τα ανακαλέσεις οποτεδήποτε από τις Ρυθμίσεις.'
              : 'Προεπιλογή: τα διαπιστευτήρια κρατιούνται μόνο για την τρέχουσα συνεδρία και σβήνονται στο κλείδωμα. Η τοπική ανάγνωση της ύλης παραμένει πάντα διαθέσιμη.'}
          </p>

          <IonButton
            type="submit"
            expand="block"
            disabled={!xekinisei || anamemeni}
            data-testid="proediri-syndeon"
            aria-label="Σύνδεση στο LMS"
          >
            {anamemeni ? 'Σύνδεση & Συγχρονισμός…' : 'Σύνδεση'}
          </IonButton>

          {katastasi.katastasi !== 'etimo' && (
            <OloniKatastasis
              katastasi={katastasi}
              adeioMinima={
                epixeirithike
                  ? 'Δεν βρέθηκαν μαθήματα για αυτόν τον λογαριασμό.'
                  : 'Πατήστε «Σύνδεση» για να δείτε τα μαθήματά σας.'
              }
              epanalipsiMinima="Δοκίμασε ξανά"
              epanalipsi={ananevei}
            >
              {akriveia}
            </OloniKatastasis>
          )}
        </form>
      </div>

      {/* 5. Step 4: Epivevaiosi & Oloklirosi (emfanizetai MONO meta apo epitychi syndesi - D04) */}
      <div className={`onboarding-vima-periexomeno vima-4${trexonVima === 4 ? ' vima-energo' : ' vima-krifo'}`}>
        <div className="onboarding-vima-epikefalida">
          <h2>Επιβεβαίωση & Επισκόπηση</h2>
          <p>
            {katastasi.katastasi === 'etimo'
              ? 'Η σύνδεση με το LMS ολοκληρώθηκε με επιτυχία.'
              : 'Ολοκλήρωσε τη σύνδεση στο Βήμα 3 ή επίλεξε λειτουργία Offline.'}
          </p>
        </div>

        {katastasi.katastasi === 'etimo' && (
          <>
            <div className="onboarding-apodeixi-karta">
              <div className="onboarding-apodeixi-koryfi">
                <span className="onboarding-apodeixi-sygxaritiria">Συγχαρητήρια! 🎉</span>
                <h3 className="onboarding-apodeixi-titlos">Το ακαδημαϊκό σου προφίλ είναι έτοιμο</h3>
              </div>
              <div className="onboarding-apodeixi-grammes">
                <div className="onboarding-apodeixi-grammi">
                  <span className="apodeixi-etiketa">Πανεπιστήμιο</span>
                  <span className="apodeixi-timi">{epilegmenoPanepistimio.onoma}</span>
                </div>
                <div className="onboarding-apodeixi-grammi">
                  <span className="apodeixi-etiketa">Πύλη LMS</span>
                  <span className="apodeixi-timi">{base}</span>
                </div>
                <div className="onboarding-apodeixi-grammi">
                  <span className="apodeixi-etiketa">Ασφάλεια</span>
                  <span className="apodeixi-timi">Κρυπτογραφημένο τοπικό vault</span>
                </div>
                <div className="onboarding-apodeixi-grammi">
                  <span className="apodeixi-etiketa">Λειτουργία</span>
                  <span className="apodeixi-timi">Local-first · διαθέσιμο offline μετά τον συγχρονισμό</span>
                </div>
              </div>
            </div>

            <OloniKatastasis
              katastasi={katastasi}
              adeioMinima="Δεν βρέθηκαν μαθήματα για αυτόν τον λογαριασμό."
              epanalipsiMinima="Δοκίμασε ξανά"
              epanalipsi={ananevei}
            >
              {akriveia}
            </OloniKatastasis>

            <IonButton
              expand="block"
              routerLink="/simera"
              routerDirection="forward"
              className="proedri-eisodos-koumpi"
              data-testid="proedri-eisodos-koumpi"
            >
              Είσοδος στην Εφαρμογή →
            </IonButton>
          </>
        )}
      </div>

      {/* 6. Bevel Bottom Navigation Dock */}
      <nav className="onboarding-ploigisi-mpara" aria-label="Πλοήγηση onboarding">
        <button
          type="button"
          className={`onboarding-koumpi-piso${trexonVima === 1 ? ' aoratos' : ''}`}
          onClick={proigoumeno_vima}
          aria-label="Προηγούμενο βήμα"
          disabled={trexonVima === 1}
        >
          ←
        </button>
        <button
          type="button"
          className="onboarding-koumpi-epomeno"
          onClick={() => void epomeno_vima()}
          disabled={anamemeni}
          data-testid="onboarding-epomeno-koumpi"
        >
          {trexonVima === 1 && 'Επόμενο: Ίδρυμα →'}
          {trexonVima === 2 && 'Επόμενο: Σύνδεση →'}
          {trexonVima === 3 && (anamemeni ? 'Σύνδεση σε εξέλιξη…' : xekinisei ? 'Σύνδεση στο eClass →' : 'Συνέχεια →')}
          {trexonVima === 4 && 'Είσοδος στην Εφαρμογή ✓'}
        </button>
      </nav>
    </div>
  );
}
