// Steuerung des Python-Workers aus dem Hauptfenster (eine Instanz für die ganze Seite).
//
//   await python.bereit()                 – lädt Pyodide (beim ersten Aufruf)
//   await python.lauf({code, nr | daten}) – {ereignisse, fehler, bewertung}
//   python.status / python.beiStatus(fn)  – 'aus' | 'laedt' | 'bereit' | 'kaputt'
//   python.beenden()                      – Worker beenden, Speicher freigeben (lädt beim nächsten Lauf neu)

const ZEITLIMIT_MS = 8000;

class Python {
  constructor() {
    this.status = 'aus';
    this.hoerer = new Set();
    this.worker = null;
    this.startVersprechen = null;
    this.offen = new Map();
    this.naechsteId = 1;
    // Mit Cross-Origin-Isolation kann ein hängendes Programm per Interrupt angehalten werden,
    // sonst wird der Worker neu gestartet.
    this.interrupt = globalThis.crossOriginIsolated ? new SharedArrayBuffer(1) : null;
  }

  beiStatus(fn) {
    this.hoerer.add(fn);
    fn(this.status);
    return () => this.hoerer.delete(fn);
  }

  setzeStatus(s, text) {
    this.status = s;
    for (const fn of this.hoerer) fn(s, text);
  }

  bereit() {
    if (this.startVersprechen) return this.startVersprechen;
    this.setzeStatus('laedt');
    this.startVersprechen = new Promise((ok, fehler) => {
      this.worker = new Worker(new URL('./python-worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = (ev) => this.nachricht(ev.data, ok, fehler);
      this.worker.onerror = (ev) => {
        const text = ev.message || 'Der Python-Worker ließ sich nicht starten.';
        this.setzeStatus('kaputt', text);
        fehler(new Error(text));
      };
      this.worker.postMessage({ typ: 'init', interrupt: this.interrupt });
    });
    this.startVersprechen.catch(() => (this.startVersprechen = null));
    return this.startVersprechen;
  }

  nachricht(m, ok, fehler) {
    if (m.typ === 'bereit') {
      this.setzeStatus('bereit');
      ok(m.ms);
    } else if (m.typ === 'kaputt' && m.id == null) {
      this.setzeStatus('kaputt', m.text);
      fehler(new Error(m.text));
    } else if (m.id != null && this.offen.has(m.id)) {
      const { ok: fertig, fehler: schief, uhr } = this.offen.get(m.id);
      clearTimeout(uhr);
      this.offen.delete(m.id);
      if (m.typ === 'ergebnis') fertig(m.ergebnis);
      else schief(new Error(m.text));
    }
  }

  async lauf(auftrag) {
    await this.bereit();
    const id = this.naechsteId++;
    if (this.interrupt) new Uint8Array(this.interrupt)[0] = 0;
    return new Promise((ok, fehler) => {
      const uhr = setTimeout(() => this.zuLang(id), ZEITLIMIT_MS);
      this.offen.set(id, { ok, fehler, uhr });
      this.worker.postMessage({ typ: 'lauf', id, ...auftrag });
    });
  }

  zuLang(id) {
    if (!this.offen.has(id)) return;
    if (this.interrupt) {
      new Uint8Array(this.interrupt)[0] = 2;      // SIGINT -> KeyboardInterrupt im Programm
      // Reagiert Python trotzdem nicht, hilft nur ein Neustart
      setTimeout(() => this.offen.has(id) && this.neustart(id), 2000);
    } else {
      this.neustart(id);
    }
  }

  /** Gibt den Speicher frei (z. B. auf BoardLab-Seiten, die ihr eigenes Pyodide laden). */
  beenden() {
    if (!this.worker || this.offen.size) return;
    this.worker.terminate();
    this.worker = null;
    this.startVersprechen = null;
    this.setzeStatus('aus');
  }

  neustart(id) {
    const eintrag = this.offen.get(id);
    this.offen.delete(id);
    this.worker?.terminate();
    this.worker = null;
    this.startVersprechen = null;
    this.setzeStatus('aus');
    eintrag?.ok({
      ereignisse: [], bewertung: null,
      fehler: { art: 'endlos', text: 'Dein Programm lief zu lange und wurde angehalten. Steckt es in einer Endlosschleife?' },
    });
    this.bereit().catch(() => {});
  }
}

export const python = new Python();
