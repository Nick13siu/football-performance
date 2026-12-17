// Verschlüsselung für den Kalender-Umweg über GitHub Actions.
// Gleicher Code läuft in Node (Workflow) und im Browser (App): Web Crypto API.
export interface EncryptedCalendar {
  v: 1;
  createdAt: string;
  iterations: number;
  salt: string; // base64
  iv: string;   // base64
  data: string; // base64, AES-GCM
}

const ITERATIONS = 310000;
const enc = new TextEncoder();
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

export async function encryptCalendar(text: string, passphrase: string, now = new Date()): Promise<EncryptedCalendar> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, ITERATIONS);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
  let bin = '';
  for (let i = 0; i < data.length; i += 0x8000) bin += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return { v: 1, createdAt: now.toISOString(), iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), data: btoa(bin) };
}

export async function decryptCalendar(payload: EncryptedCalendar, passphrase: string): Promise<string> {
  const key = await deriveKey(passphrase, unb64(payload.salt), payload.iterations);
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(payload.iv) as BufferSource }, key, unb64(payload.data) as BufferSource);
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error('Entschlüsselung fehlgeschlagen: Passwort falsch?');
  }
}
