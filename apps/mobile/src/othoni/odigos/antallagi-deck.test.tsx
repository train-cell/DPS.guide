// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { exagwgi_kryptografimenou_paketou, type PaketoKartonPayload } from '@dps/core';
import { AntallagiDeck } from './antallagi-deck.js';

const deigmaPaketou: PaketoKartonPayload = {
  id: 'deck-123',
  titlos: 'Αλγόριθμοι & Πολυπλοκότητα',
  dimiourgithike: '2026-10-27T10:00:00.000Z',
  kartes: [{ erwtisi: 'Τι είναι το P vs NP;', apantisi: 'Ανοικτό πρόβλημα θεωρητικής πληροφορικής.' }],
};

afterEach(() => {
  cleanup();
});

describe('AntallagiDeck — πραγματική AES-GCM κρυπτογράφηση/αποκρυπτογράφηση (0 module mocks)', () => {
  it('δεν δείχνει ενότητα εξαγωγής όταν δεν υπάρχει πακέτο', () => {
    const { container } = render(<AntallagiDeck />);
    expect(container.textContent).toContain('Έτοιμο για εξαγωγή ή εισαγωγή πακέτου');
    expect(container.querySelector('[data-testid="antallagi-exported-payload"]')).toBeNull();
  });

  it('απορρίπτει εξαγωγή χωρίς μυστικό κλειδί', async () => {
    const onSfalma = vi.fn();
    const { container } = render(<AntallagiDeck trexwnPaketo={deigmaPaketou} onSfalma={onSfalma} />);
    fireEvent.click(container.querySelector('[data-testid="antallagi-export-btn"]')!);
    await waitFor(() => expect(onSfalma).toHaveBeenCalled());
    expect(container.textContent).toContain('Παρακαλούμε εισάγετε ένα μυστικό κλειδί');
  });

  it('αναφέρει σφάλμα εξαγωγής όταν δεν υπάρχει επιλεγμένο πακέτο', async () => {
    const onSfalma = vi.fn();
    const { container } = render(<AntallagiDeck onSfalma={onSfalma} />);
    fireEvent.click(container.querySelector('[data-testid="antallagi-export-btn"]')!);
    await waitFor(() => expect(onSfalma).toHaveBeenCalled());
    expect(container.textContent).toContain('Δεν υπάρχει επιλεγμένο πακέτο καρτών');
  });

  it('εκτελεί πραγματική κρυπτογράφηση εξαγωγής και επιτυχή εισαγωγή με το ίδιο κλειδί', async () => {
    const onEisagwgiEpityxis = vi.fn();
    const onSfalma = vi.fn();
    const { container } = render(
      <AntallagiDeck trexwnPaketo={deigmaPaketou} onEisagwgiEpityxis={onEisagwgiEpityxis} onSfalma={onSfalma} />,
    );
    fireEvent.change(container.querySelector('#antallagi-export-pass')!, { target: { value: 'kleidi-p2p-123' } });
    fireEvent.click(container.querySelector('[data-testid="antallagi-export-btn"]')!);

    await waitFor(() => expect(container.querySelector('[data-testid="antallagi-exported-payload"]')).not.toBeNull());
    const exported = (container.querySelector('[data-testid="antallagi-exported-payload"]') as HTMLTextAreaElement).value;
    expect(exported.length).toBeGreaterThan(20);
    expect(exported).not.toContain('Αλγόριθμοι');
    expect(container.textContent).toContain('κρυπτογραφήθηκε επιτυχώς');

    // Πραγματική αποκρυπτογράφηση του εξαχθέντος ciphertext
    fireEvent.change(container.querySelector('#antallagi-import-payload')!, { target: { value: exported } });
    fireEvent.change(container.querySelector('#antallagi-import-pass')!, { target: { value: 'kleidi-p2p-123' } });
    fireEvent.click(container.querySelector('[data-testid="antallagi-import-btn"]')!);

    await waitFor(() => expect(container.querySelector('[data-testid="antallagi-imported-summary"]')).not.toBeNull());
    expect(container.textContent).toContain('Αλγόριθμοι & Πολυπλοκότητα');
    expect(onEisagwgiEpityxis).toHaveBeenCalledWith(deigmaPaketou);
    expect(onSfalma).not.toHaveBeenCalled();
  });

  it('απορρίπτει εισαγωγή με κενό payload και κενό κλειδί', async () => {
    const onSfalma = vi.fn();
    const { container } = render(<AntallagiDeck onSfalma={onSfalma} />);
    fireEvent.click(container.querySelector('[data-testid="antallagi-import-btn"]')!);
    await waitFor(() => expect(onSfalma).toHaveBeenCalled());
    expect(container.textContent).toContain('Παρακαλούμε επικολλήστε το κρυπτογραφημένο πακέτο');

    fireEvent.change(container.querySelector('#antallagi-import-payload')!, { target: { value: 'payload' } });
    fireEvent.click(container.querySelector('[data-testid="antallagi-import-btn"]')!);
    await waitFor(() => expect(container.textContent).toContain('Παρακαλούμε εισάγετε το μυστικό κλειδί αποκρυπτογράφησης'));
  });

  it('απορρίπτει εισαγωγή όταν δίνεται λάθος κλειδί στην πραγματική αποκρυπτογράφηση', async () => {
    const validCipher = await exagwgi_kryptografimenou_paketou(deigmaPaketou, 'sosto-kleidi-99');
    const onSfalma = vi.fn();
    const { container } = render(<AntallagiDeck onSfalma={onSfalma} />);
    fireEvent.change(container.querySelector('#antallagi-import-payload')!, { target: { value: validCipher } });
    fireEvent.change(container.querySelector('#antallagi-import-pass')!, { target: { value: 'lathos-kleidi' } });
    fireEvent.click(container.querySelector('[data-testid="antallagi-import-btn"]')!);
    await waitFor(() => expect(container.querySelector('[data-testid="antallagi-error"]')).not.toBeNull());
    expect(container.textContent).toContain('Σφάλμα εισαγωγής');
    expect(onSfalma).toHaveBeenCalled();
  });

  it('λειτουργεί χωρίς onSfalma και onEisagwgiEpityxis callbacks', async () => {
    const validCipher = await exagwgi_kryptografimenou_paketou(deigmaPaketou, 'kleidi-456');
    const { container } = render(<AntallagiDeck />);
    fireEvent.click(container.querySelector('[data-testid="antallagi-export-btn"]')!);
    await waitFor(() => expect(container.querySelector('[data-testid="antallagi-error"]')).not.toBeNull());

    fireEvent.change(container.querySelector('#antallagi-import-payload')!, { target: { value: validCipher } });
    fireEvent.change(container.querySelector('#antallagi-import-pass')!, { target: { value: 'kleidi-456' } });
    fireEvent.click(container.querySelector('[data-testid="antallagi-import-btn"]')!);
    await waitFor(() => expect(container.querySelector('[data-testid="antallagi-imported-summary"]')).not.toBeNull());
    expect(container.textContent).toContain('Αλγόριθμοι & Πολυπλοκότητα');
  });
});
