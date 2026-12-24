// A service worker whose only job is to remove itself.
//
// Deployed to the SITE ROOT as /sw.js. It is not part of any app.
//
// Why it has to exist: the Records capture PWA used to live at the
// root and registered a worker at "/" scope. That worker is still
// installed in every browser that ever opened the page, it controls
// "/" and it is network-first-with-cache-fallback - so once the root
// became the VoidStash landing page, those visitors would keep being
// served the OLD cached capture shell instead, with no way to tell
// why. Deleting the file is not enough either: a browser that cannot
// fetch the worker during an update check does not reliably treat that
// as "unregister me".
//
// So the path keeps answering, with this. On activation it drops every
// cache it can see, unregisters itself, and reloads the pages it
// controls, which then load the real root page from the network with
// nothing in front of them. After that this worker is gone and the
// root is plain static files again.
//
// The capture PWA's own worker is unaffected: it now registers from
// /capture/sw.js and is scoped to /capture/, which this never touches.
//
// Safe to delete once nobody is running a browser profile that saw the
// old site - but it costs a few hundred bytes, so there is no hurry.

self.addEventListener("install", () => {
  // No waiting. The point is to replace the old worker immediately.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      } catch {
        // A failed cache clear must not stop the unregister below -
        // that is the part that actually frees the page.
      }
      await self.registration.unregister();
      // Reload whatever this worker was controlling, so the visitor
      // sees the real page now rather than on some later visit.
      const clients = await self.clients.matchAll({ type: "window" });
      for (const client of clients) {
        if ("navigate" in client) client.navigate(client.url);
      }
    })(),
  );
});

// Pass everything straight through while it is still alive. No cache
// lookups: a worker that is about to delete its caches must not serve
// anything out of them in the meantime.
self.addEventListener("fetch", () => {});
