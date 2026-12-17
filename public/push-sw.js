// Push-Erinnerungen für ELEVENX. Die Nachricht kommt verschlüsselt über den Push-Dienst
// (Web Push), gesendet vom GitHub-Workflow "Erinnerungen".
self.addEventListener('push', (event) => {
  let data = { title: 'ELEVENX', body: '', url: './' };
  try { data = { ...data, ...event.data.json() }; } catch { if (event.data) data.body = event.data.text(); }
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: data.url }, tag: data.tag,
  }));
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
