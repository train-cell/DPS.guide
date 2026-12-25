// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { DokimastikiExetasi } from './dokimastiki-exetasi.js';
import type { ApotelesmaExetasis, AutoelegchosErwtisi } from '../../ypiresies/exetasi-simulator.js';

const erwtiseis: AutoelegchosErwtisi[] = [
  { ennoia: 'Αλγόριθμοι', erwtisi: 'Τι είναι το P vs NP;', apantisi: 'Ανοικτό πρόβλημα', epiloges: ['Ανοικτό πρόβλημα', 'Λυμένο', 'Κανένα'] },
  { ennoia: 'Δομές Δεδομένων', erwtisi: 'Πότε είναι σταθερό το height;', apantisi: 'Ισορροπημένο δέντρο', epiloges: ['Λίστα', 'Στοίβα', 'Ισορροπημένο δέντρο'] },
];

afterEach(() => {
  cleanup();
});

describe('DokimastikiExetasi — πραγματική μηχανή εξέτασης και βαθμολόγησης (0 module mocks)', () => {
  it('δείχνει την κατάσταση αναμονής με κουμπί έναρξης και πραγματικό πλήθος ερωτήσεων', () => {
    const { container } = render(<DokimastikiExetasi kodikosMathimatos="CS101" erwtiseis={erwtiseis} />);
    expect(container.textContent).toContain('Προσομοίωση Διαγωνίσματος');
    expect(container.textContent).toContain('Ερωτήσεις: 2');
    expect(container.querySelector('[data-testid="odigos-start-mock-exam"]')).not.toBeNull();
  });

  it('ξεκινάει, επιλέγει πραγματικές απαντήσεις, βαθμολογεί με vathmologise_exetasi και αποδίδει 100%', async () => {
    const received: ApotelesmaExetasis[] = [];
    const { container } = render(
      <DokimastikiExetasi
        kodikosMathimatos="CS101"
        erwtiseis={erwtiseis}
        deuteroleptaDiarkeias={60}
        onOloklirosi={(res) => { received.push(res); }}
      />,
    );
    fireEvent.click(container.querySelector('[data-testid="odigos-start-mock-exam"]')!);
    await waitFor(() => expect(container.querySelector('[data-testid="exetasi-countdown"]')).not.toBeNull());
    expect(container.textContent).toContain('01:00');
    expect(container.textContent).toContain('Ερώτηση 1 από 2');

    // Επιλέγουμε τις σωστές απαντήσεις από τα πραγματικά rendered radio inputs
    const radioCorrect1 = Array.from(container.querySelectorAll('input[type="radio"]')).find(
      (el) => (el as HTMLInputElement).value === 'Ανοικτό πρόβλημα',
    );
    const radioCorrect2 = Array.from(container.querySelectorAll('input[type="radio"]')).find(
      (el) => (el as HTMLInputElement).value === 'Ισορροπημένο δέντρο',
    );
    expect(radioCorrect1).toBeTruthy();
    expect(radioCorrect2).toBeTruthy();
    fireEvent.click(radioCorrect1!);
    fireEvent.click(radioCorrect2!);
    expect(container.querySelector('.exetasi-epilogi-label.epilegmeno')).not.toBeNull();

    fireEvent.click(container.querySelector('[data-testid="exetasi-ypovoli"]')!);
    await waitFor(() => expect(container.querySelector('[data-testid="exetasi-apotelesmata"]')).not.toBeNull());
    expect(container.textContent).toContain('100%');
    expect(container.textContent).toContain('Επιτυχής Επίδοση');
    expect(received).toHaveLength(1);
    expect(received[0]?.teliko_skor).toBe(100);
    expect(received[0]?.sostes_apantiseis).toBe(2);
  });

  it('βαθμολογεί 50% όταν 1 απάντηση είναι σωστή και 1 κενή/λανθασμένη', async () => {
    const { container } = render(
      <DokimastikiExetasi
        kodikosMathimatos="CS101"
        erwtiseis={erwtiseis}
        arxikoStadio="olokliromeno"
        arxikesApantiseis={{ 1: 'Ανοικτό πρόβλημα' }}
      />,
    );
    expect(container.querySelector('[data-testid="exetasi-apotelesmata"]')).not.toBeNull();
    expect(container.textContent).toContain('50%');
    expect(container.querySelector('.exetasi-apantisi-kouti.sosto')).not.toBeNull();
    expect(container.querySelector('.exetasi-apantisi-kouti.lathos')).not.toBeNull();
    expect(container.textContent).toContain('(Καμία επιλογή)');
  });

  it('υποβάλλει αυτόματα όταν ο χρόνος είναι 0 από την αρχή ή λήγει', async () => {
    const onOloklirosi = vi.fn();
    const { container } = render(
      <DokimastikiExetasi
        kodikosMathimatos="CS101"
        erwtiseis={erwtiseis}
        deuteroleptaDiarkeias={0}
        onOloklirosi={onOloklirosi}
      />,
    );
    fireEvent.click(container.querySelector('[data-testid="odigos-start-mock-exam"]')!);
    await waitFor(() => expect(container.querySelector('[data-testid="exetasi-apotelesmata"]')).not.toBeNull());
    expect(onOloklirosi).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('0%');
    expect(container.textContent).toContain('Χρειάζεται Επανάληψη');
  });

  it('ξαναεκκινεί την εξέταση από το κουμπί νέας προσομοίωσης', async () => {
    const { container } = render(
      <DokimastikiExetasi kodikosMathimatos="CS101" erwtiseis={erwtiseis} arxikoStadio="olokliromeno" />,
    );
    await waitFor(() => expect(container.querySelector('[data-testid="exetasi-apotelesmata"]')).not.toBeNull());
    expect(container.textContent).toContain('Νέα Προσομοίωση');
    fireEvent.click(container.querySelector('[data-testid="odigos-start-mock-exam"]')!);
    await waitFor(() => expect(container.textContent).toContain('Έναρξη Προσομοίωσης Διαγωνίσματος'));
    expect(container.querySelector('[data-testid="exetasi-apotelesmata"]')).toBeNull();
  });
});
