import { useEffect, useState } from 'react';
import { xrisiApothekisis } from '../../apothiki/index.js';
import { Karta } from '../../koinima/index.js';
import { xrisiPeriballontosProairetika } from '../../periballon/provolos.js';
import { useVaultSecurity } from '../../vault/vault-gate.js';

/** Πόσα αρχεία έχει ήδη χειριστεί ο χρήστης· αν βρεθούν άλλα, η κάρτα ξαναεμφανίζεται. */
const DIADROMI_SIMEIOSIS = 'syngrouseis-metaforas.json';

/** Εμφανίζεται μόνο όταν η μεταφορά iOS διέσωσε παλιά αρχεία που διέφεραν από τα τρέχοντα. */
export function SyngrouseisMetaforas() {
  const vault = useVaultSecurity();
  const apothiki = xrisiPeriballontosProairetika()?.apothiki;
  const { ananeose } = xrisiApothekisis();
  const lista = vault?.listMigrationConflicts;
  const [plithos, setPlithos] = useState(0);
  const [kodikos, setKodikos] = useState('');
  const [ergasia, setErgasia] = useState(false);
  const [sfalma, setSfalma] = useState<string | null>(null);
  const [apotelesma, setApotelesma] = useState<string | null>(null);

  useEffect(() => {
    if (lista === undefined || apothiki === undefined) return;
    let energo = true;
    void (async () => {
      const [arxeia, simeiosi] = await Promise.all([lista(), apothiki.diavase_keimeno(DIADROMI_SIMEIOSIS)]);
      const idi = simeiosi.ok ? (JSON.parse(simeiosi.timi) as { readonly plithos?: number }).plithos : undefined;
      if (energo && idi !== arxeia.length) setPlithos(arxeia.length);
    })().catch((aitia: unknown) => {
      if (energo) setSfalma(aitia instanceof Error ? aitia.message : 'Ο έλεγχος παλιών αρχείων απέτυχε.');
    });
    return () => { energo = false; };
    // Η λίστα διαβάζεται μία φορά ανά άνοιγμα: η μεταφορά τρέχει μόνο στην εκκίνηση της εφαρμογής.
  }, [apothiki]);

  if (vault?.recoverMigrationConflicts === undefined || apothiki === undefined) return null;
  if (plithos === 0 && apotelesma === null && sfalma === null) return null;
  const anaktise = vault.recoverMigrationConflicts;

  const simeiose = async (): Promise<void> => {
    const res = await apothiki.grapse_keimeno(DIADROMI_SIMEIOSIS, JSON.stringify({ plithos }));
    if (!res.ok) throw new Error(res.sfalma.minima);
    setPlithos(0);
  };
  const ektelese = async (energeia: () => Promise<void>): Promise<void> => {
    setErgasia(true);
    setSfalma(null);
    try {
      await energeia();
    } catch (aitia) {
      setSfalma(aitia instanceof Error ? aitia.message : 'Η ενέργεια απέτυχε.');
    } finally {
      setErgasia(false);
    }
  };
  const anaktisi = () => ektelese(async () => {
    const r = await anaktise(kodikos);
    setKodikos('');
    setApotelesma([
      `Προστέθηκαν ${r.prostethikan} αρχεία, ${r.idia} ήταν ήδη ίδια.`,
      r.diaforetika.length > 0
        ? `${r.diaforetika.length} διέφεραν και κρατήθηκε η τρέχουσα έκδοσή τους: ${r.diaforetika.slice(0, 5).join(', ')}${r.diaforetika.length > 5 ? '…' : ''}`
        : '',
      r.mi_anagnosima > 0 ? `${r.mi_anagnosima} δεν διαβάστηκαν.` : '',
      'Τα παλιά αρχεία παραμένουν στη συσκευή.',
    ].filter(Boolean).join(' '));
    await simeiose();
    await ananeose?.();
  });

  return (
    <Karta
      titlos="Δεδομένα παλαιότερης εγκατάστασης"
      ypokeimeno={
        plithos > 0
          ? 'Βρέθηκε και δεύτερο, παλαιότερο vault σε αυτή τη συσκευή. Μπορείς να φέρεις από εκεί ό,τι λείπει· τίποτα τρέχον δεν αντικαθίσταται.'
          : ''
      }
      stoixeia={
        <div className="odoni-lista" data-testid="syngrouseis-metaforas">
          {plithos > 0 && (
            <>
              <label htmlFor="syngrouseis-kodikos">Κύριος κωδικός ή recovery key του παλιού vault</label>
              <input
                id="syngrouseis-kodikos"
                className="proedri-travla-gramma"
                type="password"
                autoComplete="off"
                value={kodikos}
                onChange={(e) => setKodikos(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault(); // όχι υποβολή της φόρμας ρυθμίσεων
                  if (kodikos !== '' && !ergasia) void anaktisi();
                }}
              />
              <div className="odoni-xeiris">
                <button type="button" className="pilegma pilegma-entono" disabled={ergasia || kodikos === ''} onClick={() => void anaktisi()}>
                  {ergasia ? 'Ανάκτηση…' : 'Ανάκτηση όσων λείπουν'}
                </button>
                <button type="button" className="pilegma" disabled={ergasia} onClick={() => void ektelese(simeiose)}>
                  Δεν τα χρειάζομαι
                </button>
              </div>
            </>
          )}
          {apotelesma !== null && <p role="status" className="karta-ypokeimeno">{apotelesma}</p>}
          {sfalma !== null && <p role="alert" className="karta-ypokeimeno">{sfalma}</p>}
        </div>
      }
    />
  );
}
