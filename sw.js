// Uygulama (ana ekrana eklenen site) ve telefon bildirimleri için hizmet çalışanı
self.window = self;
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js", "config.js");
try { firebase.initializeApp(self.FIREBASE_CONFIG); firebase.messaging(); } catch (e) {}
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
// sayfa her zaman internetten gelir (güncel kalsın); yalnızca bağlantı yoksa önbellekteki kopya
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open("v1").then((k) => k.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request)));
});
// bildirime dokununca: Firebase kütüphanesi bildirimdeki bağlantıyı açar
