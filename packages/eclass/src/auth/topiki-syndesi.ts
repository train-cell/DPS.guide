import type { Apotelesma } from '@dps/core';
import { apotyxia, ok } from '@dps/core';
import {
  PATH_LOGIN,
  PROEPILEGMENOS_USER_AGENT,
  PROEPILEGMENO_TIMEOUT_MS,
  VASIKO_URL_ECLASS,
} from '../statheres.js';
import {
  periexei_forma_sindesis,
  periexei_sfalma_syndesis,
  einai_anakateuthinsi_login,
} from './anixneusi-session.js';
import type { AuthPerivallon, StoixeiaTopikisSyndesis, SyndesiStratigiki } from './typoi.js';

interface FormasPedia {
  action: string;
  pedio_xristi: string;
  pedio_kodikou: string;
  pedia_formas: Record<string, string>;
}

export class TopikiSyndesi implements SyndesiStratigiki {
  private readonly onoma_xristi: string;
  private readonly kodikos: string;
  private readonly oristheis_base_url: string | undefined;

  constructor(stoixeia: StoixeiaTopikisSyndesis) {
    this.onoma_xristi = stoixeia.onoma_xristi;
    this.kodikos = stoixeia.kodikos;
    this.oristheis_base_url = stoixeia.base_url;
  }

  async syndesi(perivallon: AuthPerivallon): Promise<Apotelesma<void>> {
    if (!this.onoma_xristi || !this.kodikos) {
      return apotyxia('AUTH_APOTYXIA', 'Κενό όνομα χρήστη ή κωδικός πρόσβασης');
    }

    const base = (this.oristheis_base_url ?? perivallon.base_url ?? VASIKO_URL_ECLASS).replace(
      /\/+$/,
      ''
    );
    let expected_base: URL;
    try {
      expected_base = new URL(base);
    } catch {
      return apotyxia('MI_EGKYRO_SXIMA', 'Η διεύθυνση Open eClass δεν είναι έγκυρη.');
    }
    const base_path = expected_base.pathname.replace(/\/+$/, '');
    const login_url = `${base}${PATH_LOGIN}`;

    // Βήμα 1: GET login_form.php για ανάκτηση τυχόν κρυφών πεδίων και cookies
    const kefalides_get: Record<string, string> = {
      'user-agent': PROEPILEGMENOS_USER_AGENT,
    };
    const yparxon_cookie = perivallon.cookie_diaxeiristis.pare_kefalida();
    if (yparxon_cookie) {
      kefalides_get.cookie = yparxon_cookie;
    }

    const apantisi_forma = await perivallon.http.aitima({
      methodos: 'GET',
      url: login_url,
      kefalides: kefalides_get,
      akolouthise_anakateuthinseis: true,
      xronos_orio_ms: PROEPILEGMENO_TIMEOUT_MS,
      typos_apantisis: 'keimeno',
    });

    if (!apantisi_forma.ok) {
      return apantisi_forma;
    }

    // Έλεγχος ότι η σελίδα σύνδεσης δεν ανακατευθύνθηκε σε εξωτερικό SSO / άλλο origin
    const teliko_forma_url_raw = apantisi_forma.timi.teliko_url || login_url;
    let teliko_forma_url: URL;
    try {
      teliko_forma_url = new URL(teliko_forma_url_raw, login_url);
    } catch {
      return apotyxia('MI_EGKYRO_SXIMA', 'Μη έγκυρη τελική διεύθυνση σελίδας σύνδεσης.');
    }
    if (
      teliko_forma_url.origin !== expected_base.origin ||
      (expected_base.protocol === 'https:' && teliko_forma_url.protocol !== 'https:')
    ) {
      return apotyxia(
        'MI_YPOSTIRIZOMENO',
        'Το portal ανακατεύθυνε σε εξωτερική υπηρεσία σύνδεσης (SSO), η οποία δεν υποστηρίζεται.'
      );
    }

    perivallon.cookie_diaxeiristis.apothikefse_apo_kefalides(apantisi_forma.timi.kefalides);

    const html_formas = apantisi_forma.timi.keimeno ?? '';
    const stoixeia_formas = this.analysi_formas(html_formas, login_url);
    if (stoixeia_formas === null) {
      return apotyxia(
        'MI_YPOSTIRIZOMENO',
        'Η σελίδα σύνδεσης δεν περιέχει τυπική φόρμα κωδικού πρόσβασης (πιθανή σελίδα SSO ή μη υποστηριζόμενο portal). Η αποστολή διαπιστευτηρίων ακυρώθηκε.'
      );
    }

    // Έλεγχος ότι το action της φόρμας παραμένει στο ίδιο HTTPS origin & base path
    let action_url: URL;
    try {
      action_url = new URL(stoixeia_formas.action, teliko_forma_url.href);
    } catch {
      return apotyxia('MI_EGKYRO_SXIMA', 'Η φόρμα σύνδεσης έχει μη έγκυρη διεύθυνση προορισμού.');
    }
    const entos_base_path =
      base_path === '' ||
      action_url.pathname === base_path ||
      action_url.pathname.startsWith(`${base_path}/`);
    if (
      action_url.origin !== expected_base.origin ||
      (expected_base.protocol === 'https:' && action_url.protocol !== 'https:') ||
      !entos_base_path
    ) {
      return apotyxia(
        'MI_YPOSTIRIZOMENO',
        'Η φόρμα σύνδεσης οδηγεί σε διαφορετικό προορισμό ή εξωτερικό SSO. Η αποστολή διαπιστευτηρίων ακυρώθηκε.'
      );
    }

    // Βήμα 2: POST διαπιστευτηρίων (ΜΙΑ ΜΟΝΟ ΠΡΟΣΠΑΘΕΙΑ - ΠΟΤΕ RETRY ΣΕ ΛΑΘΟΣ ΚΩΔΙΚΟ)
    const soma_forma: Record<string, string> = {
      ...stoixeia_formas.pedia_formas,
      [stoixeia_formas.pedio_xristi]: this.onoma_xristi,
      [stoixeia_formas.pedio_kodikou]: this.kodikos,
    };

    const kefalides_post: Record<string, string> = {
      'user-agent': PROEPILEGMENOS_USER_AGENT,
    };
    const neo_cookie = perivallon.cookie_diaxeiristis.pare_kefalida();
    if (neo_cookie) {
      kefalides_post.cookie = neo_cookie;
    }

    const apantisi_login = await perivallon.http.aitima({
      methodos: 'POST',
      url: action_url.href,
      soma_forma,
      kefalides: kefalides_post,
      akolouthise_anakateuthinseis: true,
      xronos_orio_ms: PROEPILEGMENO_TIMEOUT_MS,
      typos_apantisis: 'keimeno',
    });

    if (!apantisi_login.ok) {
      return apantisi_login;
    }

    perivallon.cookie_diaxeiristis.apothikefse_apo_kefalides(apantisi_login.timi.kefalides);

    const katastasi = apantisi_login.timi.katastasi;
    const teliko_url = apantisi_login.timi.teliko_url;
    const soma_apantisis = apantisi_login.timi.keimeno ?? '';

    try {
      const parsedFinal = new URL(teliko_url, base);
      if (parsedFinal.origin !== expected_base.origin) {
        return apotyxia(
          'MI_YPOSTIRIZOMENO',
          'Η σύνδεση ανακατευθύνθηκε σε εξωτερική υπηρεσία (SSO), η οποία δεν υποστηρίζεται.'
        );
      }
    } catch {
      // Αγνοείται αν το teliko_url είναι σχετικό· θα ελεγχθεί παρακάτω.
    }

    // Έλεγχος αποτυχίας πιστοποίησης
    if (katastasi === 401 || katastasi === 403) {
      return apotyxia(
        'AUTH_APOTYXIA',
        `Αποτυχία πιστοποίησης: HTTP κωδικός κατάστασης ${katastasi}`
      );
    }

    if (einai_anakateuthinsi_login(teliko_url)) {
      const asfales_url = katharise_url_gia_minima(teliko_url);
      return apotyxia(
        'AUTH_APOTYXIA',
        `Αποτυχία πιστοποίησης: ανακατεύθυνση στη σελίδα σύνδεσης (${asfales_url})`
      );
    }

    if (periexei_sfalma_syndesis(soma_apantisis) || periexei_forma_sindesis(soma_apantisis)) {
      return apotyxia(
        'AUTH_APOTYXIA',
        'Αποτυχία πιστοποίησης: εσφαλμένο όνομα χρήστη ή κωδικός πρόσβασης'
      );
    }

    return ok(undefined);
  }

  private analysi_formas(html: string, fallback_action: string): FormasPedia | null {
    const formBlocks: Array<{ readonly attrs: string; readonly body: string }> = [];
    const formRegex = /<form\b([^>]*)>([\s\S]*?)<\/form>/gi;
    let formMatch: RegExpExecArray | null;
    while ((formMatch = formRegex.exec(html)) !== null) {
      formBlocks.push({ attrs: formMatch[1] ?? '', body: formMatch[2] ?? '' });
    }
    if (formBlocks.length === 0) {
      const openFormMatch = /<form\b([^>]*)>([\s\S]*)$/i.exec(html);
      if (openFormMatch) {
        formBlocks.push({ attrs: openFormMatch[1] ?? '', body: openFormMatch[2] ?? '' });
      }
    }

    const passwordInputRegex = /<input\b[^>]*\btype\s*=\s*(?:["']password["']|password(?:\s|\/|>))/i;
    const loginForm = formBlocks.find((block) => passwordInputRegex.test(block.body));
    if (!loginForm) {
      return null;
    }

    let action = fallback_action;
    const act = this.pare_idiotita(loginForm.attrs, 'action');
    if (act && act.trim().length > 0) {
      const trimmedAct = act.trim();
      if (trimmedAct.startsWith('http://') || trimmedAct.startsWith('https://')) {
        action = trimmedAct;
      } else if (trimmedAct.startsWith('/')) {
        const u = new URL(fallback_action);
        action = `${u.origin}${trimmedAct}`;
      } else {
        const u = new URL(fallback_action);
        action = new URL(trimmedAct, u).toString();
      }
    }

    let pedio_kodikou = '';
    let pedio_xristi = 'uname';
    const pedia_formas: Record<string, string> = {};

    const protypos_input = /<input\b([^>]*)>/gi;
    let match: RegExpExecArray | null;

    while ((match = protypos_input.exec(loginForm.body)) !== null) {
      const tag = match[1];
      if (!tag) continue;
      const typos = (this.pare_idiotita(tag, 'type') ?? 'text').toLowerCase();
      const onoma = this.pare_idiotita(tag, 'name');
      const timi = this.pare_idiotita(tag, 'value') ?? '';

      if (typos === 'password') {
        pedio_kodikou = onoma || 'pass';
        continue;
      }
      if (!onoma) continue;

      if (typos === 'hidden') {
        pedia_formas[onoma] = timi;
      } else if (typos === 'submit') {
        pedia_formas[onoma] = timi;
      } else if ((typos === 'text' || typos === 'email') && pedio_xristi === 'uname') {
        pedio_xristi = onoma;
      }
    }

    if (!pedio_kodikou) {
      return null;
    }

    const protypos_button = /<button\b([^>]*)>[\s\S]*?<\/button>/gi;
    for (let button = protypos_button.exec(loginForm.body); button !== null; button = protypos_button.exec(loginForm.body)) {
      const tag = button[1];
      if (!tag) continue;
      const typos = (this.pare_idiotita(tag, 'type') ?? 'submit').toLowerCase();
      const onoma = this.pare_idiotita(tag, 'name');
      if (typos === 'submit' && onoma) {
        pedia_formas[onoma] = this.pare_idiotita(tag, 'value') ?? '';
      }
    }

    return { action, pedio_xristi, pedio_kodikou, pedia_formas };
  }

  private pare_idiotita(tag: string, onoma: string): string | null {
    const protypos = new RegExp(`\\b${onoma}\\s*=\\s*["']([^"']*)["']`, 'i');
    const vrethi = protypos.exec(tag);
    if (vrethi && vrethi[1] !== undefined) {
      return vrethi[1];
    }
    const xoris = new RegExp(`\\b${onoma}\\s*=\\s*([^\\s"'>]+)`, 'i').exec(tag);
    return xoris && xoris[1] !== undefined ? xoris[1] : null;
  }
}

/** Αφαιρεί query strings και fragments από URL πριν μπει σε μήνυμα σφάλματος. */
function katharise_url_gia_minima(raw: string): string {
  try {
    const parsed = new URL(raw);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return raw.split('?')[0]?.split('#')[0] ?? raw;
  }
}
