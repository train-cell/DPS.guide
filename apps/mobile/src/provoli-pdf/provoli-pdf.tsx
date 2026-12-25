import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { IonButton } from '@ionic/react';
import { OloniKatastasis, ProskelesioOmonimas } from '../koinima/index.js';
import { adeio, etimo, fortosi, sfalma, type Katastasi } from '../kathstasi/index.js';
import { xoris_katastasi } from '../kathstasi/index.js';
import type { Selida, Sfalma } from '@dps/core';
import { xrisiApothekisis } from '../apothiki/index.js';
import { xrisiPeriballontos } from '../periballon/provolos.js';
import { diadromi_arxeiou, fortose_exagmenes_selides, fortose_pdf, kilise_selida } from './provoli-ypiresies.js';
import { arithmos_selidon, akirose_trexousa_apostoli, einai_pdf, stilise_selida } from './pdf-ypiresies.js';
import { PROTI_SELIDA } from './parapompi.js';
import './provoli-pdf.css';

/** Κλίμακα απόδοσης της σελίδας στον καμβά· το CSS τη σμικρύνει στο πλάτος της οθόνης. */
export const KLIMAKA_SELIDAS = 1.5;

/** Ένα φορτωμένο έγγραφο: είτε PDF bytes είτε εξαγμένες σελίδες/διαφάνειες μη-PDF αρχείου (DOCX/PPTX/TXT). */
export type EgrafoPdf =
  | {
      readonly typos: 'pdf';
      readonly dyadiko: Uint8Array;
      readonly selides: number;
      readonly onomaArxeiou?: string;
    }
  | {
      readonly typos: 'keimeno';
      readonly selidesKeimenou: readonly Selida[];
      readonly selides: number;
      readonly onomaArxeiou?: string;
    };

/** Οθόνη προβολής πηγής (PDF ή εξαγμένες σελίδες DOCX/PPTX/TXT): ανοίγει από παραπομπή οδηγού/tutor. */
export default function ProvoliPdf() {
  const params = useParams<{ arxeioId: string; selida: string }>();
  const navigate = useNavigate();
  const arxeioId = params.arxeioId ?? '';
  const zitoumeni = Number.parseInt(params.selida ?? '', 10);
  const arithmosZitisis = Number.isFinite(zitoumeni) ? zitoumeni : PROTI_SELIDA;

  const periballon = xrisiPeriballontos();
  const { kodikosMathimatos, rytheseis } = xrisiApothekisis();
  const profilId = rytheseis.energoProfilId;
  const [katastasi, setKatastasi] = useState<Katastasi<EgrafoPdf>>(fortosi<EgrafoPdf>());
  const [trexousa, setTrexousa] = useState(arithmosZitisis);
  const [klimaka, setKlimaka] = useState<number>(KLIMAKA_SELIDAS);
  const [eisagomeniSelida, setEisagomeniSelida] = useState<string>(String(arithmosZitisis));
  const [proseis, setProseis] = useState(0);
  const [sfalmaApostolis, setSfalmaApostolis] = useState<Sfalma | null>(null);
  const kanvasRef = useRef<HTMLCanvasElement>(null);

  const epanalipsi = useCallback(() => {
    setTrexousa(arithmosZitisis);
    setKatastasi(fortosi<EgrafoPdf>());
    setProseis((palies) => palies + 1);
  }, [arithmosZitisis]);

  useEffect(() => {
    let zontas = true;
    void (async () => {
      const pathRes = await diadromi_arxeiou(periballon.apothiki, kodikosMathimatos, arxeioId, profilId);
      const onomaArxeiou = pathRes.ok ? pathRes.timi.split('/').pop() ?? arxeioId : arxeioId;
      const einaiPdfEpektasi = pathRes.ok && pathRes.timi.toLowerCase().endsWith('.pdf');

      const dyadiko = await fortose_pdf(periballon.apothiki, kodikosMathimatos, arxeioId, profilId);
      if (!zontas) {
        return;
      }

      // Μη-PDF αρχεία (.pptx, .docx, .txt): προβολή εξαγμένων σελίδων/διαφανειών (D08).
      if (dyadiko.ok && !einaiPdfEpektasi && !einai_pdf(dyadiko.timi)) {
        const extracted = await fortose_exagmenes_selides(
          periballon.apothiki,
          kodikosMathimatos,
          arxeioId,
          profilId,
        );
        if (!zontas) return;
        if (extracted.ok && extracted.timi.length > 0) {
          setKatastasi(
            etimo<EgrafoPdf>({
              typos: 'keimeno',
              selidesKeimenou: extracted.timi,
              selides: extracted.timi.length,
              onomaArxeiou,
            }),
          );
          const kathorismeni = kilise_selida(arithmosZitisis, extracted.timi.length);
          setTrexousa(kathorismeni);
          setEisagomeniSelida(String(kathorismeni));
          return;
        }
      }

      if (!dyadiko.ok) {
        setKatastasi(sfalma<EgrafoPdf>(dyadiko.sfalma));
        return;
      }
      const selides = await arithmos_selidon(dyadiko.timi);
      if (!zontas) {
        return;
      }
      if (!selides.ok) {
        setKatastasi(sfalma<EgrafoPdf>(selides.sfalma));
        return;
      }
      if (selides.timi < PROTI_SELIDA) {
        setKatastasi(adeio<EgrafoPdf>());
        return;
      }
      setKatastasi(etimo<EgrafoPdf>({ typos: 'pdf', dyadiko: dyadiko.timi, selides: selides.timi, onomaArxeiou }));
      const kathorismeni = kilise_selida(arithmosZitisis, selides.timi);
      setTrexousa(kathorismeni);
      setEisagomeniSelida(String(kathorismeni));
    })();
    return () => {
      zontas = false;
    };
  }, [periballon.apothiki, kodikosMathimatos, arxeioId, profilId, arithmosZitisis, proseis]);

  const eggrafo = xoris_katastasi(katastasi);

  useEffect(() => {
    const kanvas = kanvasRef.current;
    if (eggrafo === undefined || eggrafo.typos !== 'pdf' || kanvas === null) {
      return;
    }
    let akirio = false;
    void (async () => {
      const apotelesma = await stilise_selida(eggrafo.dyadiko, trexousa, kanvas, klimaka);
      if (!akirio) {
        setSfalmaApostolis(apotelesma.ok ? null : apotelesma.sfalma);
      }
    })();
    return () => {
      akirio = true;
      akirose_trexousa_apostoli();
    };
  }, [eggrafo, trexousa, klimaka]);

  useEffect(() => {
    setEisagomeniSelida(String(trexousa));
  }, [trexousa]);

  const metallo = eggrafo !== undefined ? { trexon: trexousa, synolo: eggrafo.selides } : null;

  const megenthinsi = useCallback(() => {
    setKlimaka((palaia) => Math.min(3.0, Number((palaia + 0.25).toFixed(2))));
  }, []);

  const smikrynsi = useCallback(() => {
    setKlimaka((palaia) => Math.max(0.75, Number((palaia - 0.25).toFixed(2))));
  }, []);

  const epanafora_klimakas = useCallback(() => {
    setKlimaka(KLIMAKA_SELIDAS);
  }, []);

  const metavasi_se_selida = useCallback(
    (timiKeimenou: string, synolo: number) => {
      const arithmos = Number.parseInt(timiKeimenou, 10);
      if (Number.isFinite(arithmos)) {
        const neaSelida = kilise_selida(arithmos, synolo);
        setTrexousa(neaSelida);
        setEisagomeniSelida(String(neaSelida));
      } else {
        setEisagomeniSelida(String(trexousa));
      }
    },
    [trexousa]
  );

  const onomaArxeiou = arxeioId.length > 0 ? arxeioId : 'Άγνωστο αρχείο';

  return (
    <div className="provoli-odoni" data-testid="provoli-ekran">
      <ProskelesioOmonimas
        titlos="Προβολή PDF"
        ypokeimeno={onomaArxeiou}
        akseis={
          <IonButton
            size="small"
            fill="outline"
            onClick={() => {
              navigate(-1);
            }}
            data-testid="provoli-epistrofi"
          >
            ← Πίσω
          </IonButton>
        }
      />

      <div className="provoli-ergaleia-mpara" data-testid="provoli-toolbar">
        <div className="provoli-breadcrumb">
          <span className="provoli-breadcrumb-mathima">
            {kodikosMathimatos.length > 0 ? kodikosMathimatos : 'Μάθημα'}
          </span>
          <span className="provoli-breadcrumb-diaxoristis">/</span>
          <span className="provoli-breadcrumb-arxeio" title={eggrafo?.onomaArxeiou ?? onomaArxeiou}>
            {eggrafo?.onomaArxeiou ?? onomaArxeiou}
          </span>
        </div>

        <div className="provoli-deiktis provoli-pill-badge" data-testid="provoli-selida">
          {metallo !== null ? `Σελίδα ${metallo.trexon} από ${metallo.synolo}` : 'Φόρτωση σελίδας…'}
        </div>

        <div className="provoli-zoom-cluster" role="group" aria-label="Έλεγχος μεγέθυνσης">
          <button
            type="button"
            className="provoli-zoom-koumpi"
            onClick={smikrynsi}
            disabled={klimaka <= 0.75}
            data-testid="provoli-smikrynsi"
            title="Σμίκρυνση"
            aria-label="Σμίκρυνση"
          >
            −
          </button>
          <span className="provoli-zoom-pososto" data-testid="provoli-klimaka-endeixi">
            {Math.round(klimaka * 100)}%
          </span>
          <button
            type="button"
            className="provoli-zoom-koumpi"
            onClick={megenthinsi}
            disabled={klimaka >= 3.0}
            data-testid="provoli-megenthinsi"
            title="Μεγέθυνση"
            aria-label="Μεγέθυνση"
          >
            +
          </button>
          <button
            type="button"
            className="provoli-zoom-fit-koumpi"
            onClick={epanafora_klimakas}
            data-testid="provoli-epanaphora-klimakas"
            title="Προσαρμογή πλάτους"
          >
            Fit
          </button>
        </div>
      </div>

      <OloniKatastasis
        katastasi={katastasi}
        adeioMinima="Το έγγραφο δεν έχει σελίδες."
        epanalipsiMinima="Ξανάφόρτωση"
        epanalipsi={epanalipsi}
      >
        {(egrafo) => (
          <>
            <div className="provoli-periohos">
              {egrafo.typos === 'pdf' ? (
                <div className="provoli-vivlio-plaisio">
                  <canvas ref={kanvasRef} className="provoli-kanvas" data-testid="provoli-kanvas" />
                </div>
              ) : (
                <article className="provoli-keimeno-selidas karta" data-testid="provoli-keimeno-selidas">
                  <p className="karta-ypokeimeno">
                    Προβολή εξαγμένου κειμένου πηγής ({egrafo.onomaArxeiou ?? onomaArxeiou} · Σελίδα/Διαφάνεια {trexousa})
                  </p>
                  <div className="odigos-paragrafos">
                    {(egrafo.selidesKeimenou.find((s) => s.arithmos === trexousa) ?? egrafo.selidesKeimenou[trexousa - 1])?.keimeno ??
                      'Δεν υπάρχει εξαγμένο κείμενο για αυτή τη σελίδα.'}
                  </div>
                </article>
              )}
              {sfalmaApostolis !== null && (
                <p className="provoli-sfalma" data-testid="provoli-sfalma-apostolis">
                  {sfalmaApostolis.minima}
                </p>
              )}
            </div>

            <div className="odoni-xeiris provoli-pligi provoli-katw-mpara" data-testid="provoli-docked-bar">
              <IonButton
                size="small"
                fill="outline"
                disabled={trexousa <= PROTI_SELIDA}
                onClick={() => {
                  setTrexousa((trexon) => Math.max(PROTI_SELIDA, trexon - 1));
                }}
                data-testid="provoli-proigoumeno"
              >
                ‹ Προηγούμενη
              </IonButton>

              <form
                className="provoli-metavasi-forma"
                onSubmit={(e) => {
                  e.preventDefault();
                  metavasi_se_selida(eisagomeniSelida, egrafo.selides);
                }}
              >
                <span className="provoli-metavasi-etiketa">Σελ.</span>
                <input
                  type="number"
                  min={PROTI_SELIDA}
                  max={egrafo.selides}
                  value={eisagomeniSelida}
                  onChange={(e) => setEisagomeniSelida(e.target.value)}
                  onBlur={() => metavasi_se_selida(eisagomeniSelida, egrafo.selides)}
                  className="provoli-metavasi-eisodos"
                  data-testid="provoli-metavasi-selidas"
                  aria-label="Μετάβαση σε σελίδα"
                />
                <span className="provoli-metavasi-synolo">/ {egrafo.selides}</span>
              </form>

              <IonButton
                size="small"
                disabled={trexousa >= egrafo.selides}
                onClick={() => {
                  setTrexousa((trexon) => Math.min(egrafo.selides, trexon + 1));
                }}
                data-testid="provoli-epomeno"
              >
                Επόμενη ›
              </IonButton>
            </div>
          </>
        )}
      </OloniKatastasis>
    </div>
  );
}
