import { db } from '../db/db';

/**
 * Web Push ohne eigenen Server: Das Gerät erzeugt ein eigenes VAPID-Schlüsselpaar und ein Abo.
 * Beides zusammen kopierst du einmal als GitHub-Secret PUSH_CONFIG; der Workflow "Erinnerungen" sendet damit.
 * Auf dem iPhone geht das ab iOS 16.4 nur in der App auf dem Home-Bildschirm (WebKit).
 */
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

export interface PushKeys { publicKey: string; privateKey: string }

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

async function keys(): Promise<PushKeys> {
  const saved = (await db.settings.get('pushKeys'))?.value as PushKeys | undefined;
  if (saved) return saved;
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = await crypto.subtle.exportKey('raw', kp.publicKey);
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const k = { publicKey: b64url(pub), privateKey: jwk.d! };
  await db.settings.put({ key: 'pushKeys', value: k });
  return k;
}

/** Muss direkt nach einem Tippen aufgerufen werden (iOS verlangt eine Nutzeraktion). */
export async function enablePush(): Promise<string> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Mitteilungen wurden nicht erlaubt. Du kannst das in den iPhone-Einstellungen unter Mitteilungen → ELEVENX ändern.');
  const k = await keys();
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64url(k.publicKey) });
  const config = JSON.stringify({ subscription: sub.toJSON(), vapidPublicKey: k.publicKey, vapidPrivateKey: k.privateKey });
  await db.settings.put({ key: 'pushEnabledAt', value: new Date().toISOString() });
  return config;
}

export async function testNotification() {
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification('ELEVENX', { body: 'So sehen deine Erinnerungen aus.', icon: 'icon-192.png' });
}

/** Aktueller Stand auf diesem Gerät: Erlaubnis, Abo und wann aktiviert. */
export async function pushStatus(): Promise<{ permission: NotificationPermission; subscribed: boolean; enabledAt?: string }> {
  if (!pushSupported()) return { permission: 'denied', subscribed: false };
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  const enabledAt = (await db.settings.get('pushEnabledAt'))?.value as string | undefined;
  return { permission: Notification.permission, subscribed: !!sub, enabledAt };
}
