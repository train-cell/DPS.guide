import { useState } from 'react';
import { Pilegma } from '../../koinima/index.js';

/** Επιστρέφει τη λεζάντα για το κουτί Leitner (1 έως 5). */
export function lezanta_leitner_koutioy(kouti?: number): string {
  if (kouti === 5) return 'Κουτί 5: Κατοχυρωμένη';
  if (kouti === 4) return 'Κουτί 4';
  if (kouti === 3) return 'Κουτί 3';
  if (kouti === 2) return 'Κουτί 2';
  return 'Κουτί 1';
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
