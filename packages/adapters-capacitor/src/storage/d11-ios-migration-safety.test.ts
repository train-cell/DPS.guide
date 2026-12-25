import { describe, expect, it, vi, beforeEach } from 'vitest';
import { Directory } from '@capacitor/filesystem';

const state = {
  files: new Map<string, Map<string, string>>([
    [Directory.Data, new Map()],
    [Directory.LibraryNoCloud, new Map()],
  ]),
  dirs: new Map<string, Set<string>>([
    [Directory.Data, new Set()],
    [Directory.LibraryNoCloud, new Set()],
  ]),
};

function dirOf(p: string): string {
  const idx = p.lastIndexOf('/');
  return idx <= 0 ? '' : p.slice(0, idx);
}

vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => 'ios' },
}));

vi.mock('@capacitor/filesystem', () => ({
  Directory: { Data: 'DATA', LibraryNoCloud: 'LIBRARY_NO_CLOUD' },
  Filesystem: {
    readdir: vi.fn(async ({ path, directory }: { path: string; directory: string }) => {
      const filesMap = state.files.get(directory)!;
      const dirsSet = state.dirs.get(directory)!;
      const prefix = `${path}/`;
      const found = new Map<string, { name: string; type: 'file' | 'directory' }>();
      let hasPath = dirsSet.has(path);
      for (const k of filesMap.keys()) {
        if (k.startsWith(prefix)) {
          hasPath = true;
          const rest = k.slice(prefix.length);
          const seg = rest.split('/')[0]!;
          found.set(seg, { name: seg, type: rest.includes('/') ? 'directory' : 'file' });
        }
      }
      if (!hasPath) {
        const err = new Error('file not found') as Error & { code?: string };
        err.code = 'OS-PLUG-FILE-0008';
        throw err;
      }
      return { files: [...found.values()] };
    }),
    stat: vi.fn(async ({ path, directory }: { path: string; directory: string }) => {
      if (state.files.get(directory)!.has(path)) return { type: 'file' };
      if (state.dirs.get(directory)!.has(path)) return { type: 'directory' };
      const err = new Error('does not exist') as Error & { code?: string };
      err.code = 'OS-PLUG-FILE-0008';
      throw err;
    }),
    mkdir: vi.fn(async ({ path, directory }: { path: string; directory: string }) => {
      state.dirs.get(directory)!.add(path);
    }),
    rename: vi.fn(async () => {
      throw new Error('cross-root rename unsupported');
    }),
    readFile: vi.fn(async ({ path, directory }: { path: string; directory: string }) => {
      const data = state.files.get(directory)!.get(path);
      if (data === undefined) {
        const err = new Error('does not exist') as Error & { code?: string };
        err.code = 'OS-PLUG-FILE-0008';
        throw err;
      }
      return { data };
    }),
    copy: vi.fn(async ({ from, to, directory, toDirectory }: { from: string; to: string; directory: string; toDirectory: string }) => {
      const data = state.files.get(directory)!.get(from);
      if (data === undefined) throw new Error('missing source');
      state.files.get(toDirectory)!.set(to, data);
      state.dirs.get(toDirectory)!.add(dirOf(to));
    }),
    rmdir: vi.fn(async ({ path, directory }: { path: string; directory: string }) => {
      const filesMap = state.files.get(directory)!;
      for (const k of [...filesMap.keys()]) {
        if (k === path || k.startsWith(`${path}/`)) filesMap.delete(k);
      }
      state.dirs.get(directory)!.delete(path);
    }),
  },
}));

describe('D11 — iOS legacy migration ασφάλεια σε σύγκρουση ονόματος αρχείου', () => {
  beforeEach(() => {
    state.files.get('DATA')!.clear();
    state.files.get('LIBRARY_NO_CLOUD')!.clear();
    state.dirs.get('DATA')!.clear();
    state.dirs.get('LIBRARY_NO_CLOUD')!.clear();
    vi.resetModules();
  });

  it('όταν υπάρχει αρχείο με ίδιο όνομα αλλά ΔΙΑΦΟΡΕΤΙΚΑ bytes, διατηρεί ΚΑΙ τα δύο αντί να διαγράψει τα παλιά δεδομένα', async () => {
    state.dirs.get('DATA')!.add('dps-root');
    state.dirs.get('LIBRARY_NO_CLOUD')!.add('dps-root');
    state.files.get('DATA')!.set('dps-root/proodhos.json', 'OLD_USER_PROGRESS_BYTES');
    state.files.get('LIBRARY_NO_CLOUD')!.set('dps-root/proodhos.json', 'NEW_TARGET_BYTES');

    const { ensurePrivateDataDirectory } = await import('./private-directory.js');
    await ensurePrivateDataDirectory('dps-root');

    const targetFiles = state.files.get('LIBRARY_NO_CLOUD')!;
    // Το υπάρχον αρχείο παραμένει άθικτο
    expect(targetFiles.get('dps-root/proodhos.json')).toBe('NEW_TARGET_BYTES');
    // ΚΑΙ τα παλιά διαφορετικά bytes ΠΡΕΠΕΙ να έχουν διασωθεί σε conflict backup αντί να χαθούν!
    const allPreservedValues = [...targetFiles.values()];
    expect(allPreservedValues).toContain('OLD_USER_PROGRESS_BYTES');
  });
});
