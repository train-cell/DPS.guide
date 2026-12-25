import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

function base64(bytes: Uint8Array): string {
  let binary = '';
  for (let offset = 0; offset < bytes.byteLength; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function backupName(): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `DPS.guide-${stamp}.dpsbackup`;
}

const NATIVE_BACKUP_CHUNK_BYTES = 256 * 1024;

async function writeBlobToPrivateCache(blob: Blob, path: string): Promise<void> {
  let wroteFirstChunk = false;
  for (let offset = 0; offset < blob.size; offset += NATIVE_BACKUP_CHUNK_BYTES) {
    const end = Math.min(offset + NATIVE_BACKUP_CHUNK_BYTES, blob.size);
    const bytes = new Uint8Array(await blob.slice(offset, end).arrayBuffer());
    const data = base64(bytes);
    if (wroteFirstChunk) {
      await Filesystem.appendFile({ path, directory: Directory.Cache, data });
    } else {
      await Filesystem.writeFile({ path, directory: Directory.Cache, data });
      wroteFirstChunk = true;
    }
  }
  if (!wroteFirstChunk) {
    await Filesystem.writeFile({ path, directory: Directory.Cache, data: '' });
  }
}

/** Downloads/shares an encrypted vault backup (.dpsbackup / .enc). */
export async function deliverEncryptedBackup(blob: Blob, onomaArxeiou?: string): Promise<void> {
  return deliverFile(blob, onomaArxeiou ?? backupName(), 'Κρυπτογραφημένο backup DPS.guide', 'Αποθήκευση encrypted backup');
}

/**
 * Downloads/shares an UNENCRYPTED plaintext export (e.g. .ics calendar or diagnostic JSON logs)
 * with accurate non-encrypted labels (D14).
 */
export async function deliverPlaintextExport(
  blob: Blob,
  onomaArxeiou: string,
  titlos = 'Εξαγωγή μη κρυπτογραφημένου αρχείου DPS.guide',
): Promise<void> {
  return deliverFile(blob, onomaArxeiou, titlos, 'Εξαγωγή μη κρυπτογραφημένου αρχείου');
}

async function deliverFile(
  blob: Blob,
  filename: string,
  title: string,
  dialogTitle: string,
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    let url = '';
    try {
      url = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(blob) : '';
    } catch {
      url = '';
    }
    if (typeof document !== 'undefined') {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      if (url) {
        window.setTimeout(() => {
          try {
            URL.revokeObjectURL(url);
          } catch {
            // ignore
          }
        }, 30_000);
      }
    }
    return;
  }

  const path = filename;
  try {
    await writeBlobToPrivateCache(blob, path);
    const file = await Filesystem.getUri({ path, directory: Directory.Cache });
    await Share.share({
      title,
      dialogTitle,
      files: [file.uri],
    });
  } finally {
    await Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => undefined);
  }
}
