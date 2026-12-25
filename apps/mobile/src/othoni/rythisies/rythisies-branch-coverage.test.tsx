// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, fireEvent, waitFor, cleanup } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { VaultSecurityControls } from '../../vault/vault-gate.js';
import { ParoxeApothekisis } from '../../apothiki/aperixirto.js';
import { proedapes_rytheseis } from '../../apothiki/index.js';
import { DIALOMI_RYTHMISEON } from '../../apothiki/apothiki-typoi.js';
import { ftiaxe_periballon_test } from '../../../test-fixtures/ftiaxe-test-periballon.js';
import { me_periballon_test } from '../../../test-fixtures/periballon-test-provider.js';
import type { Periballon } from '../../periballon/periballon.js';
import Rythisies from './rythisies.js';

/** Η useVaultSecurity επιστρέφει null όταν δεν υπάρχει Gate· η δοκιμή ελέγχει και τις δύο πλευρές. */
vi.mock('../../vault/vault-gate.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../vault/vault-gate.js')>();
  return { ...actual, useVaultSecurity: vi.fn() };
});

/** Η εξαγωγή backup/plaintext κατεβάζει το αρχείο στο browser· στα tests μένει στην μνήμη. */
vi.mock('../../vault/backup-file.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../vault/backup-file.js')>();
  return { ...actual, deliverEncryptedBackup: vi.fn(), deliverPlaintextExport: vi.fn() };
});

import { useVaultSecurity } from '../../vault/vault-gate.js';
import { deliverEncryptedBackup, deliverPlaintextExport } from '../../vault/backup-file.js';

const KLEIDI_BACKUP = 'protestiko-kleidi-vault-123';

/** Εργαλειο Vault για την πλευρά όπου η υπηρεσία είναι διαθέσιμη. */
function ergaleio_vault() {
  return {
    biometricEnabled: false,
    biometricAvailable: false,
    enableBiometrics: vi.fn(),
    disableBiometrics: vi.fn(),
    createEncryptedBackup: vi.fn().mockResolvedValue(new Blob(['test'])),
    restoreBackupFromFile: vi.fn().mockResolvedValue(undefined),
    lockVault: vi.fn(),
  } satisfies VaultSecurityControls;
}

/** Αποδίδει την οθόνη μέσα σε periballon αποθήκης με ρυθμισμένη useVaultSecurity. */
function apostrophe_rythisies(): RenderResult {
  return render(
    me_periballon_test(
      <MemoryRouter>
        <ParoxeApothekisis periballon={ftiaxe_periballon_test()}>
          <Rythisies />
        </ParoxeApothekisis>
      </MemoryRouter>
    )
  );
}

/** Αποδίδει την οθόνη με ρητό periballon· για περιπτώσεις που η αποθήκη έχει προσαρμοσμένη τιμή. */
function apostrophe_rythisies_me(periballon: Periballon): RenderResult {
  return render(
    me_periballon_test(
      <MemoryRouter>
        <ParoxeApothekisis periballon={periballon}>
          <Rythisies />
        </ParoxeApothekisis>
      </MemoryRouter>
    )
  );
}

describe('Rythisies — κάλυψη κλάδων', () => {
  const vaultSecurity = vi.mocked(useVaultSecurity);
  const deliver = vi.mocked(deliverEncryptedBackup);
  const deliverPlaintext = vi.mocked(deliverPlaintextExport);

  afterEach(() => {
    cleanup();
    vaultSecurity.mockReset();
    vaultSecurity.mockReturnValue(null);
    deliver.mockClear();
    deliverPlaintext.mockClear();
  });

  it('αποδίδει την οθόνη στις προεπιλογές χωρίς vault', async () => {
    vaultSecurity.mockReturnValue(null);
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    // κανένα μάθημα προς συγχρονισμό, το Pilegma εμφανίζεται
    expect(result.getByText('Συγχρονισμός: κανένα μάθημα')).not.toBeNull();
    // κλειδί LLM: μη ρυθμισμένο
    expect(result.getByText('Κλειδί: Μη ρυθμισμένο')).not.toBeNull();
    // το θέμα ταιριάζει με το τρέχον
    expect(result.getByTestId('thema-midnight').className).toContain('pilegma-entono');
    result.unmount();
  });

  it('αποδίδει πανεπιστήμιο από το panepistimioId όταν υπάρχει', async () => {
    const apothiki = ftiaxe_periballon_test().apothiki;
    await apothiki.grapse_keimeno(
      'rythmiseis.json',
      JSON.stringify({ ...proedapes_rytheseis(), panepistimioId: 'unipi' })
    );
    const result = render(
      me_periballon_test(
        <MemoryRouter>
          <ParoxeApothekisis periballon={ftiaxe_periballon_test({ apothiki })}>
            <Rythisies />
          </ParoxeApothekisis>
        </MemoryRouter>
      )
    );
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    expect(result.getByText('Πανεπιστήμιο Πειραιώς (ΠΑΠΕΙ)')).not.toBeNull();
    result.unmount();
  });

  it('αποδίδει συγχρονισμένα μαθήματα όταν υπάρχουν', async () => {
    const apothiki = ftiaxe_periballon_test().apothiki;
    await apothiki.grapse_keimeno(
      'rythmiseis.json',
      JSON.stringify({ ...proedapes_rytheseis(), mathimataSynch: ['ΠΛΗ201', 'ΠΛΗ301'] })
    );
    const result = render(
      me_periballon_test(
        <MemoryRouter>
          <ParoxeApothekisis periballon={ftiaxe_periballon_test({ apothiki })}>
            <Rythisies />
          </ParoxeApothekisis>
        </MemoryRouter>
      )
    );
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    expect(result.getByText('ΠΛΗ201')).not.toBeNull();
    expect(result.getByText('ΠΛΗ301')).not.toBeNull();
    result.unmount();
  });

  it('ο κωδικός μεγαλύτερος των 12 χαρακτήρων δημιουργεί backup μέσω του modal', async () => {
    vaultSecurity.mockReturnValue(ergaleio_vault());
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('rythisies-backup-export'));
    await waitFor(() => expect(result.getByTestId('backup-passphrase-input')).not.toBeNull(), { timeout: 1000 });
    fireEvent.change(result.getByTestId('backup-passphrase-input'), { target: { value: KLEIDI_BACKUP } });
    fireEvent.click(result.getByTestId('backup-passphrase-submit'));
    await waitFor(
      () => expect(result.getByText('Το αντίγραφο ασφαλείας εξήχθη επιτυχώς.')).not.toBeNull(),
      { timeout: 1000 }
    );
    expect(deliver).toHaveBeenCalledWith(expect.any(Blob), expect.stringContaining('DPS.guide'));
    result.unmount();
  });

  it('ο κωδικός μικρότερος των 12 χαρακτήρων εμφανίζει σφάλμα στο modal', async () => {
    vaultSecurity.mockReturnValue(ergaleio_vault());
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('rythisies-backup-export'));
    await waitFor(() => expect(result.getByTestId('backup-passphrase-input')).not.toBeNull(), { timeout: 1000 });
    fireEvent.change(result.getByTestId('backup-passphrase-input'), { target: { value: 'σύντομο' } });
    fireEvent.click(result.getByTestId('backup-passphrase-submit'));
    await waitFor(
      () =>
        expect(result.getByText('Ο κωδικός backup πρέπει να έχει τουλάχιστον 12 χαρακτήρες.')).not.toBeNull(),
      { timeout: 1000 }
    );
    result.unmount();
  });

  it('η εξαγωγή πετάει Error και μη Error μέσω του modal', async () => {
    const fake = ergaleio_vault();
    fake.createEncryptedBackup.mockRejectedValue(new Error('Δεν γίνεται κρυπτογράφηση'));
    vaultSecurity.mockReturnValue(fake);
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('rythisies-backup-export'));
    await waitFor(() => expect(result.getByTestId('backup-passphrase-input')).not.toBeNull(), { timeout: 1000 });
    fireEvent.change(result.getByTestId('backup-passphrase-input'), { target: { value: KLEIDI_BACKUP } });
    fireEvent.click(result.getByTestId('backup-passphrase-submit'));
    await waitFor(
      () => expect(result.getByText('Δεν γίνεται κρυπτογράφηση')).not.toBeNull(),
      { timeout: 1000 }
    );

    fake.createEncryptedBackup.mockRejectedValue('Όχι Error');
    fireEvent.click(result.getByTestId('rythisies-backup-export'));
    await waitFor(() => expect(result.getByTestId('backup-passphrase-input')).not.toBeNull(), { timeout: 1000 });
    fireEvent.change(result.getByTestId('backup-passphrase-input'), { target: { value: KLEIDI_BACKUP } });
    fireEvent.click(result.getByTestId('backup-passphrase-submit'));
    await waitFor(
      () => expect(result.getByText('Αποτυχία δημιουργίας αντιγράφου ασφαλείας.')).not.toBeNull(),
      { timeout: 1000 }
    );
    result.unmount();
  });

  it('δεν εκθέτει καταστροφική επαναφορά στις Ρυθμίσεις ενεργού vault', async () => {
    vaultSecurity.mockReturnValue(ergaleio_vault());
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    expect(result.queryByTestId('rythisies-backup-restore')).toBeNull();
    expect(result.queryByTestId('rythisies-backup-file')).toBeNull();
    expect(result.getByTestId('rythisies-backup-restore-info').textContent).toContain('καθαρή εγκατάσταση');
    result.unmount();
  });

  it('κλειδώνει το vault μόνο όταν είναι διαθέσιμο', async () => {
    // Το κλικ καλεί lockVault μόνο όταν η υπηρεσία είναι διαθέσιμη.
    const vault = ergaleio_vault();
    vaultSecurity.mockReturnValue(vault);
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('rythisies-kleidoma-vault'));
    await waitFor(() => expect(vault.lockVault).toHaveBeenCalledOnce());
    result.unmount();
  });

  it('κλειδώνει χωρίς vault χωρίς κανένα αποτέλεσμα', async () => {
    vaultSecurity.mockReturnValue(null);
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('rythisies-kleidoma-vault'));
    // Χωρίς υπηρεσία το κλικ δεν κάνει τίποτα: η οθόνη και το κουμπί μένουν ως έχουν.
    expect(result.getByTestId('rythisies-ekran')).not.toBeNull();
    expect(result.getByTestId('rythisies-kleidoma-vault')).not.toBeNull();
    result.unmount();
  });

  it('εναλλάσσει την κονσόλα τηλεμετρίας', async () => {
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    expect(result.getByTestId('rythisies-toggle-telemetry-btn').textContent).toContain(
      'Προβολή Ζωντανής Κονσόλας Logs'
    );
    fireEvent.click(result.getByTestId('rythisies-toggle-telemetry-btn'));
    await waitFor(
      () =>
        expect(result.getByTestId('rythisies-toggle-telemetry-btn').textContent).toContain(
          'Απόκρυψη Κονσόλας Logs'
        ),
      { timeout: 1000 }
    );
    expect(result.queryByTestId('tilemetria-provoli')).not.toBeNull();
    fireEvent.click(result.getByTestId('rythisies-toggle-telemetry-btn'));
    expect(result.queryByTestId('tilemetria-provoli')).toBeNull();
    result.unmount();
  });

  it('επιλέγει θέμα και το γράφει στην αποθήκη', async () => {
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('thema-light'));
    await waitFor(
      () => expect(result.getByTestId('thema-light').className).toContain('pilegma-entono'),
      { timeout: 1000 }
    );
    expect(result.getByTestId('thema-midnight').className).not.toContain('pilegma-entono');
    result.unmount();
  });

  it('εναλλάσσει τις ειδοποιήσεις και τα αποθηκεύει', async () => {
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    expect(result.getByTestId('rythisies-eidopoieseis').textContent).toContain('Ενεργές');
    fireEvent.click(result.getByTestId('rythisies-eidopoieseis'));
    await waitFor(
      () => expect(result.getByTestId('rythisies-eidopoieseis').textContent).toContain('Ανενεργές'),
      { timeout: 1000 }
    );
    expect(result.getByTestId('rythisies-eidopoieseis').getAttribute('aria-checked')).toBe('false');
    result.unmount();
  });

  it('αποθηκεύει τη φόρμα', async () => {
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('rythisies-apothekeysto'));
    await waitFor(
      () => expect(result.getByText('Αποθηκεύτηκε')).not.toBeNull(),
      { timeout: 1000 }
    );
    result.unmount();
  });

  it('αλλάζει τη διεύθυνση eClass χωρίς αποθήκευση', async () => {
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    const input = result.getByTestId('rythisies-gramma-base') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'https://eclass.example.unipi.gr' } });
    await waitFor(
      () => expect(input.value).toBe('https://eclass.example.unipi.gr'),
      { timeout: 1000 }
    );
    result.unmount();
  });

  it('η εξαγωγή απαιτεί vault', async () => {
    vaultSecurity.mockReturnValue(null);
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('rythisies-backup-export'));
    await waitFor(
      () => expect(result.getByText('Το vault δεν είναι διαθέσιμο.')).not.toBeNull(),
      { timeout: 1000 }
    );
    result.unmount();
  });

  it('η εξαγωγή ανοίγει modal και ακυρώνεται χωρίς εξαγωγή', async () => {
    vaultSecurity.mockReturnValue(ergaleio_vault());
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('rythisies-backup-export'));
    await waitFor(() => expect(result.getByTestId('backup-passphrase-input')).not.toBeNull(), { timeout: 1000 });
    fireEvent.click(result.getByText('Ακύρωση'));
    await waitFor(() => expect(result.queryByTestId('backup-passphrase-input')).toBeNull(), { timeout: 1000 });
    expect(deliver).not.toHaveBeenCalled();
    result.unmount();
  });

  it('εξαγώνει τα logs τηλεμετρίας', async () => {
    vaultSecurity.mockReturnValue(ergaleio_vault());
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('rythisies-export-logs'));
    await waitFor(() => expect(deliverPlaintext).toHaveBeenCalledTimes(1), { timeout: 1000 });
    expect(deliverPlaintext.mock.calls[0]?.[1]).toBe('dps-telemetry-logs.json');
    expect(deliver).not.toHaveBeenCalled();
    result.unmount();
  });

  it('αλλάζει τη διεύθυνση eClass χωρίς αποθήκευση', async () => {
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    const input = result.getByTestId('rythisies-gramma-base') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'https://eclass.example.unipi.gr' } });
    await waitFor(
      () => expect(input.value).toBe('https://eclass.example.unipi.gr'),
      { timeout: 1000 }
    );
    result.unmount();
  });

  it('καλύπτει τον κλάδο fallback πανεπιστημίου με μη έγκυρο id', async () => {
    const periballon = ftiaxe_periballon_test();
    await periballon.apothiki.grapse_keimeno(
      DIALOMI_RYTHMISEON,
      JSON.stringify({ ...proedapes_rytheseis(), panepistimioId: 'mega-invalid' })
    );
    const result = apostrophe_rythisies_me(periballon);
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    expect(result.getByText(/ΠΑΠΕΙ/)).not.toBeNull();
    result.unmount();
  });

  it('καλύπτει το κλειδί μοντέλου όταν έχει οριστεί', async () => {
    const periballon = ftiaxe_periballon_test();
    await periballon.apothiki.grapse_keimeno(
      DIALOMI_RYTHMISEON,
      JSON.stringify({ ...proedapes_rytheseis(), exeiKleidiLlm: true })
    );
    const result = apostrophe_rythisies_me(periballon);
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    expect(result.getByText('Κλειδί: Ρυθμισμένο')).not.toBeNull();
    result.unmount();
  });

  it('εξαγώνει τα logs από την κονσόλα τηλεμετρίας', async () => {
    vaultSecurity.mockReturnValue(ergaleio_vault());
    const result = apostrophe_rythisies();
    await waitFor(
      () => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('rythisies-toggle-telemetry-btn'));
    await waitFor(
      () =>
        expect(result.getByTestId('rythisies-toggle-telemetry-btn').textContent).toContain(
          'Απόκρυψη Κονσόλας Logs'
        ),
      { timeout: 1000 }
    );
    fireEvent.click(result.getByTestId('tilemetria-export-btn'));
    await waitFor(() => expect(deliverPlaintext).toHaveBeenCalledTimes(1), { timeout: 1000 });
    expect(deliverPlaintext.mock.calls[0]?.[1]).toBe('dps-telemetry-logs.json');
    expect(deliver).not.toHaveBeenCalled();
    result.unmount();
  });

  describe('Passphrase Modal (χωρίς window.prompt)', () => {
    it('εμφανίζει masked modal, toggles visibility, ελέγχει >= 12 χαρακτήρες και εξάγει backup', async () => {
      vaultSecurity.mockReturnValue(ergaleio_vault());

      const result = apostrophe_rythisies();
      await waitFor(() => expect(result.getByTestId('rythisies-ekran')).not.toBeNull(), { timeout: 1000 });

      // Κλικ εξαγωγής
      fireEvent.click(result.getByTestId('rythisies-backup-export'));
      await waitFor(() => expect(result.getByTestId('backup-passphrase-input')).not.toBeNull(), { timeout: 1000 });

      const input = result.getByTestId('backup-passphrase-input') as HTMLInputElement;
      expect(input.type).toBe('password');

      // Toggle εμφάνισης/απόκρυψης
      const toggleBtn = result.getByLabelText('Εμφάνιση κωδικού');
      fireEvent.click(toggleBtn);
      expect(input.type).toBe('text');

      const hideBtn = result.getByLabelText('Απόκρυψη κωδικού');
      fireEvent.click(hideBtn);
      expect(input.type).toBe('password');

      // Εισαγωγή κωδικού < 12 χαρακτήρων
      fireEvent.change(input, { target: { value: 'short-pass' } });
      fireEvent.click(result.getByTestId('backup-passphrase-submit'));
      await waitFor(
        () => expect(result.getByText('Ο κωδικός backup πρέπει να έχει τουλάχιστον 12 χαρακτήρες.')).not.toBeNull(),
        { timeout: 1000 }
      );

      // Εισαγωγή έγκυρου κωδικού >= 12 χαρακτήρων
      fireEvent.change(input, { target: { value: KLEIDI_BACKUP } });
      fireEvent.click(result.getByTestId('backup-passphrase-submit'));

      await waitFor(() => expect(result.queryByTestId('backup-passphrase-input')).toBeNull(), { timeout: 1000 });
      await waitFor(() => expect(result.getByText('Το αντίγραφο ασφαλείας εξήχθη επιτυχώς.')).not.toBeNull(), {
        timeout: 1000,
      });
      expect(deliver).toHaveBeenCalledWith(expect.any(Blob), expect.stringContaining('DPS.guide'));

      result.unmount();
    });
  });
});
