import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { xrisiApothekisis } from '../../apothiki/index.js';
import { Karta } from '../../koinima/index.js';
import { xrisiPeriballontosProairetika } from '../../periballon/provolos.js';
import {
  epivevaiose_energo_profil,
  pare_energo_profil,
  type ApantisiEpivevaiosis,
  type ProfilLms,
} from '../../ypiresies/profil.js';

/**
 * Ζητά μία φορά επιβεβαίωση όταν παλιά δεδομένα δεν αντιστοιχίστηκαν με βεβαιότητα σε LMS.
 * Μέχρι να απαντήσει ο χρήστης, δεν συγχρονίζονται και δεν στέλνονται πουθενά.
 */
export function EpivevaiosiProfil() {
  const periballon = xrisiPeriballontosProairetika();
  const { proodhos, ananeose } = xrisiApothekisis();
  const apothiki = periballon?.apothiki;
  const [profil, setProfil] = useState<ProfilLms | null>(null);
  const [sfalma, setSfalma] = useState<string | null>(null);

  useEffect(() => {
    if (apothiki === undefined) return;
    let energo = true;
    void pare_energo_profil(apothiki).then((p) => { if (energo) setProfil(p); }).catch(() => undefined);
    return () => { energo = false; };
  }, [apothiki, proodhos]);

  if (apothiki === undefined || profil?.xreiazetaiEpivevaiosi !== true) return null;

  const apantise = async (apantisi: ApantisiEpivevaiosis): Promise<void> => {
    setSfalma(null);
    const res = await epivevaiose_energo_profil(apothiki, apantisi);
    if (!res.ok) {
      setSfalma(res.sfalma.minima);
      return;
    }
    setProfil(res.timi);
    await ananeose?.();
  };

  return (
    <Karta
      titlos="Επιβεβαίωσε τα παλιά σου δεδομένα"
      ypokeimeno={
        profil.origin === ''
          ? 'Βρήκαμε μαθήματα από παλαιότερη έκδοση, χωρίς τη διεύθυνση του LMS από όπου ήρθαν. Κανένα αρχείο δεν άλλαξε.'
          : `Βρήκαμε μαθήματα από παλαιότερη έκδοση. Πιθανότατα ανήκουν στο ${profil.baseUrl}, αλλά δεν είναι βέβαιο. Κανένα αρχείο δεν άλλαξε.`
      }
      stoixeia={
        <div className="odoni-xeiris" data-testid="epivevaiosi-profil">
          {profil.origin !== '' && (
            <button type="button" className="pilegma pilegma-entono" onClick={() => void apantise('anikei')}>
              Ναι, είναι από εκεί
            </button>
          )}
          <button type="button" className="pilegma" onClick={() => void apantise('topiko')}>
            Κράτησέ τα μόνο στη συσκευή
          </button>
          <Link to="/proedri" className="pilegma">Σύνδεση με το ίδρυμά μου</Link>
          {sfalma !== null && <p role="alert" className="karta-ypokeimeno">{sfalma}</p>}
        </div>
      }
    />
  );
}
