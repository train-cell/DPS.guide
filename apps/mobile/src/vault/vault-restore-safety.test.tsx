// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { NodeFsApothiki } from '../../../../packages/adapters-node/src/storage/fs-apothiki.js';
import type { ApothikiPyli } from '@dps/core';
import { apotyxia } from '@dps/core';
import {
  ApothikiMystikaPyli,
  EncryptedMystikaPyli,
  createEncryptedBackup,
  createVault,
  restoreEncryptedBackup,
  unlockVault,
  vaultExists,
} from './vault.js';
import type { DeviceStorage } from './runtime.js';
import { VaultGate, useVaultSecurity, type VaultSecurityControls } from './vault-gate.js';
import { ParoxeApothekisis } from '../apothiki/aperixirto.js';
import Rythisies from '../othoni/rythisies/rythisies.js';

const MASTER_A = 'alpha-master-password-2026!';
const MASTER_B = 'bravo-master-password-2026!';
const BACKUP_PASS = 'separate-backup-secret-2026!';

const tempDirs: string[] = [];

function createIsolatedDevice(): { readonly dir: string; readonly device: DeviceStorage } {
  const dir = mkdtempSync(join(tmpdir(), 'dps-d01-'));
  tempDirs.push(dir);
  const apothiki = new NodeFsApothiki(dir);
  const mystika = new ApothikiMystikaPyli(apothiki);
  return { dir, device: { apothiki, mystika, native: false } };
}

async function snapshotVaultBytes(apothiki: ApothikiPyli): Promise<Record<string, Uint8Array>> {
  const listed = await apothiki.lista('.dps-vault');
  if (!listed.ok) throw new Error('Could not list .dps-vault');
  const out: Record<string, Uint8Array> = {};
  for (const path of [...listed.timi].sort()) {
    const read = await apothiki.diavase_dyadiko(path);
    if (!read.ok) throw new Error(`Could not read ${path}`);
    out[path] = read.timi;
  }
  return out;
}

async function seedOccupiedVault(
  device: DeviceStorage,
  masterPassword: string,
  noteText: string,
  secretValue: string,
): Promise<void> {
  const created = await createVault(device.apothiki, masterPassword);
  await created.session.storage.grapse_keimeno('CS101/simeiosi.txt', noteText);
  await created.session.storage.grapse_keimeno(
    'CS101/proodhos.json',
    JSON.stringify({ aristeiesEnotiton: ['en-1'], checkins: [{ enotita_id: 'en-1', imerominia: '2026-12-25', pragmatika_lepta: 30, oloklirothike: true }] }),
  );
  const secrets = new EncryptedMystikaPyli(device.mystika, created.session.dataKey);
  await secrets.vale('eclass_kodikos', secretValue);
  // Synthetic biometric key marker stored alongside secrets to confirm restore never wipes it.
  await device.mystika.vale('vault_biometric_unlock', 'synthetic-biometric-key-marker');
}

afterEach(() => {
  cleanup();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('D01 — ασφάλεια επαναφοράς backup χωρίς διαγραφή ενεργού vault', () => {
  it('αρνείται επαναφορά σε γεμάτο vault από βιβλιοθήκη και callback για λάθος κωδικό, 7 bytes, κομμένο και έγκυρο backup χωρίς καμία μεταβολή', async () => {
    const { device: activeDevice } = createIsolatedDevice();
    await seedOccupiedVault(activeDevice, MASTER_A, 'ενεργή σημείωση φοιτητή', 'synth-active-pass');

    // Δημιουργία ξεχωριστού έγκυρου backup από δεύτερο απομονωμένο vault
    const { device: sourceDevice } = createIsolatedDevice();
    await seedOccupiedVault(sourceDevice, MASTER_B, 'δεύτερη σημείωση backup', 'synth-backup-pass');
    const validBackup = await createEncryptedBackup(sourceDevice.apothiki, sourceDevice.mystika, BACKUP_PASS);
    const validBytes = new Uint8Array(await validBackup.arrayBuffer());
    const truncatedBackup = new File([validBytes.subarray(0, 64)], 'truncated.enc');
    const tinyBackup = new File([new Uint8Array([1, 2, 3, 4, 5, 6, 7])], 'tiny.enc');
    const validFile = new File([validBytes], 'valid.enc', { type: 'application/vnd.dps-guide.backup' });

    const beforeBytes = await snapshotVaultBytes(activeDevice.apothiki);
    expect(Object.keys(beforeBytes).length).toBeGreaterThanOrEqual(3);

    // 1. Έλεγχος βιβλιοθήκης (restoreEncryptedBackup)
    for (const [candidate, pass] of [
      [tinyBackup, BACKUP_PASS],
      [truncatedBackup, BACKUP_PASS],
      [validFile, 'wrong-password-123456'],
      [validFile, BACKUP_PASS],
    ] as const) {
      await expect(
        restoreEncryptedBackup(activeDevice.apothiki, activeDevice.mystika, candidate, pass),
      ).rejects.toThrow();
    }

    // 2. Έλεγχος callback VaultGate (restoreBackupFromFile) σε ενεργό ξεκλείδωτο vault
    let capturedControls: VaultSecurityControls | null = null;
    function CaptureControls() {
      capturedControls = useVaultSecurity();
      return <div data-testid="unlocked-marker">unlocked</div>;
    }

    render(
      <VaultGate deviceStorage={activeDevice}>
        <CaptureControls />
      </VaultGate>,
    );
    await waitFor(() => expect(screen.getByLabelText('Κύριος κωδικός ή recovery key')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Κύριος κωδικός ή recovery key'), { target: { value: MASTER_A } });
    fireEvent.submit(screen.getByRole('button', { name: 'Ξεκλείδωμα' }));
    await waitFor(() => expect(screen.getByTestId('unlocked-marker')).toBeTruthy());
    expect(capturedControls).not.toBeNull();

    for (const [candidate, pass] of [
      [tinyBackup, BACKUP_PASS],
      [truncatedBackup, BACKUP_PASS],
      [validFile, 'wrong-password-123456'],
      [validFile, BACKUP_PASS],
    ] as const) {
      await expect(capturedControls!.restoreBackupFromFile(candidate, pass)).rejects.toThrow(/καθαρή εγκατάσταση|ενεργό vault/i);
    }

    // Επαλήθευση: ΚΑΝΕΝΑ byte δεν άλλαξε, biometric key άθικτο, επόμενο unlock διαβάζει τα πάντα
    const afterBytes = await snapshotVaultBytes(activeDevice.apothiki);
    expect(Object.keys(afterBytes)).toEqual(Object.keys(beforeBytes));
    for (const key of Object.keys(beforeBytes)) {
      expect(Array.from(afterBytes[key]!)).toEqual(Array.from(beforeBytes[key]!));
    }
    expect(await activeDevice.mystika.pare('vault_biometric_unlock')).toBe('synthetic-biometric-key-marker');
    expect(await vaultExists(activeDevice.apothiki)).toBe(true);

    const reopened = await unlockVault(activeDevice.apothiki, MASTER_A);
    const note = await reopened.storage.diavase_keimeno('CS101/simeiosi.txt');
    expect(note.ok && note.timi).toBe('ενεργή σημείωση φοιτητή');
    const reopenedSecrets = new EncryptedMystikaPyli(activeDevice.mystika, reopened.dataKey);
    expect(await reopenedSecrets.pare('eclass_kodikos')).toBe('synth-active-pass');
  }, 30_000);

  it('οι Ρυθμίσεις ενεργού vault δεν προσφέρουν καταστροφική επαναφορά και ενημερώνουν για καθαρή εγκατάσταση', async () => {
    const { device: activeDevice } = createIsolatedDevice();
    await seedOccupiedVault(activeDevice, MASTER_A, 'δεδομένα ρυθμίσεων', 'synth-secret-settings');
    const beforeBytes = await snapshotVaultBytes(activeDevice.apothiki);

    render(
      <MemoryRouter>
        <VaultGate deviceStorage={activeDevice}>
          <ParoxeApothekisis>
            <Rythisies />
          </ParoxeApothekisis>
        </VaultGate>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByLabelText('Κύριος κωδικός ή recovery key')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Κύριος κωδικός ή recovery key'), { target: { value: MASTER_A } });
    fireEvent.submit(screen.getByRole('button', { name: 'Ξεκλείδωμα' }));
    await waitFor(() => expect(screen.getByTestId('rythisies-ekran')).toBeTruthy());

    expect(screen.queryByTestId('rythisies-backup-restore')).toBeNull();
    expect(screen.queryByTestId('rythisies-backup-file')).toBeNull();
    expect(screen.getByTestId('rythisies-backup-restore-info').textContent).toContain('καθαρή εγκατάσταση');

    const afterBytes = await snapshotVaultBytes(activeDevice.apothiki);
    expect(Object.keys(afterBytes)).toEqual(Object.keys(beforeBytes));
  }, 30_000);

  it('αρνείται επαναφορά σε αβέβαιο προορισμό (αποτυχία lista) χωρίς καμία εγγραφή ή διαγραφή', async () => {
    const { device: sourceDevice } = createIsolatedDevice();
    await seedOccupiedVault(sourceDevice, MASTER_B, 'backup note', 'synth-src-secret');
    const validBackup = await createEncryptedBackup(sourceDevice.apothiki, sourceDevice.mystika, BACKUP_PASS);

    const { device: uncertainDevice } = createIsolatedDevice();
    let writeCalls = 0;
    let deleteCalls = 0;
    const flakyStorage: ApothikiPyli = {
      ...uncertainDevice.apothiki,
      diavase_keimeno: (p) => uncertainDevice.apothiki.diavase_keimeno(p),
      diavase_dyadiko: (p) => uncertainDevice.apothiki.diavase_dyadiko(p),
      yparxei: (p) => uncertainDevice.apothiki.yparxei(p),
      lista: async () => apotyxia('APOTHIKI' as never, 'Μη διαθέσιμος αποθηκευτικός χώρος'),
      grapse_keimeno: async (p, c) => { writeCalls += 1; return uncertainDevice.apothiki.grapse_keimeno(p, c); },
      grapse_dyadiko: async (p, d) => { writeCalls += 1; return uncertainDevice.apothiki.grapse_dyadiko(p, d); },
      diagrafi: async (p) => { deleteCalls += 1; return uncertainDevice.apothiki.diagrafi(p); },
    };

    await expect(
      restoreEncryptedBackup(flakyStorage, uncertainDevice.mystika, validBackup, BACKUP_PASS),
    ).rejects.toThrow();
    expect(writeCalls).toBe(0);
    expect(deleteCalls).toBe(0);
  }, 30_000);

  it('σε κενό προορισμό επιτρέπει ασφαλή επανάληψη μετά από αποτυχία και ανακτά σημείωση, πρόοδο και μυστικό (χωρίς biometric key)', async () => {
    const { device: sourceDevice } = createIsolatedDevice();
    await seedOccupiedVault(sourceDevice, MASTER_B, 'σημείωση προς ανάκτηση', 'synth-recovered-eclass-pass');
    const validBackup = await createEncryptedBackup(sourceDevice.apothiki, sourceDevice.mystika, BACKUP_PASS);
    const validBytes = new Uint8Array(await validBackup.arrayBuffer());
    const validFile = new File([validBytes], 'valid.enc', { type: 'application/vnd.dps-guide.backup' });
    const badFile = new File([new Uint8Array([9, 8, 7, 6, 5, 4, 3])], 'bad.enc');

    const { device: emptyTarget } = createIsolatedDevice();

    // 1. Αποτυχία με άκυρο αρχείο & λάθος κωδικό αφήνει τον προορισμό καθαρό
    await expect(restoreEncryptedBackup(emptyTarget.apothiki, emptyTarget.mystika, badFile, BACKUP_PASS)).rejects.toThrow();
    await expect(restoreEncryptedBackup(emptyTarget.apothiki, emptyTarget.mystika, validFile, 'wrong-backup-password-999')).rejects.toThrow();
    const afterFailedList = await emptyTarget.apothiki.lista('.dps-vault');
    expect(afterFailedList.ok && afterFailedList.timi).toEqual([]);

    // 2. Ταυτόχρονη επαναφορά: μόνο η μία επιτυγχάνει, η δεύτερη απορρίπτεται χωρίς φθορά
    const concurrent = await Promise.allSettled([
      restoreEncryptedBackup(emptyTarget.apothiki, emptyTarget.mystika, validFile, BACKUP_PASS),
      restoreEncryptedBackup(emptyTarget.apothiki, emptyTarget.mystika, validFile, BACKUP_PASS),
    ]);
    expect(concurrent.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(concurrent.filter((r) => r.status === 'rejected')).toHaveLength(1);

    // 3. Ξεκλείδωμα και έλεγχος ανάκτησης
    const restored = await unlockVault(emptyTarget.apothiki, MASTER_B);
    const note = await restored.storage.diavase_keimeno('CS101/simeiosi.txt');
    expect(note.ok && note.timi).toBe('σημείωση προς ανάκτηση');
    const proodhos = await restored.storage.diavase_keimeno('CS101/proodhos.json');
    expect(proodhos.ok && JSON.parse(proodhos.timi).aristeiesEnotiton).toEqual(['en-1']);
    const restoredSecrets = new EncryptedMystikaPyli(emptyTarget.mystika, restored.dataKey);
    expect(await restoredSecrets.pare('eclass_kodikos')).toBe('synth-recovered-eclass-pass');
    // Το βιομετρικό κλειδί ΔΕΝ μεταφέρεται στο backup
    expect(await emptyTarget.mystika.pare('vault_biometric_unlock')).toBeNull();
  }, 30_000);
});
