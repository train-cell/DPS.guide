import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { xrisiApothekisis } from '../../apothiki/index.js';
import type { Rytheseis } from '../../apothiki/index.js';
import { Karta, Pilegma, ProskelesioOmonimas } from '../../koinima/index.js';
import {
  pare_trexon_thema,
  thete_thema,
  type ThemaId,
} from '../../design/themata.js';
import { EikonidioPanepistimiou, PANEPISTIMIA_LISTA } from '../../design/eikonidia-panepistimion.js';
import type { PanepistimioId } from '../../design/eikonidia-panepistimion.js';
import { useVaultSecurity } from '../../vault/vault-gate.js';
import { xrisiPeriballontosProairetika } from '../../periballon/provolos.js';
import { anakalese_apothikevmena_diapistevtiria } from '../../ypiresies/profil.js';
import { deliverEncryptedBackup, deliverPlaintextExport } from '../../vault/backup-file.js';
import { dimiourgise_ypiresies_eidopoiseon } from '../../eidopoiiseis/sindesi.js';
import { eksagoge_tilemetrias_json, me_tilemetria } from '../../tilemetria/tilemetria.js';
import { TilemetriaProvoli } from './tilemetria-provoli.js';
import { EpivevaiosiProfil } from './epivevaiosi-profil.js';
import { SyngrouseisMetaforas } from './syngrouseis-metaforas.js';

/** Επιλογές διαθέσιμων θεμάτων εμφάνισης. */
const THEMATA_EPILOGES: readonly { readonly id: ThemaId; readonly titlos: string }[] = [
  { id: 'midnight', titlos: 'Midnight OLED' },
  { id: 'unistudents', titlos: 'UniStudents Blue' },
  { id: 'emerald', titlos: 'Emerald Green' },
  { id: 'light', titlos: 'Clean Light' },
];

/** Τα πεδία των ρυθμίσεων που ο χρήστης μπορεί να αλλάξει από την οθόνη. */
export interface GrammataRythmiseon {
  /** Διεύθυνση του eClass. */
  readonly baseUrl: string;
  /** Αν οι τοπικές ειδοποιήσεις είναι ενεργές. */
  readonly einaiEidopoieseis: boolean;
}

/** Επιλέγει από τις αποθηκευμένες ρυθμίσεις τα πεδία που μπορεί να επεξεργαστεί ο χρήστης. */
export function pare_editable_rytheseis(rytheseis: Rytheseis): GrammataRythmiseon {
  return {
    baseUrl: rytheseis.baseUrl,
    einaiEidopoieseis: rytheseis.einaiEidopoieseis,
  };
}

/** Οθόνη ρυθμίσεων: τιμές από την αποθήκευση, επεξεργάσιμες και αποθηκευμένες στη συσκευή. */
export default function Rythisies() {
  const vaultSecurity = useVaultSecurity();
  const periballon = xrisiPeriballontosProairetika();
  const apothiki = xrisiApothekisis();
  const [anaklisiMinima, setAnaklisiMinima] = useState<string | null>(null);
  const { baseUrl, einaiEidopoieseis } = apothiki.rytheseis;
  const [grammata, setGrammata] = useState<GrammataRythmiseon>(() =>
    pare_editable_rytheseis(apothiki.rytheseis)
  );
  const [apothikefthike, setApothikefthike] = useState(false);
  const [trexonThema, setTrexonThema] = useState<ThemaId>(() => pare_trexon_thema(apothiki.rytheseis.themaId));
  const [backupMinima, setBackupMinima] = useState<string | null>(null);
  const [minimaEidopoiseon, setMinimaEidopoiseon] = useState<string | null>(null);
  const [backupSeEkseliksi, setBackupSeEkseliksi] = useState(false);
  const [emfanisiTilemetrias, setEmfanisiTilemetrias] = useState(false);
  const [passphraseModal, setPassphraseModal] = useState<{
    readonly mode: 'export';
    readonly callback: (pass: string) => Promise<void>;
  } | null>(null);
  const [passphraseInput, setPassphraseInput] = useState('');
  const [passphraseError, setPassphraseError] = useState<string | null>(null);
  const [passphraseVisible, setPassphraseVisible] = useState(false);

  const apothikevmena = useRef<GrammataRythmiseon>({ baseUrl, einaiEidopoieseis });
  useEffect(() => {
    // Ακολουθεί μόνο το πεδίο που άλλαξε στο store· μισογραμμένη διεύθυνση δεν χάνεται από άσχετη αποθήκευση.
    const prin = apothikevmena.current;
    apothikevmena.current = { baseUrl, einaiEidopoieseis };
    setGrammata((trexon) => ({
      baseUrl: prin.baseUrl === baseUrl ? trexon.baseUrl : baseUrl,
      einaiEidopoieseis: prin.einaiEidopoieseis === einaiEidopoieseis ? trexon.einaiEidopoieseis : einaiEidopoieseis,
    }));
  }, [baseUrl, einaiEidopoieseis]);

  /** Γράφει ΜΟΝΟ τα πεδία που άλλαξαν, ώστε να μη σβήνονται αλλαγές άλλων οθονών. */
  async function apothikefse(allages: Partial<Rytheseis>): Promise<void> {
    try {
      await apothiki.allaxe_rytheseis(allages);
      setApothikefthike(true);
    } catch (sfalmaWrite) {
      setApothikefthike(false);
      setBackupMinima(
        sfalmaWrite instanceof Error
          ? sfalmaWrite.message
          : 'Η αποθήκευση των ρυθμίσεων απέτυχε.',
      );
    }
  }

  function allaze_gramma(allax: Partial<GrammataRythmiseon>): void {
    setGrammata((palies) => ({ ...palies, ...allax }));
    setApothikefthike(false);
  }

  async function allaze_eidopoieseis(): Promise<void> {
    const energo = !grammata.einaiEidopoieseis;
    allaze_gramma({ einaiEidopoieseis: energo });
    setMinimaEidopoiseon(null);
    // Η άδεια ζητείται πριν την αποθήκευση: η αποθήκευση πυροδοτεί τον προγραμματισμό του πλάνου.
    try {
      const ypiresies = dimiourgise_ypiresies_eidopoiseon();
      const apotelesma = energo ? await ypiresies.zitisi_adias() : await ypiresies.akiro_ol();
      if (!apotelesma.ok) {
        setMinimaEidopoiseon(apotelesma.sfalma.minima);
      } else if (energo && apotelesma.timi !== 'granted') {
        setMinimaEidopoiseon('Η συσκευή δεν έχει δώσει άδεια για ειδοποιήσεις. Δώσε την από τις ρυθμίσεις της.');
      }
    } catch {
      setMinimaEidopoiseon('Δεν ήταν δυνατή η επικοινωνία με τις ειδοποιήσεις.');
    }
    await apothikefse({ einaiEidopoieseis: energo });
  }

  function allaxe_thema(themaId: ThemaId): void {
    thete_thema(themaId);
    setTrexonThema(themaId);
    void apothikefse({ themaId });
  }

  async function executeBackupExport(kodikos: string): Promise<void> {
    if (vaultSecurity === null) {
      setBackupMinima('Το vault δεν είναι διαθέσιμο.');
      return;
    }
    setBackupSeEkseliksi(true);
    setBackupMinima(null);
    try {
      await me_tilemetria(
        'exagogi_backup',
        async () => {
          const blob = await vaultSecurity.createEncryptedBackup(kodikos);
          const onoma = `DPS.guide-${new Date().toISOString().slice(0, 10)}.enc`;
          await deliverEncryptedBackup(blob, onoma);
          setBackupMinima('Το αντίγραφο ασφαλείας εξήχθη επιτυχώς.');
        },
        { onomaLeitourgias: 'exagogi_backup' }
      );
    } catch (sfalmaExagogis) {
      setBackupMinima(
        sfalmaExagogis instanceof Error
          ? sfalmaExagogis.message
          : 'Αποτυχία δημιουργίας αντιγράφου ασφαλείας.'
      );
    } finally {
      setBackupSeEkseliksi(false);
    }
  }

  async function exagogi_backup(): Promise<void> {
    if (vaultSecurity === null) {
      setBackupMinima('Το vault δεν είναι διαθέσιμο.');
      return;
    }
    setPassphraseInput('');
    setPassphraseError(null);
    setPassphraseModal({
      mode: 'export',
      callback: async (pass) => {
        await executeBackupExport(pass);
      },
    });
  }

  function ypostiripse(erevma: FormEvent<HTMLFormElement>): void {
    erevma.preventDefault();
    setApothikefthike(false);
    void apothikefse(grammata);
  }

  const exeiKleidiLlm = apothiki.rytheseis.exeiKleidiLlm;
  const panepistimioId = (apothiki.rytheseis.panepistimioId ?? 'unipi') as PanepistimioId;
  const panepistimio =
    PANEPISTIMIA_LISTA.find((p) => p.id === panepistimioId) ?? {
      id: 'unipi' as PanepistimioId,
      onoma: 'Πανεπιστήμιο Πειραιώς',
      syntomiOnomasia: 'ΠΑΠΕΙ',
      baseEclass: 'https://thales.cs.unipi.gr',
      katigoria: 'athina' as const,
      perigrafi: 'Τμήμα Πληροφορικής & eClass ΠΑΠΕΙ',
    };

  return (
    <form className="odoni-lista" data-testid="rythisies-ekran" onSubmit={ypostiripse}>
      <ProskelesioOmonimas
        titlos="Ρυθμίσεις"
        ypokeimeno="Ό,τι αποθηκεύεται εδώ παραμένει στη συσκευή σου."
      />

      <EpivevaiosiProfil />
      <SyngrouseisMetaforas />

      <Karta
        titlos="Σύνδεση"
        ypokeimeno="Διεύθυνση του eClass και μαθήματα που συγχρονίζονται."
        stoixeia={
          <div>
            <div className="simera-panepistimio-badge">
              <EikonidioPanepistimiou id={panepistimioId} megethos={18} />
              <span>{panepistimio.onoma} ({panepistimio.syntomiOnomasia})</span>
            </div>
            <div className="odoni-xeiris">
              <Link to="/proedri" className="pilegma pilegma-entono" data-testid="rythisies-allagi-panepistimiou">
                Αλλαγή Πανεπιστημίου / Επανασύνδεση →
              </Link>
              <button
                type="button"
                className="pilegma"
                data-testid="rythisies-anaklisi-lms"
                onClick={() => {
                  if (periballon === null) return;
                  void anakalese_apothikevmena_diapistevtiria(
                    periballon.apothiki,
                    periballon.mystika,
                    periballon.http,
                  ).then((res) => {
                    setAnaklisiMinima(
                      res.ok
                        ? 'Τα αποθηκευμένα στοιχεία LMS και cookies ανακλήθηκαν. Η τοπική ύλη παραμένει διαθέσιμη.'
                        : res.sfalma.minima,
                    );
                  });
                }}
              >
                Ανάκληση αποθηκευμένων στοιχείων LMS
              </button>
            </div>
            {anaklisiMinima !== null && <p role="status" className="karta-ypokeimeno">{anaklisiMinima}</p>}
            <label className="odoni-xeiris-zeugos" htmlFor="rythisies-gramma-base">
              Διεύθυνση eClass
            </label>
            <input
              className="proedri-travla-gramma"
              id="rythisies-gramma-base"
              data-testid="rythisies-gramma-base"
              name="baseUrl"
              type="url"
              inputMode="url"
              autoComplete="url"
              value={grammata.baseUrl}
              onChange={(erevma) => allaze_gramma({ baseUrl: erevma.target.value })}
              aria-label="Διεύθυνση eClass"
            />
            {apothiki.rytheseis.mathimataSynch.length === 0 ? (
              <Pilegma keimeno="Συγχρονισμός: κανένα μάθημα" />
            ) : (
              apothiki.rytheseis.mathimataSynch.map((titlos) => (
                <Pilegma key={titlos} keimeno={titlos} />
              ))
            )}
          </div>
        }
      />

      <Karta
        titlos="Μοντέλο AI"
        ypokeimeno="Ο πάροχος και το μοντέλο ρυθμίζονται από την ειδική οθόνη AI."
        stoixeia={
          <div data-testid="rythisies-seira-montelo">
            <div className="odoni-xeiris">
              <Link
                to="/rythisies/ai"
                className="pilegma pilegma-entono"
                data-testid="rythisies-link-ai"
              >
                Ρύθμιση Παρόχου &amp; Κλειδιού Vault →
              </Link>
            </div>
            <p
              className="karta-ypokeimeno"
              data-testid="rythisies-gramma-montelo"
              aria-label="Όνομα μοντέλου AI"
            >
              {apothiki.rytheseis.onomaMontelou}
            </p>
            <Pilegma
              keimeno={exeiKleidiLlm ? 'Κλειδί: Ρυθμισμένο' : 'Κλειδί: Μη ρυθμισμένο'}
              entono={exeiKleidiLlm}
            />
          </div>
        }
      />

      <Karta
        titlos="Εμφάνιση"
        ypokeimeno="Επιλογή θέματος για άνετη μελέτη μέρα και νύχτα."
        stoixeia={
          <div className="odoni-xeiris">
            {THEMATA_EPILOGES.map((th) => (
              <button
                key={th.id}
                type="button"
                className={`pilegma${trexonThema === th.id ? ' pilegma-entono' : ''}`}
                onClick={() => allaxe_thema(th.id)}
                data-testid={`thema-${th.id}`}
              >
                {th.titlos}
              </button>
            ))}
          </div>
        }
      />

      <Karta
        titlos="Αποθήκευση"
        ypokeimeno="Τα αρχεία και οι πόροι των μαθημάτων μένουν στη συσκευή σου."
        stoixeia={
          <div data-testid="rythisies-apothikeysi">
            <Pilegma keimeno="Τοπικό κρυπτογραφημένο vault στη συσκευή" />
            <div className="odoni-xeiris">
              <button
                type="button"
                className="pilegma pilegma-entono"
                data-testid="rythisies-kleidoma-vault"
                onClick={() => {
                  if (vaultSecurity !== null) {
                    vaultSecurity.lockVault();
                  }
                }}
                aria-label="Κλείδωμα Vault Τώρα"
              >
                Κλείδωμα Vault Τώρα
              </button>
              <button
                type="button"
                className="pilegma pilegma-entono"
                data-testid="rythisies-backup-export"
                disabled={backupSeEkseliksi}
                onClick={() => void exagogi_backup()}
                aria-label="Εξαγωγή Αντιγράφου Ασφαλείας"
              >
                {backupSeEkseliksi ? 'Εξαγωγή…' : 'Εξαγωγή Backup (.enc)'}
              </button>
              <button
                type="button"
                className="pilegma pilegma-entono"
                data-testid="rythisies-export-logs"
                onClick={() => {
                  const json = eksagoge_tilemetrias_json();
                  const blob = new Blob([json], { type: 'application/json' });
                  void deliverPlaintextExport(
                    blob,
                    'dps-telemetry-logs.json',
                    'Εξαγωγή μη κρυπτογραφημένων logs DPS.guide',
                  );
                }}
                aria-label="Εξαγωγή Logs Τηλεμετρίας"
              >
                Εξαγωγή Logs (JSON)
              </button>
            </div>
            <p className="karta-ypokeimeno" data-testid="rythisies-backup-restore-info">
              Η επαναφορά αντιγράφου ασφαλείας επιτρέπεται μόνο από την αρχική οθόνη σε καθαρή εγκατάσταση, ώστε να προστατεύονται τα ενεργά δεδομένα σου.
            </p>
            {backupMinima !== null && (
              <p role="status" className="karta-ypokeimeno">
                {backupMinima}
              </p>
            )}
          </div>
        }
      />

      <Karta
        titlos="Διαγνωστικά & Τηλεμετρία Συμβάντων"
        ypokeimeno="Ζωντανή παρακολούθηση logs, χρόνων εκτέλεσης και αναλυτικών μετρήσεων."
        stoixeia={
          <div className="odoni-lista">
            <button
              type="button"
              className="pilegma pilegma-entono"
              data-testid="rythisies-toggle-telemetry-btn"
              onClick={() => setEmfanisiTilemetrias((palia) => !palia)}
              aria-expanded={emfanisiTilemetrias}
            >
              {emfanisiTilemetrias ? 'Απόκρυψη Κονσόλας Logs' : 'Προβολή Ζωντανής Κονσόλας Logs'}
            </button>
            {emfanisiTilemetrias && (
              <TilemetriaProvoli
                onEksagwgi={(json) => {
                  const blob = new Blob([json], { type: 'application/json' });
                  void deliverPlaintextExport(
                    blob,
                    'dps-telemetry-logs.json',
                    'Εξαγωγή μη κρυπτογραφημένων logs DPS.guide',
                  );
                }}
              />
            )}
          </div>
        }
      />

      <Karta
        titlos="Πρόγραμμα μελέτης"
        ypokeimeno="Εξετάσεις, έναρξη εξεταστικής, εβδομαδιαίο template λεπτών και εξαιρέσεις."
        stoixeia={
          <Link to="/programma" className="pilegma pilegma-entono" data-testid="rythisies-programma">
            Ρυθμίσεις προγράμματος
          </Link>
        }
      />

      <Karta
        titlos="Ειδοποιήσεις"
        ypokeimeno="Οι ειδοποιήσεις είναι τοπικές· δεν αποστέλλονται δεδομένα σε διακομιστή."
        stoixeia={
          <div>
            <button
              type="button"
              role="switch"
              aria-checked={grammata.einaiEidopoieseis}
              aria-label="Τοπικές ειδοποιήσεις"
              className={`pilegma${grammata.einaiEidopoieseis ? ' pilegma-entono' : ''}`}
              data-testid="rythisies-eidopoieseis"
              onClick={() => void allaze_eidopoieseis()}
            >
              {grammata.einaiEidopoieseis ? 'Ενεργές' : 'Ανενεργές'}
            </button>
            {minimaEidopoiseon !== null && (
              <p role="alert" className="karta-ypokeimeno" data-testid="rythisies-eidopoieseis-minima">
                {minimaEidopoiseon}
              </p>
            )}
            <Link
              to="/eidopoiseis"
              className="pilegma pilegma-entono"
              data-testid="rythisies-eidopoiseis-othoni"
            >
              Ρυθμίσεις ειδοποιήσεων
            </Link>
          </div>
        }
      />

      <div className="odoni-xeiris">
        <button
          type="submit"
          className="pilegma pilegma-entono"
          data-testid="rythisies-apothekeysto"
          aria-label="Αποθήκευση ρυθμίσεων"
        >
          Αποθήκευση
        </button>
        {apothikefthike && <Pilegma keimeno="Αποθηκεύτηκε" entono />}
      </div>

      {passphraseModal && (
        <div className="streak-freeze-epikalipsi" role="presentation" onClick={() => setPassphraseModal(null)}>
          <div
            className="streak-freeze-kouti"
            role="dialog"
            aria-modal="true"
            aria-labelledby="passphrase-modal-titlos"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="passphrase-modal-titlos" className="streak-freeze-titlos">
              Εξαγωγή Αντιγράφου Ασφαλείας
            </h3>
            <p className="karta-ypokeimeno">
              Εισάγετε τον μυστικό κωδικό κρυπτογράφησης (τουλάχιστον 12 χαρακτήρες).
            </p>
            <div className="passphrase-modal-pedio">
              <input
                type={passphraseVisible ? 'text' : 'password'}
                className="vault-gate-eisodos"
                data-testid="backup-passphrase-input"
                placeholder="Κωδικός πρόσβασης..."
                value={passphraseInput}
                onChange={(e) => setPassphraseInput(e.target.value)}
              />
              <button
                type="button"
                className="pilegma"
                onClick={() => setPassphraseVisible((v) => !v)}
                aria-label={passphraseVisible ? 'Απόκρυψη κωδικού' : 'Εμφάνιση κωδικού'}
              >
                {passphraseVisible ? '🙈' : '👁️'}
              </button>
            </div>
            {passphraseError && <p role="alert" className="vault-gate-sfalma">{passphraseError}</p>}
            <div className="streak-freeze-energeies">
              <button
                type="button"
                className="streak-freeze-koumpi streak-freeze-koumpi-blitz"
                data-testid="backup-passphrase-submit"
                onClick={async () => {
                  if (passphraseInput.trim().length < 12) {
                    setPassphraseError('Ο κωδικός backup πρέπει να έχει τουλάχιστον 12 χαρακτήρες.');
                    return;
                  }
                  const cb = passphraseModal.callback;
                  const pass = passphraseInput.trim();
                  setPassphraseModal(null);
                  await cb(pass);
                }}
              >
                Επιβεβαίωση
              </button>
              <button
                type="button"
                className="streak-freeze-koumpi streak-freeze-koumpi-kleisimo"
                onClick={() => setPassphraseModal(null)}
              >
                Ακύρωση
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
