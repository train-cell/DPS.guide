/**
 * Storage contracts shared by the browser IndexedDB and native private filesystem.
 * Both adapters are wrapped by the encrypted vault before course data is stored.
 */

import type { Checkin, Exetasi, KatastasiMathisis, TroposExetasis } from '@dps/core';
export type { Checkin } from '@dps/core';
import type { OverrideLepton, TemplateLepton } from '../programma/programma-typoi.js';
import type { ThemaId } from '../design/themata.js';
import type { YfosExigisis } from '@dps/ai';

import { diadromi_sto_profil } from '../ypiresies/profil.js';

/** Απομονωμένο ημερολόγιο εξετάσεων και εξαιρέσεων ανά προφίλ (D03). */
export interface ProgrammaProfil {
  readonly exetaseis: readonly Exetasi[];
  readonly arxiExetastikis: string | null;
  readonly overridesLepton: readonly OverrideLepton[];
}

/** Οι ρυθμίσεις της εφαρμογής, όπως τις βλέπει η οθόνη ρυθμίσεων. */
export interface Rytheseis {
  /** Σταθερό εσωτερικό ID του ενεργού προφίλ LMS/offline. */
  readonly energoProfilId?: string;
  /** Συνδετήρας LMS του ενεργού προφίλ. */
  readonly syndedemenoConnector?: 'open-eclass' | 'moodle' | 'offline';
  /** Θέμα εμφάνισης, αποθηκευμένο μέσα στο κρυπτογραφημένο vault. */
  readonly themaId?: ThemaId;
  /** Διεύθυνση του eClass. */
  readonly baseUrl: string;
  /** Αναγνωριστικό πανεπιστημίου (π.χ. unipi, uoa). */
  readonly panepistimioId?: string;
  /** Κωδικοί μαθημάτων που συγχρονίζονται. */
  readonly mathimataSynch: readonly string[];
  /** Όνομα μοντέλου AI, από ρύθμιση — όχι hardcoded. */
  readonly onomaMontelou: string;
  /** Πάροχος AI· προαιρετικό για συμβατότητα με παλιότερα vaults. */
  readonly paroxosLlm?: 'gemini' | 'ollama';
  /** Τοπική διεύθυνση Ollama· γίνεται δεκτή μόνο στο ίδιο desktop. */
  readonly urlOllama?: string;
  /** Αν έχει οριστεί κλειδί LLM· η τιμή του δεν φτάνει ποτέ στην οθόνη. */
  readonly exeiKleidiLlm: boolean;
  /** Αν οι τοπικές ειδοποιήσεις είναι ενεργές. */
  readonly einaiEidopoieseis: boolean;
  /** Λεπτά προειδοποίησης πριν από τη μελέτη (D13). */
  readonly leptaEidopoiseon?: number;
  /** Αν true, οι ειδοποιήσεις χρησιμοποιούν γενικούς τίτλους χωρίς όνομα μαθήματος/ενότητας (D13). */
  readonly idiotikoiTitloiEidopoiseon?: boolean;
  /** Εξετάσεις που εισάγει ο χρήστης (κάρτα P1, §5.3). */
  readonly exetaseis: readonly Exetasi[];
  /** Αρχή της εξεταστικής, αν έχει δηλωθεί (κάρτα P1). */
  readonly arxiExetastikis: string | null;
  /** Εβδομαδιαίο template λεπτών μελέτης (κάρτα P1). */
  readonly templateLepton: TemplateLepton;
  /** Εξαιρέσεις λεπτών ανά ημερομηνία (κάρτα P1). */
  readonly overridesLepton: readonly OverrideLepton[];
  /** Εξετάσεις/εξαιρέσεις απομονωμένες ανά profilId (D03). */
  readonly programmaAnaProfil?: Readonly<Record<string, ProgrammaProfil>>;
  /** Τρόπος εξέτασης του μαθήματος· προαιρετικός, για συμβατότητα με παλιότερα vaults. */
  readonly tropos?: TroposExetasis;
  /** Υψος απαιτήσεων ύφους στις εξετάσεις (T4). */
  readonly yfos_exigisis: YfosExigisis;
}

/** Αποθηκευμένη εγγραφή αποτελέσματος δοκιμαστικής εξέτασης (D10). */
export interface EggrafiApotelesmatosExetasis {
  readonly imerominia: string;
  readonly enotitaId: string;
  readonly telikoSkor: number;
  readonly sostes: number;
  readonly synolo: number;
}

/** Η πρόοδος του χρήστη ανά μάθημα. */
export interface Proodhos {
  /** ids ενοτήτων που ο χρήστης έχει ολοκληρώσει. */
  readonly aristeiesEnotiton: readonly string[];
  /** Leitner 5-box learning state. */
  readonly katastasiMathisis?: readonly KatastasiMathisis[];
  /** Καταγεγραμμένα check-ins μελέτης. */
  readonly checkins?: readonly Checkin[];
  /** Ημερομηνίες στις οποίες χρησιμοποιήθηκε Streak Freeze Token (D10). */
  readonly pagomenesImerominies?: readonly string[];
  /** Ιστορικό ολοκληρωμένων προσομοιώσεων εξέτασης (D10). */
  readonly apotelesmataExetaseon?: readonly EggrafiApotelesmatosExetasis[];
}

/** Θέση του αρχείου ρυθμίσεων, σύμφωνα με το layout §5.3. */
export const DIALOMI_RYTHMISEON = 'rythmiseis.json';

/** Θέση αρχείου προόδου για ένα μάθημα, απομονωμένη ανά προφίλ. */
export function dialomos_proodhou(kodikosMathimatos: string, profilId?: string): string {
  return diadromi_sto_profil(`${kodikosMathimatos}/proodhos.json`, profilId);
}
