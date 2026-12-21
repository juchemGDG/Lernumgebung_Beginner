// coi-serviceworker.js – setzt die Header COOP/COEP per Service Worker.
// Nur nötig, wenn der Webserver diese Header nicht selbst sendet (z. B. einfacher Webspace).
// Mit serve.py ist er überflüssig. Läuft ausschließlich lokal ("localhost") oder über https.
if (typeof window === 'undefined') {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
  self.addEventListener('fetch', (e) => {
    const r = e.request;
    if (r.cache === 'only-if-cached' && r.mode !== 'same-origin') return;
    e.respondWith(fetch(r).then((resp) => {
      if (resp.status === 0) return resp;
      const h = new Headers(resp.headers);
      h.set('Cross-Origin-Embedder-Policy', 'require-corp');
      h.set('Cross-Origin-Opener-Policy', 'same-origin');
      return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: h });
    }).catch((err) => console.error(err)));
  });
} else {
  (async () => {
    const MERKER = 'coi-reloaded';                               // Schleifenschutz: höchstens ein Neuladen am Stück
    try {
      // Eingebettet entscheidet die äußere Seite über die Isolation – nur sie lädt neu.
      if (window.parent !== window) return;
      if (window.crossOriginIsolated !== false) { sessionStorage.removeItem(MERKER); return; }
      if (!window.isSecureContext || !('serviceWorker' in navigator)) return;
      if (sessionStorage.getItem(MERKER)) return;
      await navigator.serviceWorker.register(document.currentScript ? document.currentScript.src : 'coi-serviceworker.js');
      // Erst neu laden, wenn der Service Worker aktiv ist – sonst kommt die Seite wieder ohne die Header.
      await navigator.serviceWorker.ready;
      sessionStorage.setItem(MERKER, '1');
      window.location.reload();
    } catch (e) { console.warn('coi-serviceworker:', e); }
  })();
}
