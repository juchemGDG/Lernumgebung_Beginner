// Seite für eine BoardLab-Aufgabe (Teil 2): Auftrag, eingebettetes BoardLab im Lernmodus, laufende
// Rückmeldung, Tipps und Musterlösung. BoardLab liegt in vendor/boardlab (gleiche Herkunft, eigene
// Pyodide-Kopie der Lernumgebung) und meldet seinen Zustand per postMessage; ausgewertet wird er in
// schaltung.js. Die Schaltung jeder Aufgabe wird im Lernstand gemerkt (nicht in BoardLab).
//
// Aufgabendaten: inhalte/boardlab/<schritt-id>.json
//   { text, teile:[…], pruefung:{art,…}, tipps:[…], start?:{comps,wires,code}, loesung:{comps,wires,code,text} }

import { markdown, maskiere } from './markdown.js';
import { ladeBegriffe } from './begriffe.js';
import { highlight } from './editor/highlight.js';
import { pruefe } from './schaltung.js';
import { LOESUNG_AB_LAEUFEN } from './kubix-aufgabe.js';
import { fuerBoard, projektFuerBoard } from './pins.js';
import * as F from './fortschritt.js';

export const BOARDLAB_BOARD = { esp32: 'esp32', pico: 'pico2w' };
const BOARD_NAME = { esp32: 'ESP32 DevKit', pico: 'Raspberry Pi Pico 2 W' };

export async function ladeBoardlabAufgabe(id) {
  const antwort = await fetch(`inhalte/boardlab/${id}.json`, { cache: 'no-cache' });
  if (!antwort.ok) return null;
  const a = await antwort.json();
  return { teile: ['breadboard', 'led', 'resistor'], tipps: [], start: null, loesung: null, ...a };
}

/** Adresse des eingebetteten BoardLab. */
export function boardlabUrl(board, teile) {
  const q = new URLSearchParams({ lernmodus: '1', board: BOARDLAB_BOARD[board] || 'esp32', teile: teile.join(','), pyodide: '../../pyodide/' });
  return `vendor/boardlab/index.html?${q}`;
}

/**
 * Baut die Aufgabe in `wurzel` auf.
 * kontext: { schritt, stand, sichern(), geaendert(), weiterUrl }
 * Gibt eine Aufräumfunktion zurück.
 */
export async function zeigeBoardlabAufgabe(wurzel, kontext) {
  const { schritt, stand } = kontext;
  const board = stand.einstellungen.board;
  const a = fuerBoard(await ladeBoardlabAufgabe(schritt.id), board);
  const begriffe = fuerBoard(await ladeBegriffe(), board);
  if (!a) {
    wurzel.innerHTML = '<p>Diese Aufgabe gibt es (noch) nicht.</p>';
    return () => {};
  }
  const eintrag = () => stand.schritte[schritt.id] || {};

  // Werkbank: links Auftrag, Rückmeldung und Tipps, rechts BoardLab über die volle Höhe (bleibt beim Scrollen stehen)
  wurzel.innerHTML = `
    <div class="werkbank-raster">
      <div class="werkbank-text">
        <div class="aufgabe-text">${markdown(a.text, { minUeberschrift: 3, begriffe })}</div>
        <p class="board-info">Board: <strong>${maskiere(BOARD_NAME[board] || board)}</strong>
          <a href="#/lernstand">(ändern unter Lernstand)</a></p>
        ${eintrag().erledigt ? '<p class="schon-geloest">✓ Diese Aufgabe hast du schon gelöst. Du kannst gern weiter ausprobieren.</p>' : ''}
        <div class="rueckmeldung" aria-live="polite"></div>
        <div class="tipps">
          <ol class="tipp-liste"></ol>
          <div class="knopfreihe">
            <button class="knopf klein" data-k="tipp">💡 Tipp anzeigen</button>
            <button class="knopf klein" data-k="loesung" hidden>Musterlösung anzeigen</button>
            <button class="knopf klein" data-k="neu" title="Schaltung und Programm auf den Anfang dieser Aufgabe zurücksetzen">↺ Von vorn</button>
          </div>
          <div class="loesung-platz"></div>
        </div>
      </div>
      <aside class="kasten kasten-achtung klein-hinweis"><div class="kasten-titel">Bildschirm zu schmal</div>
        <p>Für BoardLab brauchst du einen Computer oder ein Tablet im Querformat. Auf dem Handy lassen sich
        Schaltungen kaum bauen.</p></aside>
      <div class="boardlab-rahmen">
        <iframe class="boardlab" title="BoardLab – Simulator für Schaltung und Programm" src="${boardlabUrl(board, a.teile)}"></iframe>
      </div>
    </div>`;

  const $ = (s) => wurzel.querySelector(s);
  const rahmen = $('iframe.boardlab');
  const rueck = $('.rueckmeldung');
  const sende = (m) => rahmen.contentWindow?.postMessage(m, location.origin);
  const leer = { comps: [], wires: [], code: '' };
  const projektFuer = (p) => ({ hints: true, ...p });

  // --- Tipps und Musterlösung (wie bei kubix) -----------------------------------------------
  const zeigeTipps = () => {
    const n = Math.min(eintrag().tipps || 0, a.tipps.length);
    $('.tipp-liste').innerHTML = a.tipps.slice(0, n).map((t) => `<li>${markdown(t, { begriffe })}</li>`).join('');
    const knopf = $('[data-k="tipp"]');
    knopf.hidden = n >= a.tipps.length;
    knopf.textContent = n ? '💡 Noch ein Tipp' : '💡 Tipp anzeigen';
  };
  zeigeTipps();
  const zeigeLoesungKnopf = () => {
    const e = eintrag();
    const knopf = $('[data-k="loesung"]');
    knopf.hidden = !a.loesung || $('.loesung-platz').childElementCount > 0 ||
      !(e.erledigt || (e.versuche || 0) >= LOESUNG_AB_LAEUFEN || (a.tipps.length && (e.tipps || 0) >= a.tipps.length));
    knopf.textContent = e.erledigt ? 'Mit der Musterlösung vergleichen' : 'Musterlösung anzeigen';
  };
  zeigeLoesungKnopf();
  const zeigeLoesung = () => {
    if (!eintrag().erledigt && !confirm('Probier ruhig noch etwas weiter – mit den Tipps klappt es oft.\n\n' +
      'Wenn du dir die Musterlösung jetzt ansiehst, empfiehlt dir der Kurs am Ende des Kapitels eine ' +
      'Zusatzaufgabe zum Üben. Musterlösung anzeigen?')) return;
    F.vermerkeLoesung(stand, schritt.id);
    kontext.sichern();
    const l = a.loesung;
    $('.loesung-platz').innerHTML = `
      <aside class="kasten kasten-merke"><div class="kasten-titel">Musterlösung</div>
        ${l.text ? `<p><strong>Schaltung:</strong> ${maskiere(l.text)}</p>` : ''}
        ${l.code?.trim() ? `<pre class="code syntax"><code>${highlight(l.code.trimEnd())}</code></pre>` : ''}
        <p>Oft gibt es mehrere richtige Lösungen – andere Pins oder ein Steckbrett sind genauso gut.</p>
        <button class="knopf klein" data-k="uebernehmen">Musterlösung in BoardLab laden</button>
      </aside>`;
    zeigeLoesungKnopf();
    kontext.geaendert();
  };

  // --- Austausch mit BoardLab ----------------------------------------------------------------
  let gezaehlt = 0;          // Läufe dieses BoardLab-Fensters, die schon im Lernstand stehen
  let letzterHinweis = null;
  let erfolgGezeigt = false;

  function zeigeRueckmeldung(ergebnis) {
    if (ergebnis.geloest) {
      if (erfolgGezeigt) return;
      erfolgGezeigt = true;
      letzterHinweis = null;
      const weiter = kontext.weiterUrl ? `<p><a class="knopf haupt" href="${kontext.weiterUrl}">Weiter →</a></p>` : '';
      rueck.innerHTML = kasten('erfolg', 'Geschafft!', `<p>${a.pruefung.art === 'leuchtet' ? 'Der Stromkreis ist geschlossen – die LED leuchtet.' : 'Schaltung und Programm erfüllen die Aufgabe.'}</p>${weiter}`);
      return;
    }
    if (ergebnis.hinweis === letzterHinweis) return;
    erfolgGezeigt = false;
    letzterHinweis = ergebnis.hinweis;
    rueck.innerHTML = kasten('info', 'Rückmeldung', `<p>${maskiere(ergebnis.hinweis)}</p>`);
  }

  function beiZustand(z) {
    let aendern = false;
    const nr = z.lauf?.nr || 0;
    while (gezaehlt < nr) {      // jeder Start in BoardLab zählt als Lauf
      gezaehlt++;
      F.vermerkeVersuch(stand, schritt.id, false);
      aendern = true;
    }
    const ergebnis = pruefe(a.pruefung, z, BOARDLAB_BOARD[board]);
    if (ergebnis.geloest && !eintrag().erledigt) {
      F.vermerkeErfolg(stand, schritt.id);
      aendern = true;
    }
    if (aendern) {
      kontext.sichern();
      zeigeLoesungKnopf();
      kontext.geaendert();
    }
    zeigeRueckmeldung(ergebnis);
  }

  const beiNachricht = (ev) => {
    if (ev.source !== rahmen.contentWindow || ev.origin !== location.origin) return;
    const m = ev.data;
    if (!m || typeof m.boardlab !== 'string') return;
    if (m.boardlab === 'bereit') {
      gezaehlt = 0;
      sende({ boardlab: 'laden', projekt: projektFuer(projektFuerBoard(eintrag().projekt, board) || a.start || leer) });
      if (!m.isoliert) rueck.innerHTML = kasten('achtung', 'Simulator nicht startbar',
        '<p>Der Browser hat die Seite ohne „Cross-Origin-Isolation“ geladen. Lade die Seite bitte einmal neu.</p>');
    } else if (m.boardlab === 'geaendert' && m.projekt) {
      F.merkeProjekt(stand, schritt.id, m.projekt);
      kontext.sichern();
    } else if (m.boardlab === 'zustand' && m.zustand) {
      beiZustand(m.zustand);
    }
  };
  window.addEventListener('message', beiNachricht);

  // --- Bedienung -----------------------------------------------------------------------------
  wurzel.addEventListener('click', (ev) => {
    const k = ev.target.closest('[data-k]')?.dataset.k;
    if (k === 'tipp') {
      F.vermerkeTipp(stand, schritt.id);
      kontext.sichern();
      zeigeTipps();
      zeigeLoesungKnopf();
      kontext.geaendert();
    } else if (k === 'loesung') {
      zeigeLoesung();
    } else if (k === 'uebernehmen') {
      if (!confirm('Deine Schaltung und dein Programm werden durch die Musterlösung ersetzt. Fortfahren?')) return;
      sende({ boardlab: 'laden', projekt: projektFuer({ comps: a.loesung.comps || [], wires: a.loesung.wires || [], code: a.loesung.code || '' }) });
    } else if (k === 'neu') {
      if (!confirm('Schaltung und Programm dieser Aufgabe auf den Anfang zurücksetzen?')) return;
      sende({ boardlab: 'laden', projekt: projektFuer(a.start || leer) });
    }
  });

  return () => {
    window.removeEventListener('message', beiNachricht);
    sende({ boardlab: 'stopp' });
  };
}

function kasten(art, titel, inhalt) {
  return `<aside class="kasten kasten-${art}"><div class="kasten-titel">${maskiere(titel)}</div>${inhalt}</aside>`;
}
