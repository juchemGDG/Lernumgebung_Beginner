// Seite für eine kubix-Aufgabe: Auftrag, Editor, Würfelwelt, Ausführen mit Rückmeldung, Tipps, Ablaufplan und
// Musterlösung. Aufgaben kommen aus der kubix-Sammlung (schritt.kubix = Nummer) oder als Datei
// im kubix-Format (schritt.datei -> inhalte/aufgaben/<datei>.kubix.json: Treppe und Zusatzaufgaben).

import { CodeEditor } from './code-editor.js';
import { KubixBild } from './kubix-bild.js';
import { python } from './python.js';
import { markdown, maskiere } from './markdown.js';
import { ladeBegriffe } from './begriffe.js';
import { ladePap, papHtml, zeigeHilfen } from './pap.js';
import { highlight } from './editor/highlight.js';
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

const RICHTUNGEN = ['norden', 'osten', 'sueden', 'westen'];

/** Einheitliche Beschreibung einer Aufgabe, egal ob aus der Sammlung oder aus einer Datei. */
export async function ladeAufgabe(schritt) {
  if (schritt.kubix) {
    const a = (await ladeKubixAufgaben()).find((x) => x.nr === schritt.kubix);
    return a && { ...a, auftrag: { nr: a.nr } };
  }
  if (schritt.datei) {
    const antwort = await fetch(`inhalte/aufgaben/${schritt.datei}.kubix.json`);
    if (!antwort.ok) return null;
    const d = await antwort.json();
    const f = d.figur;
    return {
      titel: d.titel, konzept: d.konzept || '', text: d.text || '', tipps: d.tipps || [],
      loesung: d.loesung || '', welt: { max_hoehe: 6, ...d.welt },
      figuren: [{ name: 'Kubi', x: f.x, y: f.y, z: d.welt.spalten[f.x][f.y].length,
        richtung: RICHTUNGEN.indexOf(f.richtung || 'osten'), sagt: null }],
      auftrag: { daten: d },
    };
  }
  return null;
}

/** Aufgaben mit wechselnder Welt (schritt.zufall, schritt.schwerer): Hinweis, wenn es nicht geklappt hat, Text am Schalter. */
const ZUFALL = {
  mauern: { hinweis: 'Die Mauern stehen bei jedem Ausführen woanders. Schritte abzählen hilft nicht: Kubi muss selbst nachsehen, ob vorne frei ist.' },
  hohe_mauer: { hinweis: 'Die Mauer ist bei jedem Ausführen verschieden hoch. Kubi muss selbst nachsehen, ob der Weg schon frei ist.' },
  treppe: { hinweis: 'Die Treppe hat bei jedem Ausführen verschieden viele Stufen. Kubi muss selbst nachsehen, ob vorne noch eine Stufe kommt.' },
  baeche: { hinweis: 'Die Bäche fließen bei jedem Ausführen woanders. Dein Programm muss selbst nachsehen, was vor Kubi liegt.' },
  baeche_gold: {
    schalter: 'Auch der Weg zum goldenen Feld ist jedes Mal verschieden lang.',
    hinweis: 'Die Bäche und das goldene Feld liegen bei jedem Ausführen woanders. Dein Programm muss selbst nachsehen, was vor Kubi liegt.',
  },
};

/** Ab so vielen Läufen ohne Erfolg wird die Musterlösung angeboten (oder wenn alle Tipps und der Ablaufplan gezeigt sind). */
export const LOESUNG_AB_LAEUFEN = 3;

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
  const a = await ladeAufgabe(schritt);
  const begriffe = await ladeBegriffe();
  const plaene = await ladePap(schritt.id);
  const plan = plaene.length ? papHtml(plaene) : '';
  if (!a) {
    wurzel.innerHTML = '<p>Diese Aufgabe gibt es (noch) nicht.</p>';
    return () => {};
  }
  const eintrag = () => stand.schritte[schritt.id] || {};

  wurzel.innerHTML = `
    <div class="aufgabe-text">
      ${a.konzept ? `<p class="baustein">Baustein: <strong>${maskiere(a.konzept)}</strong></p>` : ''}
      ${markdown(a.text, { minUeberschrift: 3, begriffe })}
    </div>
    ${eintrag().erledigt ? '<p class="schon-geloest">✓ Diese Aufgabe hast du schon gelöst. Du kannst sie gern noch einmal ausprobieren.</p>' : ''}
    ${schritt.schwerer ? `<label class="schwerer"><input type="checkbox" role="switch" data-k="schwerer"${eintrag().schwerer ? ' checked' : ''}>
      <span class="schieber" aria-hidden="true"></span><span><strong>Noch schwerer:</strong> ${ZUFALL[schritt.schwerer].schalter}</span></label>` : ''}
    <div class="platz-raster"><div class="platz-haupt">
    <div class="kubix-arbeitsplatz">
      <section class="kubix-code" aria-label="Programm">
        <div class="platz-kopf"><span class="platz-titel">Dein Programm</span>
          <span class="editor-hinweis">Kubi heißt hier <code>kubi</code>
            <a href="#/befehle" target="_blank" rel="opener" title="Kubis Befehle in einem neuen Tab öffnen">📘 Befehle</a></span></div>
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
        <div class="platz-kopf"><span class="platz-titel">Kubis Welt</span>
          <button class="knopf plan-knopf" data-k="plan" hidden></button></div>
        <div class="welt-buehne"><canvas role="img" aria-label="Würfelwelt mit Kubi"></canvas></div>
        <div class="welt-leiste">
          <span class="python-status" aria-live="polite"></span>
          <button class="knopf" data-k="zuruecksetzen" title="Welt in den Anfangszustand">↺ Neu aufbauen</button>
        </div>
      </section>
    </div>
    <div class="rueckmeldung" aria-live="polite"></div>
    <div class="konsole-rahmen" hidden><div class="konsole-titel">Ausgabe</div><pre class="konsole"></pre></div>
    <div class="tipps">
      <ol class="tipp-liste"></ol>
      <div class="knopfreihe">
        <button class="knopf klein" data-k="tipp">💡 Tipp anzeigen</button>
        <button class="knopf klein" data-k="loesung" hidden>Musterlösung anzeigen</button>
      </div>
      <div class="loesung-platz"></div>
    </div>
    </div><div class="pap-platz"></div></div>`;

  const $ = (s) => wurzel.querySelector(s);
  const bild = new KubixBild($('canvas'), { himmel: false });   // Himmel: .welt-buehne in stil.css
  const anfang = { welt: a.welt, auftrag: a.auftrag };
  const zufall = () => (schritt.schwerer && eintrag().schwerer ? schritt.schwerer : schritt.zufall);
  const startZeigen = () => bild.zeige(a.welt, a.figuren);
  startZeigen();

  let speicherUhr = null;
  const editor = new CodeEditor($('.editor-platz'), {
    wert: eintrag().code ?? '',
    platzhalter: 'Schreibe hier, zum Beispiel:\nkubi.gehe(1)',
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

  // --- Tipps und Ablaufplan -------------------------------------------------------------------------------
  const tipps = a.tipps.map((t) => markdown(t, { begriffe }));
  let alleHilfen = false;
  const zeigeTipps = () => { alleHilfen = zeigeHilfen(wurzel, tipps, plan, eintrag().tipps || 0); };
  zeigeTipps();

  /* Ein Knopf bei Kubis Welt zeigt und versteckt den Plan. Breites Fenster: Er steht rechts als eigene Spalte.
     Schmaler: Er blendet über Kubis Welt. „mit-plan“ (mehr Höhe, siehe stil.css) bleibt dann, damit nichts springt. */
  const breit = matchMedia('(min-width: 1800px)');
  const ordnePlan = (offen) => {
    const platz = $('.pap-platz'), hilfe = $('.pap-hilfe'), ziel = $(breit.matches ? '.platz-raster' : '.welt-buehne');
    if (platz.parentElement !== ziel) ziel.append(platz);
    if (hilfe && offen !== undefined) hilfe.open = offen;
    const ueberWelt = !breit.matches && !!hilfe?.open;
    if (breit.matches || ueberWelt) $('.platz-raster').classList.toggle('mit-plan', ueberWelt);
    $('.kubix-welt .platz-titel').textContent = ueberWelt ? 'Ablaufplan' : 'Kubis Welt';
    $('[data-k="plan"]').hidden = !hilfe;
    $('[data-k="plan"]').textContent = ueberWelt ? '🐨 Kubis Welt zeigen' : hilfe?.open ? '🧭 Ablaufplan schließen' : '🧭 Ablaufplan zeigen';
  };
  const zeigeWelt = () => { if (!breit.matches) ordnePlan(false); };
  const beiBreite = () => ordnePlan();
  breit.addEventListener('change', beiBreite);
  wurzel.addEventListener('toggle', beiBreite, true);     // breit: Der Plan lässt sich auch an seiner Überschrift zuklappen
  ordnePlan(false);                       // beim Wiederkommen erst einmal ohne Plan

  // --- Musterlösung ------------------------------------------------------------------------
  const zeigeLoesungKnopf = () => {
    const e = eintrag();
    const knopf = $('[data-k="loesung"]');
    knopf.hidden = !a.loesung.trim() || $('.loesung-platz').childElementCount > 0 ||
      !(e.erledigt || (e.versuche || 0) >= LOESUNG_AB_LAEUFEN || alleHilfen);
    knopf.textContent = e.erledigt ? 'Mit der Musterlösung vergleichen' : 'Musterlösung anzeigen';
  };
  const zeigeLoesung = () => {
    if (!eintrag().erledigt && !confirm(F.loesungsWarnung(schritt.kapitel, schritt))) return;
    F.vermerkeLoesung(stand, schritt.id);
    kontext.sichern();
    $('.loesung-platz').innerHTML = `
      <aside class="kasten kasten-merke"><div class="kasten-titel">Musterlösung</div>
        <pre class="code syntax"><code>${highlight(a.loesung.trimEnd())}</code></pre>
        <p>Oft gibt es mehrere richtige Lösungen. Vergleiche: Was ist bei dir anders? Führe die Lösung aus
        und beobachte Kubi Zeile für Zeile.</p>
        <button class="knopf klein" data-k="uebernehmen">In den Editor übernehmen</button>
      </aside>`;
    zeigeLoesungKnopf();
    kontext.geaendert();
  };
  zeigeLoesungKnopf();

  // --- Ausführen ---------------------------------------------------------------------------
  let laeuft = false;
  const konsole = $('.konsole');
  const rueck = $('.rueckmeldung');
  const schalter = $('[data-k="schwerer"]');

  async function starte() {
    if (laeuft) return;
    laeuft = true;
    const start = $('[data-k="start"]');
    start.disabled = true;
    if (schalter) schalter.disabled = true;
    rueck.innerHTML = '';
    konsole.textContent = '';
    $('.konsole-rahmen').hidden = true;
    editor.markiereZeile(null);
    start.textContent = python.status === 'bereit' ? '▶ Läuft …' : '⏳ Python wird geladen …';
    try {
      const code = editor.wert;
      const ergebnis = await python.lauf({ code, ...a.auftrag, extra: schritt.verlangt, zufall: zufall() });
      if (zufall()) uebernimmWelt(ergebnis);
      start.textContent = '▶ Läuft …';
      $('[data-k="ueberspringen"]').hidden = false;
      startZeigen();
      if (ergebnis.ereignisse.length > 1) zeigeWelt();     // nur die Startwelt, z. B. bei Tippfehlern: Plan bleibt stehen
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
      if (schalter) schalter.disabled = false;
      start.textContent = '▶ Ausführen';
      $('[data-k="ueberspringen"]').hidden = true;
    }
  }

  /** Die ausgewürfelte Welt gilt ab jetzt als Startwelt: „Neu aufbauen“ zeigt sie, der nächste Lauf nimmt eine andere. */
  function uebernimmWelt({ ereignisse }) {
    const welt = ereignisse.find((e) => e.welt)?.welt;
    if (!welt) return;                    // z. B. Neustart nach einer Endlosschleife
    a.welt = welt;
    a.auftrag = { daten: { ...a.auftrag.daten, welt } };
  }

  function werteAus({ fehler, bewertung }) {
    const geloest = !!bewertung?.geloest;
    const warSchonGeloest = !!eintrag().erledigt;
    const woanders = zufall() ? `<p>${ZUFALL[zufall()].hinweis}</p>` : '';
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
      rueck.innerHTML = kasten('achtung', titel, `<p>${maskiere(fehler.text)}</p>${fehler.art === 'kubix' ? woanders : ''}${original}`);
    } else if (geloest) {
      const weiter = kontext.weiterUrl ? `<p><a class="knopf haupt" href="${kontext.weiterUrl}">Weiter →</a></p>` : '';
      rueck.innerHTML = kasten('erfolg', 'Geschafft!',
        `<p>${eintrag().schwerer ? 'Kubi findet das goldene Feld, egal wie lang der Weg ist.'
          : warSchonGeloest ? 'Auch dieses Mal hat es geklappt.' : 'Kubi hat die Aufgabe gelöst.'}</p>${
          schritt.schwerer && !eintrag().schwerer ? '<p>Klappt dein Programm auch mit <strong>Noch schwerer</strong>? Schalte es über dem Editor ein.</p>' : ''}${weiter}`);
    } else {
      const hinweis = bewertung?.hinweis || 'Die Aufgabe ist noch nicht gelöst.';
      rueck.innerHTML = kasten('tipp', 'Noch nicht ganz', `<p>${maskiere(hinweis)}</p>${woanders}`);
    }
    zeigeLoesungKnopf();
    kontext.geaendert();
  }

  // --- Bedienung ---------------------------------------------------------------------------
  wurzel.addEventListener('click', (ev) => {
    const k = ev.target.closest('[data-k]')?.dataset.k;
    if (k === 'start') starte();
    else if (k === 'ueberspringen') bild.ueberspringen();
    else if (k === 'plan') ordnePlan(!$('.pap-hilfe').open);
    else if (k === 'zuruecksetzen') {
      zeigeWelt();
      bild.ueberspringen();
      startZeigen();
      editor.markiereZeile(null);
    } else if (k === 'tipp') {
      F.vermerkeTipp(stand, schritt.id);
      kontext.sichern();
      zeigeTipps();
      zeigeLoesungKnopf();
      kontext.geaendert();
      if (alleHilfen && plan) {           // Plan ins Bild holen: breit ganz nach oben, sonst nur so weit wie nötig
        ordnePlan(true);
        $(breit.matches ? '.platz-raster' : '.kubix-welt').scrollIntoView({ block: breit.matches ? 'start' : 'nearest',
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
    } else if (k === 'loesung') {
      zeigeLoesung();
    } else if (k === 'uebernehmen') {
      if (editor.wert.trim() && !confirm('Dein bisheriges Programm wird durch die Musterlösung ersetzt. Fortfahren?')) return;
      editor.wert = a.loesung;
      F.merkeCode(stand, schritt.id, a.loesung);
      kontext.sichern();
      editor.fokus();
    }
  });
  wurzel.addEventListener('change', (ev) => {
    if (ev.target.dataset.k === 'tempo') tempoWahl = ev.target.value;
    else if (ev.target === schalter) {
      F.merkeSchwerer(stand, schritt.id, schalter.checked);
      kontext.sichern();
      Object.assign(a, anfang);           // wieder die Welt vom Anfang, die alte Rückmeldung gilt nicht mehr
      startZeigen();
      rueck.innerHTML = '';
      editor.markiereZeile(null);
    }
  });

  return () => {
    clearTimeout(speicherUhr);
    if (speicherUhr) {
      F.merkeCode(stand, schritt.id, editor.wert);
      kontext.sichern();
    }
    bild.ueberspringen();
    breit.removeEventListener('change', beiBreite);
    abmelden();
  };
}

function kasten(art, titel, inhalt) {
  return `<aside class="kasten kasten-${art}"><div class="kasten-titel">${maskiere(titel)}</div>${inhalt}</aside>`;
}
