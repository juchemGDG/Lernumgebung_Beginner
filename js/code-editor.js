// Programmeditor: Textfeld mit Zeilennummern, Syntaxfärbung (darunterliegendes <pre>) und
// Python-gerechter Einrückung (Tab, Enter, Backspace wie in BoardLab).

import { editKey, applyEdit } from './editor/editor.js';
import { highlight } from './editor/highlight.js';

export class CodeEditor {
  /** beiAenderung(text) wird nach jeder Eingabe aufgerufen; strgEnter() bei Strg/⌘+Enter. */
  constructor(eltern, { wert = '', platzhalter = '', beiAenderung = () => {}, strgEnter = () => {} } = {}) {
    eltern.innerHTML = `
      <div class="code-feld">
        <pre class="code-nr" aria-hidden="true"></pre>
        <div class="code-box">
          <div class="code-fehler" hidden></div>
          <pre class="code-hl" aria-hidden="true"></pre>
          <textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"
            aria-label="Dein Programm" placeholder=""></textarea>
        </div>
      </div>`;
    this.ta = eltern.querySelector('textarea');
    this.hl = eltern.querySelector('.code-hl');
    this.nr = eltern.querySelector('.code-nr');
    this.marke = eltern.querySelector('.code-fehler');
    this.ta.placeholder = platzhalter;
    this.ta.value = wert;
    this.beiAenderung = beiAenderung;

    this.ta.addEventListener('input', () => this.geaendert());
    this.ta.addEventListener('scroll', () => this.scrolle());
    this.ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        strgEnter();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const r = editKey(this.ta.value, this.ta.selectionStart, this.ta.selectionEnd, e.key, e.shiftKey);
      if (!r) return;
      e.preventDefault();
      applyEdit(this.ta, r);
      this.geaendert();
    });
    this.aktualisiere();
  }

  get wert() {
    return this.ta.value;
  }

  set wert(text) {
    this.ta.value = text;
    this.aktualisiere();
  }

  geaendert() {
    this.markiereZeile(null);
    this.aktualisiere();
    this.beiAenderung(this.ta.value);
  }

  aktualisiere() {
    this.hl.innerHTML = highlight(this.ta.value) + '\n';
    const n = Math.max(this.ta.value.split('\n').length, 1);
    this.nr.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n');
    this.scrolle();
  }

  scrolle() {
    this.hl.scrollTop = this.nr.scrollTop = this.ta.scrollTop;
    this.hl.scrollLeft = this.ta.scrollLeft;
    this.setzeMarke();
  }

  /** Hebt eine Zeile (1-basiert) als fehlerhaft hervor; null entfernt die Markierung. */
  markiereZeile(zeile) {
    this.fehlerZeile = zeile || null;
    this.nr.querySelectorAll('mark').forEach((m) => m.replaceWith(m.textContent));
    if (this.fehlerZeile) {
      const zeilen = this.nr.textContent.split('\n');
      const i = this.fehlerZeile - 1;
      if (i < zeilen.length) {
        this.nr.innerHTML = zeilen.map((z, k) => (k === i ? `<mark>${z}</mark>` : z)).join('\n');
      }
    }
    this.setzeMarke();
  }

  setzeMarke() {
    if (!this.fehlerZeile) {
      this.marke.hidden = true;
      return;
    }
    const stil = getComputedStyle(this.ta);
    const zeilenhoehe = parseFloat(stil.lineHeight);
    const oben = parseFloat(stil.paddingTop);
    this.marke.hidden = false;
    this.marke.style.top = `${oben + (this.fehlerZeile - 1) * zeilenhoehe - this.ta.scrollTop}px`;
    this.marke.style.height = `${zeilenhoehe}px`;
  }

  fokus() {
    this.ta.focus();
  }
}
