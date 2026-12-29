/* Service Worker — komplette App offline + Web-Push-Empfang.
 * Vorlage: `scripts/make-sw.mjs` erzeugt daraus nach jedem Build `public/sw.js`. */
const CACHE = "cycle-__BUILD__";
/* Alles, was die App zum Laufen braucht: Startseite, Code, Schriften, Bilder. */
const PRECACHE = __FILES__;
/* Unterordner der App, leer an der Wurzel. */
const BASE = "__BASE__";
const HOME = BASE + "/";

self.addEventListener("install", (event) => {
  // Ganz oder gar nicht: fehlt eine Datei, bleibt die bisherige Version aktiv
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("cycle-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase & Co. nie anfassen
  if (url.pathname.startsWith(BASE + "/api/")) return;

  const cached = (key) => caches.open(CACHE).then((c) => c.match(key, { ignoreVary: true }));

  if (req.mode === "navigate") {
    // Die App selbst startet immer vom Gerät (auch bei schlechtem Empfang sofort);
    // neue Versionen kommen über das Update des Service Workers.
    if (url.pathname === HOME) {
      event.respondWith(cached(HOME).then((hit) => hit || fetch(req)));
      return;
    }
    event.respondWith(fetch(req).catch(async () => (await cached(HOME)) || Response.error()));
    return;
  }

  // Next hängt an das Favicon eine Prüfsumme als Anhängsel: ohne sie suchen
  const key = url.pathname === BASE + "/favicon.ico" ? url.pathname : req;
  event.respondWith(cached(key).then((hit) => hit || fetch(req)));
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || __APP_NAME__;
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: BASE + "/icons/icon-192.png",
      badge: BASE + "/icons/icon-192.png",
      tag: data.tag || "cycle",
      data: { url: data.url || HOME },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Nur Seiten der eigenen Adresse öffnen
  let target = HOME;
  try {
    const url = new URL((event.notification.data && event.notification.data.url) || HOME, self.location.origin);
    if (url.origin === self.location.origin) target = url.href;
  } catch {
    /* unbrauchbare Adresse: Startseite */
  }
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(target).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
