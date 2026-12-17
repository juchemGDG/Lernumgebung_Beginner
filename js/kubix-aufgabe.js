// Seite für eine kubix-Aufgabe: Auftrag, Editor, Würfelwelt, Ausführen mit Rückmeldung und Tipps.

import { CodeEditor } from './code-editor.js';
import { KubixBild } from './kubix-bild.js';
import { python } from './python.js';
import { markdown, maskiere } from './markdown.js';
import * as F from './fortschritt.js';

let aufgabenListe = null;

export async function ladeKubixAufgaben() {
  if (!aufgabenListe) {
    const a = await fetch('vendor/kubix/aufgaben.json');
    if (!a.ok) throw new Error('Die Aufgaben konnten nicht geladen werden.');
    aufgabenListe = (await a.json()).aufgaben;
  }
  return aufgabenListe;
}

/** Python schon im Hintergrund laden (z. B. auf den Lektionsseiten davor). */
export function pythonVorladen() {
  const los = () => python.bereit().catch(() => {});
  if ('requestIdleCallback' in globalThis) requestIdleCallback(los, { timeout: 3000 });
  else setTimeout(los, 1000);
}

const TEMPI = [['0.5', 'langsam'], ['1', 'normal'], ['2', 'schnell'], ['5', 'sehr schnell']];
let tempoWahl = '1';

/**
 * Baut die Aufgabe in `wurzel` auf.
 * kontext: { schritt, stand, sichern(), geaendert() (Navigation/Rückmeldung neu zeichnen), weiterUrl }
 * Gibt eine Aufräumfunktion zurück.
 */
export async function zeigeKubixAufgabe(wurzel, kontext) {
  const { schritt, stand } = kontext;
  const alle = await ladeKubixAufgaben();
  const a = alle.find((x) => x.nr === schritt.kubix);
  if (!a) {
    wurzel.innerHTML = '<p>Diese Aufgabe gibt es (noch) nicht.</p>';
    return () => {};
  }
  const eintrag = () => stand.schritte[schritt.id] || {};

  wurzel.innerHTML = `
    <div class="aufgabe-text">
      ${a.konzept ? `<p class="baustein">Baustein: <strong>${maskiere(a.konzept)}</strong></p>` : ''}
      ${markdown(a.text, { minUeberschrift: 3 })}
    </div>
    ${eintrag().erledigt ? '<p class="schon-geloest">✓ Diese Aufgabe hast du schon gelöst. Du kannst sie gern noch einmal ausprobieren.</p>' : ''}
    <div class="kubix-arbeitsplatz">
      <section class="kubix-code" aria-label="Programm">
        <p class="editor-hinweis">Kubi heißt in deinem Programm <code>figur</code>.</p>
        <div class="editor-platz"></div>
        <div class="knopfreihe steuerung">
          <button class="knopf haupt" data-k="start">▶ Ausführen</button>
          <button class="knopf" data-k="ueberspringen" hidden>⏭ Zum Ende</button>
          <label class="tempo">Tempo
            <select data-k="tempo">${TEMPI.map(([w, t]) => `<option value="${w}"${w === tempoWahl ? ' selected' : ''}>${t}</option>`).join('')}</select>
          </label>
        </div>
      </section>
      <section class="kubix-welt" aria-label="Würfelwelt">
        <canvas role="img" aria-label="Würfelwelt mit Kubi"></canvas>
        <div class="welt-leiste">
          <span class="python-status" aria-live="polite"></span>
          <button class="knopf klein" data-k="zuruecksetzen" title="Welt in den Anfangszustand">↺ Neu aufbauen</button>
        </div>
      </section>
    </div>
    <div class="rueckmeldung" aria-live="polite"></div>
    <div class="konsole-rahmen" hidden><div class="konsole-titel">Ausgabe</div><pre class="konsole"></pre></div>
    <div class="tipps">
      <ol class="tipp-liste"></ol>
      <button class="knopf klein" data-k="tipp">💡 Tipp anzeigen</button>
    </div>`;

  const $ = (s) => wurzel.querySelector(s);
  const bild = new KubixBild($('canvas'));
  const startZeigen = () => bild.zeige(a.welt, a.figuren);
  startZeigen();

  let speicherUhr = null;
  const editor = new CodeEditor($('.editor-platz'), {
    wert: eintrag().code ?? '',
    platzhalter: 'Schreibe hier dein Programm, zum Beispiel:\nfigur.gehe(1)',
    beiAenderung: (text) => {
      clearTimeout(speicherUhr);
      speicherUhr = setTimeout(() => {
        F.merkeCode(stand, schritt.id, text);
        kontext.sichern();
      }, 400);
    },
    strgEnter: () => starte(),
  });

  // --- Python-Status ------------------------------------------------------------------------
  const statusText = { aus: '', laedt: 'Python wird geladen …', bereit: '', kaputt: 'Python konnte nicht geladen werden.' };
  const abmelden = python.beiStatus((s, text) => {
    $('.python-status').textContent = statusText[s] || '';
    $('.python-status').title = s === 'kaputt' ? text || '' : '';
  });
  python.bereit().catch(() => {});

  // --- Tipps -------------------------------------------------------------------------------
  const zeigeTipps = () => {
    const n = Math.min(eintrag().tipps || 0, a.tipps.length);
    $('.tipp-liste').innerHTML = a.tipps.slice(0, n).map((t) => `<li>${markdown(t)}</li>`).join('');
    const knopf = $('[data-k="tipp"]');
    knopf.hidden = n >= a.tipps.length;
    knopf.textContent = n ? '💡 Noch ein Tipp' : '💡 Tipp anzeigen';
  };
  zeigeTipps();

  // --- Ausführen ---------------------------------------------------------------------------
  let laeuft = false;
  const konsole = $('.konsole');
  const rueck = $('.rueckmeldung');

  async function starte() {
    if (laeuft) return;
    laeuft = true;
    const start = $('[data-k="start"]');
    start.disabled = true;
    rueck.innerHTML = '';
    konsole.textContent = '';
    $('.konsole-rahmen').hidden = true;
    editor.markiereZeile(null);
    start.textContent = python.status === 'bereit' ? '▶ Läuft …' : '⏳ Python wird geladen …';
    try {
      const code = editor.wert;
      const ergebnis = await python.lauf({ code, nr: a.nr });
      start.textContent = '▶ Läuft …';
      $('[data-k="ueberspringen"]').hidden = false;
      startZeigen();
      await bild.abspielen(ergebnis.ereignisse, {
        tempo: Number(tempoWahl),
        beiText: (t) => {
          $('.konsole-rahmen').hidden = false;
          konsole.textContent += t;
          konsole.scrollTop = konsole.scrollHeight;
        },
      });
      werteAus(ergebnis);
    } catch (e) {
      rueck.innerHTML = kasten('achtung', 'Das hat technisch nicht geklappt',
        `<p>${maskiere(e.message)}</p><p>Lade die Seite neu und versuche es noch einmal.</p>`);
    } finally {
      laeuft = false;
      start.disabled = false;
      start.textContent = '▶ Ausführen';
      $('[data-k="ueberspringen"]').hidden = true;
    }
  }

  function werteAus({ fehler, bewertung }) {
    const geloest = !!bewertung?.geloest;
    const warSchonGeloest = !!eintrag().erledigt;
    F.vermerkeVersuch(stand, schritt.id, geloest);
    F.merkeCode(stand, schritt.id, editor.wert);
    kontext.sichern();

    if (fehler) {
      editor.markiereZeile(fehler.zeile);
      const wo = fehler.zeile ? `in Zeile ${fehler.zeile}` : '';
      const original = fehler.original
        ? `<details class="original"><summary>Originalmeldung von Python</summary><code>${maskiere(fehler.original)}</code></details>` : '';
      const titel = fehler.art === 'kubix' ? `Kubi kommt nicht weiter${wo ? ` (${wo})` : ''}`
        : fehler.art === 'endlos' ? 'Das Programm hört nicht auf' : `Fehler ${wo}`.trim();
      rueck.innerHTML = kasten('achtung', titel, `<p>${maskiere(fehler.text)}</p>${original}`);
    } else if (geloest) {
      const weiter = kontext.weiterUrl ? `<p><a class="knopf haupt" href="${kontext.weiterUrl}">Weiter →</a></p>` : '';
      rueck.innerHTML = kasten('erfolg', 'Geschafft!',
        `<p>${warSchonGeloest ? 'Auch dieses Mal hat es geklappt.' : 'Kubi hat die Aufgabe gelöst.'}</p>${weiter}`);
    } else {
      const hinweis = bewertung?.hinweis || 'Die Aufgabe ist noch nicht gelöst.';
      rueck.innerHTML = kasten('tipp', 'Noch nicht ganz', `<p>${maskiere(hinweis)}</p>`);
    }
    kontext.geaendert();
  }

  // --- Bedienung ---------------------------------------------------------------------------
  wurzel.addEventListener('click', (ev) => {
    const k = ev.target.closest('[data-k]')?.dataset.k;
    if (k === 'start') starte();
    else if (k === 'ueberspringen') bild.ueberspringen();
    else if (k === 'zuruecksetzen') {
      bild.ueberspringen();
      startZeigen();
      editor.markiereZeile(null);
    } else if (k === 'tipp') {
      F.vermerkeTipp(stand, schritt.id);
      kontext.sichern();
      zeigeTipps();
      kontext.geaendert();
    }
  });
  wurzel.addEventListener('change', (ev) => {
    if (ev.target.dataset.k === 'tempo') tempoWahl = ev.target.value;
  });

  return () => {
    clearTimeout(speicherUhr);
    if (speicherUhr) {
      F.merkeCode(stand, schritt.id, editor.wert);
      kontext.sichern();
    }
    bild.ueberspringen();
    abmelden();
  };
}

function kasten(art, titel, inhalt) {
  return `<aside class="kasten kasten-${art}"><div class="kasten-titel">${maskiere(titel)}</div>${inhalt}</aside>`;
}
