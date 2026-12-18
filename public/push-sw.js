// Push-Erinnerungen für ELEVENX. Die Nachricht kommt verschlüsselt über den Push-Dienst
// (Web Push), gesendet vom GitHub-Workflow "Erinnerungen". Jede Nachricht wird zusätzlich
// lokal gespeichert (IndexedDB "elevenx-inbox"), damit sie in der Glocke der App erscheint.
function saveToInbox(msg) {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open('elevenx-inbox', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('messages', { keyPath: 'id', autoIncrement: true });
      req.onerror = () => resolve();
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('messages', 'readwrite');
        const store = tx.objectStore('messages');
        store.add({ title: msg.title, body: msg.body, url: msg.url, tag: msg.tag, at: new Date().toISOString(), read: false });
        // Nur die letzten 60 behalten.
        const keys = store.getAllKeys();
        keys.onsuccess = () => { const k = keys.result; for (let i = 0; i < k.length - 60; i++) store.delete(k[i]); };
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => resolve();
      };
    } catch (e) { resolve(); }
  });
}
self.addEventListener('push', (event) => {
  let data = { title: 'ELEVENX', body: '', url: './' };
  try { data = { ...data, ...event.data.json() }; } catch { if (event.data) data.body = event.data.text(); }
  event.waitUntil(Promise.all([
    saveToInbox(data),
    self.registration.showNotification(data.title, { body: data.body, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: data.url }, tag: data.tag }),
  ]));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || './', self.registration.scope).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) { await c.focus(); if ('navigate' in c) await c.navigate(url); return; } }
    await self.clients.openWindow(url);
  })());
});
