/**
 * Δοχείο της οθόνης ειδοποιήσεων (κάρτα P3).
 *
 * Φορτώνει την κατάσταση μέσω της δομική πύλας `EidopoiisiYpiresies` και την παραδίδει
 * στο παρουσιαστικό `OraEidopoiseon`. Δεν εισάγει το `@capacitor/local-notifications`:
 * η σύνδεση με το πραγματικό plugin γίνεται στο bootstrap της εφαρμογής
 * (δες `docs/requests/G-01.md`).
 *
 * Ποτέ λευκή οθόνη: χωρίς πύλα η οθόνη παραμένει σε φόρτωση με εξήγηση, όχι κενή σελίδα.
 */

import { useCallback, useEffect, useState } from 'react';
import { MEGISTOS_ARITHMOS_EIDOPOIISEON, type Programma, type RologiPyli } from '@dps/core';
import { apo_apotelesma, fortosi } from '../kathstasi/index.js';
import type { Katastasi } from '../kathstasi/index.js';
import { OraEidopoiseon } from './ora-eidopoiseon.js';
import { MINIMA_SFALMA, pare_proedries } from './eidopoiiseis-ypiresies.js';
import { proedapes_eidopoiseis } from './eidopoiiseis-typoi.js';
import type {
  AitimaEidopoiisisPlanou,
  EidopoiisiProgrammatismeni,
  EidopoiisiYpiresies,
  KatastasiAdieas,
} from './eidopoiiseis-typoi.js';

/**
 * Λεπτά αναβολής της δοκιμαστικής ειδοποίησης — δύο λεπτά, ώστε ο χρήστης να έχει
 * χρόνο να κλείσει την εφαρμογή και να δει ότι η ειδοποίηση έφτασε (οδηγός P3).
 */
export const KHRISI_DOKIMIS_MS = 2 * 60 * 1000;

/** Μετατρέπει το κοινό πρόγραμμα σε αιτήματα τοπικών ειδοποιήσεων (D13). */
export function ftiaxe_aitimata_eidopoiseon_planou(
  programma: Programma | null | undefined,
  leptaProeidopoisis: number,
  idiotikoiTitloi: boolean,
  tora: Date = new Date(),
): AitimaEidopoiisisPlanou[] {
  if (!programma || programma.meres.length === 0) return [];
  const aitimata: AitimaEidopoiisisPlanou[] = [];
  for (const mera of programma.meres) {
    if (aitimata.length >= MEGISTOS_ARITHMOS_EIDOPOIISEON) break;
    const proti = mera.ergasies[0];
    if (!proti) continue;
    // Προγραμματισμός στις 18:00 τοπική ώρα ημέρας μελέτης, μείον τα λεπτά προειδοποίησης
    const [etos, minas, imera] = mera.imerominia.split('-').map(Number);
    if (!etos || !minas || !imera) continue;
    const target = new Date(etos, minas - 1, imera, 18, 0, 0, 0);
    const otan = new Date(target.getTime() - leptaProeidopoisis * 60 * 1000);
    if (otan.getTime() <= tora.getTime()) continue;
    const titlos = idiotikoiTitloi
      ? 'Υπενθύμιση μελέτης DPS.guide'
      : `Υπενθύμιση μελέτης · ${proti.kodikos_mathimatos}`;
    const soma = idiotikoiTitloi
      ? `Έχεις προγραμματισμένη συνεδρία μελέτης (${Math.round(proti.lepta)} λεπτά).`
      : `${proti.titlos} (${Math.round(proti.lepta)} λεπτά)`;
    aitimata.push({
      kleidiEnotitas: `plan-${mera.imerominia}-${proti.kodikos_mathimatos}-${proti.enotita_id}`,
      titlos,
      soma,
      otan,
    });
  }
  return aitimata;
}

/** Ιδιότητες του δοχείου. */
export interface RythisiesEidopoiseonProps {
  /** Η πύλα ειδοποιήσεων· χωρίς αυτή η οθόνη δείχνει φόρτωση, όχι λευκή οθόνη. */
  readonly ypiresies?: EidopoiisiYpiresies;
  /** Ελεύθερο κείμενο ενότητας για τα μηνύματα — ποτέ κωδικός μαθήματος. */
  readonly onoma?: string;
  readonly context?: { readonly courseTitle: string; readonly sectionTitle: string } | undefined;
  /** Κοινό πρόγραμμα μελέτης από τον planner για πραγματικό προγραμματισμό υπενθυμίσεων (D13). */
  readonly programma?: Programma | null | undefined;
  /** Αποθηκευμένη επιλογή «ενεργές»· μαζί με την άδεια της συσκευής ορίζει τον διακόπτη. */
  readonly arxikesEnergies?: boolean | undefined;
  /** Αποθηκευμένα λεπτά προειδοποίησης. */
  readonly arxikaLepta?: number | undefined;
  /** Αποθηκευμένη ρύθμιση ιδιωτικών τίτλων. */
  readonly arxikoiIdiotikoiTitloi?: boolean | undefined;
  /** Ρολόι για ντετερμινιστικό υπολογισμό ώρας υπενθυμίσεων. */
  readonly rologi?: RologiPyli | undefined;
  /** Callback αποθήκευσης αλλαγών ρυθμίσεων στο vault. */
  readonly onAllagiRythmiseon?: (patch: {
    readonly einaiEidopoieseis?: boolean;
    readonly leptaEidopoiseon?: number;
    readonly idiotikoiTitloiEidopoiseon?: boolean;
  }) => Promise<void> | void;
  /** Επιτρέπει στα τεστ να δώσουν κατάσταση χωρίς πύλα (μόνο για tests). */
  readonly arxikiKatastasi?: Katastasi<EidopoiisiProgrammatismeni[]>;
}

export default function RythisiesEidopoiseon({
  ypiresies,
  onoma = '',
  context,
  programma,
  arxikesEnergies = true,
  arxikaLepta,
  arxikoiIdiotikoiTitloi = false,
  rologi,
  onAllagiRythmiseon,
  arxikiKatastasi,
}: RythisiesEidopoiseonProps) {
  const proedapes = proedapes_eidopoiseis();
  const [adia, setAdia] = useState<KatastasiAdieas | null>(null);
  const [rytheseis, setRytheseis] = useState(() => ({
    ...proedapes,
    leptaProeidopoisis: arxikaLepta !== undefined ? pare_proedries(arxikaLepta) : proedapes.leptaProeidopoisis,
    idiotikoiTitloi: arxikoiIdiotikoiTitloi,
  }));
  const [katastasi, setKatastasi] = useState<Katastasi<EidopoiisiProgrammatismeni[]>>(
    () => arxikiKatastasi ?? fortosi()
  );
  const [apotel, setApotel] = useState<string | null>(null);
  const [ekkremeisEggrafes, setEkkremeisEggrafes] = useState(0);

  useEffect(() => {
    setRytheseis((palies) => ({
      ...palies,
      ...(arxikaLepta !== undefined ? { leptaProeidopoisis: pare_proedries(arxikaLepta) } : {}),
      idiotikoiTitloi: arxikoiIdiotikoiTitloi,
    }));
  }, [arxikaLepta, arxikoiIdiotikoiTitloi]);

  const fortose = useCallback(() => {
    if (ypiresies === undefined) {
      return;
    }
    void (async () => {
      setKatastasi(fortosi());
      const proedres = await ypiresies.lista();
      setKatastasi(apo_apotelesma(proedres, (dedomena) => dedomena.length === 0));
    })();
  }, [ypiresies]);

  useEffect(() => {
    if (ypiresies === undefined) {
      return;
    }
    void (async () => {
      const stathmosAdias = await ypiresies.zitise_adia();
      if (!stathmosAdias.ok) {
        setApotel(MINIMA_SFALMA);
        return;
      }
      setAdia(stathmosAdias.timi);
      setRytheseis((palies) => ({ ...palies, einaiEnergies: arxikesEnergies && stathmosAdias.timi === 'granted' }));
    })();
    fortose();
  }, [ypiresies, fortose, arxikesEnergies]);

  const apothikefse = useCallback(async (patch: Parameters<NonNullable<typeof onAllagiRythmiseon>>[0]) => {
    setEkkremeisEggrafes((n) => n + 1);
    try {
      await onAllagiRythmiseon?.(patch);
    } catch {
      setApotel('Η ρύθμιση δεν αποθηκεύτηκε. Δοκίμασε ξανά.');
    } finally {
      setEkkremeisEggrafes((n) => n - 1);
    }
  }, [onAllagiRythmiseon]);

  const allaze_lepta = useCallback((lepta: number) => {
    const kathara = pare_proedries(lepta);
    setRytheseis((palies) => ({ ...palies, leptaProeidopoisis: kathara }));
    void apothikefse({ leptaEidopoiseon: kathara });
  }, [apothikefse]);

  const allaze_idiotikous_titlous = useCallback((energo: boolean) => {
    setRytheseis((palies) => ({ ...palies, idiotikoiTitloi: energo }));
    void apothikefse({ idiotikoiTitloiEidopoiseon: energo });
  }, [apothikefse]);

  const zitise_adeia = useCallback(() => {
    if (ypiresies === undefined) {
      return;
    }
    void (async () => {
      if (rytheseis.einaiEnergies) {
        // Ο διακόπτης κλείνει: η άδεια της συσκευής μένει, οι υπενθυμίσεις ακυρώνονται.
        const akyrosi = await ypiresies.akiro_ol();
        if (!akyrosi.ok) {
          setApotel(MINIMA_SFALMA);
          return;
        }
        setRytheseis((palies) => ({ ...palies, einaiEnergies: false }));
        await apothikefse({ einaiEidopoieseis: false });
        fortose();
        return;
      }
      const a = await ypiresies.zitisi_adias();
      if (!a.ok) {
        setApotel(MINIMA_SFALMA);
        return;
      }
      setAdia(a.timi);
      const energo = a.timi === 'granted';
      setRytheseis((palies) => ({ ...palies, einaiEnergies: energo }));
      await apothikefse({ einaiEidopoieseis: energo });
    })();
  }, [ypiresies, apothikefse, fortose, rytheseis.einaiEnergies]);

  const sygxronise_plano = useCallback(() => {
    if (ypiresies === undefined) return;
    void (async () => {
      const aitimata = ftiaxe_aitimata_eidopoiseon_planou(
        programma,
        rytheseis.leptaProeidopoisis,
        rytheseis.idiotikoiTitloi === true,
        rologi?.tora() ?? new Date(),
      );
      if (aitimata.length === 0) {
        setApotel('Δεν υπάρχουν μελλοντικές συνεδρίες στο πρόγραμμα για υπενθύμιση.');
        return;
      }
      if (!ypiresies.programmatise_planou) {
        setApotel('Η πλατφόρμα δεν υποστηρίζει μαζικό προγραμματισμό πλάνου.');
        return;
      }
      const res = await ypiresies.programmatise_planou(aitimata);
      setApotel(
        res.ok
          ? `Προγραμματίστηκαν ${res.timi.length} τοπικές υπενθυμίσεις από το πλάνο σου.`
          : res.sfalma.minima,
      );
      fortose();
    })();
  }, [ypiresies, programma, rytheseis.leptaProeidopoisis, rytheseis.idiotikoiTitloi, rologi, fortose]);

  const dokimi = useCallback(() => {
    if (ypiresies === undefined) {
      return;
    }
    void (async () => {
      const otn = new Date((rologi?.tora().getTime() ?? Date.now()) + KHRISI_DOKIMIS_MS);
      const dokimiContext = rytheseis.idiotikoiTitloi === true ? undefined : context;
      const a = await ypiresies.programmatise_dokimi(otn, rytheseis.leptaProeidopoisis, dokimiContext);
      setApotel(a.ok ? 'Η δοκιμαστική ειδοποίηση μπήκε σε αναμονή.' : MINIMA_SFALMA);
      fortose();
    })();
  }, [ypiresies, rytheseis.leptaProeidopoisis, rytheseis.idiotikoiTitloi, rologi, fortose, context]);

  const akiro_oles = useCallback(() => {
    if (ypiresies === undefined) {
      return;
    }
    void (async () => {
      const a = await ypiresies.akiro_ol();
      setApotel(a.ok ? 'Ακυρώθηκαν όλες οι υπενθυμίσεις.' : MINIMA_SFALMA);
      fortose();
    })();
  }, [ypiresies, fortose]);

  if (ypiresies === undefined) {
    return (
      <div className="odoni-lista" data-testid="eidopoiseis-ekran">
        <OraEidopoiseon
          katastasi={katastasi}
          adia={null}
          rytheseis={proedapes}
          allaze_lepta={allaze_lepta}
          allaze_idiotikous_titlous={allaze_idiotikous_titlous}
          apothikevetai={ekkremeisEggrafes > 0}
          sygxronise_plano={sygxronise_plano}
          zitise_adeia={zitise_adeia}
          dokimi={dokimi}
          akiro_oles={akiro_oles}
          epanalipsi={fortose}
          apotel={apotel}
          onoma={onoma}
        />
      </div>
    );
  }

  return (
    <OraEidopoiseon
      katastasi={katastasi}
      adia={adia}
      rytheseis={rytheseis}
      allaze_lepta={allaze_lepta}
      allaze_idiotikous_titlous={allaze_idiotikous_titlous}
          apothikevetai={ekkremeisEggrafes > 0}
      sygxronise_plano={sygxronise_plano}
      zitise_adeia={zitise_adeia}
      dokimi={dokimi}
      akiro_oles={akiro_oles}
      epanalipsi={fortose}
      apotel={apotel}
      onoma={onoma}
    />
  );
}
