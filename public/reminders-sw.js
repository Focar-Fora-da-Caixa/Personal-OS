/* Push only: no request interception, offline cache, or private data storage. */
self.addEventListener("push", event => {
  let message;
  try { message = event.data?.json(); } catch { return; }
  if (!message || typeof message.title !== "string" || typeof message.body !== "string" || typeof message.href !== "string") return;
  const url = new URL(message.href, self.location.origin);
  if (url.origin !== self.location.origin || !["/guide", "/daily"].includes(url.pathname)) return;
  event.waitUntil(self.registration.showNotification(message.title.slice(0, 100), {
    body: message.body.slice(0, 200), icon: "/icons/icon-192.png", badge: "/icons/icon-192.png",
    tag: typeof message.tag === "string" ? message.tag.slice(0, 64) : "pepu-reminder", data: { href: url.pathname + url.search },
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = new URL(event.notification.data?.href || "/guide", self.location.origin);
  if (url.origin !== self.location.origin || !["/guide", "/daily"].includes(url.pathname)) return;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const alreadyOpen = windows.find(client => client.url === url.href);
    if (alreadyOpen) await alreadyOpen.focus();
    else await self.clients.openWindow(url.href);
  })());
});
