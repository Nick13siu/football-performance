/** Lokal gespeicherte Push-Mitteilungen (vom Service Worker in "elevenx-inbox" abgelegt). */
export interface InboxMessage { id: number; title: string; body: string; url?: string; tag?: string; at: string; read: boolean }

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    const req = indexedDB.open('elevenx-inbox', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('messages', { keyPath: 'id', autoIncrement: true });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}
export async function loadInbox(): Promise<InboxMessage[]> {
  const db = await open();
  if (!db) return [];
  return new Promise((resolve) => {
    const r = db.transaction('messages').objectStore('messages').getAll();
    r.onsuccess = () => { db.close(); resolve((r.result as InboxMessage[]).sort((a, b) => b.at.localeCompare(a.at))); };
    r.onerror = () => { db.close(); resolve([]); };
  });
}
export async function markInboxRead() {
  const db = await open();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction('messages', 'readwrite');
    const st = tx.objectStore('messages');
    const r = st.getAll();
    r.onsuccess = () => { for (const m of r.result as InboxMessage[]) if (!m.read) st.put({ ...m, read: true }); };
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); resolve(); };
  });
}
/** Push-URL ("./#/health") → App-Pfad ("/health"). */
export const routeOf = (url?: string) => (url ? url.replace(/^\.?\/?#/, '') || '/' : '/');
