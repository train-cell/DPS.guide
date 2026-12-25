import { useEffect, useState } from 'react';
import type { ApothikiPyli, KartaPaketou, PaketoKartonPayload } from '@dps/core';
import { epikyrosi_paketou, topiki_imerominia_iso } from '@dps/core';
import { fortose_proodho, katagrapse_leitner_apantisi, xrisiApothekisis } from '../../apothiki/index.js';
import { Karta } from '../../koinima/index.js';
import { xrisiPeriballontos } from '../../periballon/provolos.js';
import { asfales_tmima_diadromis, diadromi_sto_profil } from '../../ypiresies/profil.js';
import { AutoelegchosErwtisi } from './autoelegchos-erwtisi.js';

const fakelos_decks = (kodikos: string, profilId?: string): string =>
  diadromi_sto_profil(`${kodikos}/.spoudes/decks`, profilId);

/** Διαδρομή αποθηκευμένου πακέτου· διαφορετικά ids (και ελληνικά) δεν πέφτουν ποτέ στο ίδιο αρχείο. */
export function diadromi_deck(kodikos: string, deckId: string, profilId?: string): string {
  return `${fakelos_decks(kodikos, profilId)}/${asfales_tmima_diadromis(deckId)}.json`;
}

interface FortomenaDecks {
  readonly paketa: readonly { readonly diadromi: string; readonly paketo: PaketoKartonPayload }[];
  /** Αρχεία που υπάρχουν αλλά δεν διαβάζονται· δηλώνονται, δεν κρύβονται. */
  readonly mi_anagnosima: number;
}

/** Διαβάζει και επικυρώνει όλα τα πακέτα καρτών ενός μαθήματος από το vault. */
export async function fortose_decks(apothiki: ApothikiPyli, kodikos: string, profilId?: string): Promise<FortomenaDecks> {
  const lista = await apothiki.lista(fakelos_decks(kodikos, profilId));
  if (!lista.ok) {
    if (lista.sfalma.kodikos === 'DEN_VRETHIKE') return { paketa: [], mi_anagnosima: 0 };
    throw new Error(lista.sfalma.minima);
  }
  const paketa: { diadromi: string; paketo: PaketoKartonPayload }[] = [];
  let mi_anagnosima = 0;
  for (const diadromi of lista.timi.filter((d) => d.endsWith('.json'))) {
    const keimeno = await apothiki.diavase_keimeno(diadromi);
    try {
      if (!keimeno.ok) throw new Error(keimeno.sfalma.minima);
      const paketo: unknown = JSON.parse(keimeno.timi);
      epikyrosi_paketou(paketo);
      paketa.push({ diadromi, paketo });
    } catch {
      mi_anagnosima += 1;
    }
  }
  return { paketa: paketa.sort((a, b) => a.paketo.titlos.localeCompare(b.paketo.titlos, 'el')), mi_anagnosima };
}

const ennoia_kartas = (karta: KartaPaketou): string => karta.ennoia?.trim() || karta.erwtisi;

/** Τα πακέτα καρτών που έχει εισαγάγει ο φοιτητής, με μελέτη που ενημερώνει το Leitner του μαθήματος. */
export function ApothikevmenaDecks({
  kodikosMathimatos,
  profilId,
  ekdosi,
}: {
  readonly kodikosMathimatos: string;
  readonly profilId?: string | undefined;
  /** Αυξάνεται μετά από κάθε εισαγωγή ώστε η λίστα να ξαναδιαβάζεται. */
  readonly ekdosi: number;
}) {
  const periballon = xrisiPeriballontos();
  const { ananeose } = xrisiApothekisis();
  const [decks, setDecks] = useState<FortomenaDecks | null>(null);
  const [anoixto, setAnoixto] = useState<string | null>(null);
  const [koutia, setKoutia] = useState<Readonly<Record<string, number>>>({});
  const [sfalma, setSfalma] = useState<string | null>(null);

  useEffect(() => {
    let energo = true;
    void Promise.all([
      fortose_decks(periballon.apothiki, kodikosMathimatos, profilId),
      fortose_proodho(periballon.apothiki, kodikosMathimatos, profilId),
    ]).then(([fortomena, proodhos]) => {
      if (!energo) return;
      setDecks(fortomena);
      setKoutia(Object.fromEntries((proodhos.katastasiMathisis ?? []).map((k) => [k.ennoia, k.kouti])));
    }).catch((aitia: unknown) => {
      if (energo) setSfalma(aitia instanceof Error ? aitia.message : 'Τα πακέτα δεν διαβάστηκαν.');
    });
    return () => { energo = false; };
  }, [periballon.apothiki, kodikosMathimatos, profilId, ekdosi]);

  const apantise = async (karta: KartaPaketou, sosto: boolean): Promise<void> => {
    setSfalma(null);
    const res = await katagrapse_leitner_apantisi(
      periballon.apothiki,
      kodikosMathimatos,
      ennoia_kartas(karta),
      sosto,
      topiki_imerominia_iso(periballon.rologi.tora()),
      profilId,
    );
    if (!res.ok) {
      setSfalma(`Η απάντησή σου δεν αποθηκεύτηκε: ${res.sfalma.minima}`);
      return;
    }
    setKoutia(Object.fromEntries(res.timi.map((k) => [k.ennoia, k.kouti])));
    await ananeose?.();
  };

  const epilegmeno = decks?.paketa.find((d) => d.diadromi === anoixto)?.paketo;
  return (
    <Karta
      titlos="Τα πακέτα μου"
      ypokeimeno={
        decks === null || decks.paketa.length > 0
          ? 'Πακέτα καρτών που έχεις εισαγάγει σε αυτό το μάθημα.'
          : 'Δεν έχεις εισαγάγει ακόμη πακέτο καρτών σε αυτό το μάθημα.'
      }
      stoixeia={
        <div className="odoni-lista" data-testid="odigos-apothikevmena-decks">
          {sfalma !== null && <p role="alert" className="karta-ypokeimeno">{sfalma}</p>}
          {decks !== null && decks.mi_anagnosima > 0 && (
            <p role="alert" className="karta-ypokeimeno">
              {decks.mi_anagnosima === 1 ? '1 αποθηκευμένο πακέτο δεν διαβάζεται.' : `${decks.mi_anagnosima} αποθηκευμένα πακέτα δεν διαβάζονται.`}{' '}
              Δεν διαγράφηκε τίποτα· εισήγαγε ξανά το πακέτο αν το έχεις.
            </p>
          )}
          {decks?.paketa.map(({ diadromi, paketo }) => (
            <button
              key={diadromi}
              type="button"
              className={`pilegma${anoixto === diadromi ? ' pilegma-entono' : ''}`}
              aria-expanded={anoixto === diadromi}
              data-testid="odigos-deck"
              onClick={() => setAnoixto((p) => (p === diadromi ? null : diadromi))}
            >
              {paketo.titlos} · {paketo.kartes.length === 1 ? '1 κάρτα' : `${paketo.kartes.length} κάρτες`}
            </button>
          ))}
          {epilegmeno?.kartes.map((karta, i) => (
            <AutoelegchosErwtisi
              key={`${anoixto}-${karta.id ?? i}`}
              arithmos={i + 1}
              erwtisi={karta.erwtisi}
              apantisi={karta.apantisi}
              ennoia={ennoia_kartas(karta)}
              kouti={koutia[ennoia_kartas(karta)] ?? 1}
              onApantisi={(sosto) => apantise(karta, sosto)}
            />
          ))}
        </div>
      }
    />
  );
}
