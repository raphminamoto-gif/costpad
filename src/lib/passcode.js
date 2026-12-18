/**
 * Local device Passcode (PIN) helper for offline-first Mobile / Android APK unlock.
 * Stores a salted hash in localStorage (never plaintext) and works in both HTTPS
 * (Capacitor / GitHub Pages) and HTTP LAN dev contexts.
 */

const PASSCODE_KEY = 'costpad:v1:passcode';
const UNLOCKED_KEY = 'costpad:v1:passcodeUnlocked';
const SALT = 'costpad-minamoto-pin-v1:';

/** Deterministic pure-JS hash fallback (FNV-1a 64-bit hex) for non-HTTPS LAN testing */
function fallbackHash(input) {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `fnv:${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPasscode(pin) {
  const clean = String(pin ?? '').trim();
  const payload = SALT + clean;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
      const hex = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return `sha256:${hex}`;
    }
  } catch {
    // Fall through to pure-JS hash
  }
  return fallbackHash(payload);
}

export function hasPasscode() {
  try {
    return Boolean(localStorage.getItem(PASSCODE_KEY));
  } catch {
    return false;
  }
}

export async function savePasscode(pin) {
  const digest = await hashPasscode(pin);
  localStorage.setItem(PASSCODE_KEY, digest);
  return digest;
}

export async function verifyPasscode(pin) {
  try {
    const stored = localStorage.getItem(PASSCODE_KEY);
    if (!stored) return false;
    const digest = await hashPasscode(pin);
    return stored === digest;
  } catch {
    return false;
  }
}

export function clearPasscode() {
  try {
    localStorage.removeItem(PASSCODE_KEY);
    sessionStorage.removeItem(UNLOCKED_KEY);
  } catch {
    // ignore
  }
}

export function isSessionUnlocked() {
  try {
    return sessionStorage.getItem(UNLOCKED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSessionUnlocked(unlocked) {
  try {
    if (unlocked) sessionStorage.setItem(UNLOCKED_KEY, '1');
    else sessionStorage.removeItem(UNLOCKED_KEY);
  } catch {
    // ignore
  }
}
