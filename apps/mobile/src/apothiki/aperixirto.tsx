import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Periballon } from '../periballon/periballon.js';
import { xrisiPeriballontos } from '../periballon/provolos.js';
import type { Rytheseis, Proodhos } from './apothiki-typoi.js';
import {
  fortose_proodho,
  fortose_rytheseis,
  enimerose_rytheseis,
  allaxe_aristeia,
  proedapes_proodhou,
  proedapes_rytheseis,
} from './apothiki-ypiresies.js';
import { fortose_mathimata_apo_apothiki } from '../ypiresies/mathimata.js';
import { metavasi_palaiou_vault_se_profil } from '../ypiresies/profil.js';
import { pare_trexon_thema, thete_thema } from '../design/themata.js';

/** Τι εκθέτει ο πάροχος της κατάστασης αποθήκευσης στην εφαρμογή. */
export interface ApothikiSyntheseon {
  /** Οι ρυθμίσεις, φορτωμένες από τη θύρα αποθήκευσης. */
  readonly rytheseis: Rytheseis;
  /** Η πρόοδος του επιλεγμένου μαθήματος. */
  readonly proodhos: Proodhos;
  /** Ο κωδικός μαθήματος για τον οποίο φορτώθηκε η πρόοδος. */
  readonly kodikosMathimatos: string;
  /** Αλλάζει μια ενότητα ως ολοκληρωμένη/μη και αποθηκεύει. */
  readonly allaxe_telia: (enotitaId: string) => Promise<void>;
  /** Αποθηκεύει νέες ρυθμίσεις. */
  readonly allaxe_rytheseis: (allages: Partial<Rytheseis>) => Promise<void>;
  /** Αλλάζει το ενεργό μάθημα και επαναφορτώνει την πρόοδο. */
  readonly allaxe_kodiko_mathimatos: (kodikos: string) => void;
  /** Επαναφορτώνει ρυθμίσεις, ενεργό μάθημα και πρόοδο από το vault (π.χ. μετά από sync/offline). */
  readonly ananeose?: () => Promise<void>;
}

/** Το κοινό context της κατάστασης αποθήκευσης (εξάγεται για δοκιμές στατικής απόδοσης). */
export const ApothikiSunexo = createContext<ApothikiSyntheseon | null>(null);

/** Ιδιότητες του παρόχου. */
export interface ParoxeProps {
  readonly children: ReactNode;
  /** Προαιρετικό Periballon για tests· προεπιλογή το περιβάλλον από τον πάροχο εφαρμογής. */
  readonly periballon?: Periballon;
  /** Ποιο μάθημα φορτώνει η αρχική πρόοδος. */
  readonly kodikosMathimatos?: string;
}

/** Παρέχει τις ρυθμίσεις και την πρόοδο σε ολόκληρη την εφαρμογή, φορτωμένα από τη θύρα αποθήκευσης. */
export function ParoxeApothekisis({ children, periballon, kodikosMathimatos: arxikosKodikos = '' }: ParoxeProps) {
  const periballonEfarmogis = xrisiPeriballontos();
  const pyles = useMemo(
    () => periballon ?? periballonEfarmogis,
    [periballon, periballonEfarmogis]
  );
  const [rytheseis, setRytheseis] = useState<Rytheseis>(proedapes_rytheseis);
  const [proodhos, setProodhos] = useState<Proodhos>(proedapes_proodhou);
  const proodhosRef = useRef<Proodhos>(proodhos);
  proodhosRef.current = proodhos;
  const [kodikosMathimatos, setKodikosMathimatos] = useState<string>(arxikosKodikos);
  const [fortizomeni, setFortizomeni] = useState(true);

  useEffect(() => {
    setKodikosMathimatos(arxikosKodikos);
  }, [arxikosKodikos]);

  useEffect(() => {
    thete_thema(pare_trexon_thema(rytheseis.themaId));
  }, [rytheseis.themaId]);

  const [ananeosiCounter, setAnaneosiCounter] = useState(0);

  useEffect(() => {
    let zalive = true;
    void (async () => {
      try {
        const migrated = await metavasi_palaiou_vault_se_profil(pyles.apothiki, pyles.mystika);
        const fortesRytheseis = await fortose_rytheseis(pyles.apothiki);
        const profilId = fortesRytheseis.energoProfilId ?? migrated?.id;
        const mathimataKatastasi = await fortose_mathimata_apo_apothiki(pyles.apothiki, profilId);

        let trexonKodikos = kodikosMathimatos;
        if (mathimataKatastasi.katastasi === 'etimo' && mathimataKatastasi.dedomena.length > 0) {
          const yparxei = mathimataKatastasi.dedomena.some((m) => m.kodikos === trexonKodikos);
          if (!yparxei) {
            trexonKodikos = mathimataKatastasi.dedomena[0]?.kodikos ?? trexonKodikos;
            setKodikosMathimatos(trexonKodikos);
          }
        }

        const fortesProodhos = await fortose_proodho(pyles.apothiki, trexonKodikos, profilId);
        if (zalive) {
          setRytheseis(fortesRytheseis);
          setProodhos(fortesProodhos);
          setFortizomeni(false);
        }
      } catch {
        if (zalive) {
          setFortizomeni(false);
        }
      }
    })();
    return () => {
      zalive = false;
    };
  }, [pyles, kodikosMathimatos, ananeosiCounter]);

  const ananeose = useCallback(async () => {
    setAnaneosiCounter((c) => c + 1);
  }, []);

  const allaxe_telia = useCallback(
    async (enotitaId: string) => {
      const trexousa = proodhosRef.current;
      const nea = await allaxe_aristeia(
        pyles.apothiki,
        kodikosMathimatos,
        enotitaId,
        !trexousa.aristeiesEnotiton.includes(enotitaId),
        rytheseis.energoProfilId,
      );
      proodhosRef.current = nea;
      setProodhos(nea);
    },
    [pyles, kodikosMathimatos, rytheseis.energoProfilId]
  );

  const allaxe_rytheseis_cb = useCallback(
    async (allages: Partial<Rytheseis>) => {
      const saved = await enimerose_rytheseis(pyles.apothiki, allages);
      if (!saved.ok) {
        throw new Error(saved.sfalma.minima);
      }
      setRytheseis(saved.timi);
    },
    [pyles]
  );

  const allaxe_kodiko_mathimatos = useCallback(
    (kodikos: string) => {
      setKodikosMathimatos(kodikos);
      void fortose_proodho(pyles.apothiki, kodikos, rytheseis.energoProfilId).then((neaProodhos) => {
        setProodhos(neaProodhos);
      });
    },
    [pyles, rytheseis.energoProfilId]
  );

  const timi = useMemo<ApothikiSyntheseon>(
    () => ({
      rytheseis,
      proodhos,
      kodikosMathimatos,
      allaxe_telia,
      allaxe_rytheseis: allaxe_rytheseis_cb,
      allaxe_kodiko_mathimatos,
      ananeose,
    }),
    [rytheseis, proodhos, kodikosMathimatos, allaxe_telia, allaxe_rytheseis_cb, allaxe_kodiko_mathimatos, ananeose]
  );

  if (fortizomeni) {
    return null;
  }
  return <ApothikiSunexo.Provider value={timi}>{children}</ApothikiSunexo.Provider>;
}

/** Πρόσβαση στην κατάσταση αποθήκευσης· επιστρέφει αρχικές τιμές αν δεν υπάρχει Provider. */
export function xrisiApothekisis(): ApothikiSyntheseon {
  const timi = useContext(ApothikiSunexo);
  if (timi) {
    return timi;
  }
  async function noOpTelia() {
    return undefined;
  }
  async function noOpRytheseis() {
    return undefined;
  }
  function noOpKodiko() {
    return undefined;
  }
  const defaultTimi: ApothikiSyntheseon = {
    rytheseis: proedapes_rytheseis(),
    proodhos: proedapes_proodhou(),
    kodikosMathimatos: '',
    allaxe_telia: noOpTelia,
    allaxe_rytheseis: noOpRytheseis,
    allaxe_kodiko_mathimatos: noOpKodiko,
  };
  return defaultTimi;
}
