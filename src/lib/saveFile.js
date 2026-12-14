import { Capacitor } from '@capacitor/core';

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Cross-platform file saver:
 * - On Android / iOS Capacitor APK: writes to Cache via Filesystem and opens the
 *   native Share / Save sheet (so the user can Save to Files, open in PDF/Excel,
 *   Print via Android Print Service, or send via Messenger/Email).
 * - On Web browser: triggers a standard browser file download.
 */
export async function saveOrShareFile(data, filename, mimeType) {
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ]);

    let bytes;
    if (data instanceof Uint8Array) {
      bytes = data;
    } else if (data instanceof ArrayBuffer) {
      bytes = new Uint8Array(data);
    } else if (data instanceof Blob) {
      bytes = new Uint8Array(await data.arrayBuffer());
    } else {
      bytes = new TextEncoder().encode(String(data ?? ''));
    }

    const base64 = bytesToBase64(bytes);
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
    });

    await Share.share({
      title: filename,
      url: saved.uri,
      dialogTitle: `Save or share ${filename}`,
    });
    return;
  }

  const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const isNativeApp = () => Capacitor.isNativePlatform();
