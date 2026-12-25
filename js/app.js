// Oberfläche: Navigation, Seiten (Start, Schritt, Kubis Befehle, Lernstand, Datenschutz, Impressum).
// Adressen: #/  ·  #/s/<schritt-id>  ·  #/befehle  ·  #/lernstand  ·  #/datenschutz  ·  #/impressum

import { KURS, alleSchritte, findeSchritt, nachbarn, lektionsDatei } from './kurs.js';
import * as F from './fortschritt.js';
import { markdown, maskiere, lesezeit } from './markdown.js';
import { zeigeKubixAufgabe, pythonVorladen } from './kubix-aufgabe.js';
import { zeigeBoardlabAufgabe } from './boardlab-aufgabe.js';
import { fuerBoard, bilderFuerBoard } from './pins.js';
import { zeigeQuiz } from './quiz.js';
import { python } from './python.js';
import { istFreigeschaltet, schalteFrei } from './zugang.js';
import { ladeBegriffe, richteBegriffeEin } from './begriffe.js';
import { seiteBefehle } from './befehle.js';
import * as D from './dauer.js';

let stand = F.lade();
const uhr = new D.Stoppuhr();   // Arbeitszeit am aktuellen Schritt
const $ = (sel) => document.querySelector(sel);

function sichern() {
  if (!F.speichere(stand))
    meldung('Der Lernstand konnte im Browser nicht gespeichert werden (privater Modus?). ' +
      'Sichere ihn über „Lernstand ▸ Exportieren“.', 'achtung');
}

// --- kleine Helfer ----------------------------------------------------------------------------

const STATUS_TEXT = {
  offen: 'noch nicht begonnen',
  begonnen: 'in Arbeit',
  erreicht: 'Ziel erreicht',
  ueben: 'Übung empfohlen',
};
const TYP_ICON = { lektion: '📖', aufgabe: '🧩', quiz: '❓' };

function schrittStatus(s, kapitel) {
  const e = stand.schritte[s.id];
  if (e?.erledigt) return 'erledigt';
  if (kapitel && F.uebersprungen(kapitel, stand).has(s.id)) return 'uebersprungen';
  if (e && e.versuche > 0) return 'begonnen';
  return 'offen';
}

function meldung(text, art = 'info') {
  const box = $('#meldung');
  box.className = `meldung meldung-${art}`;
  box.textContent = text;
  box.hidden = false;
  clearTimeout(meldung.t);
  meldung.t = setTimeout(() => (box.hidden = true), 6000);
}

/** Erster noch nicht geschaffter Pflichtschritt, sonst der erste Schritt. */
function naechsterOffener() {
  const liste = alleSchritte();
  return liste.find((s) => s.pflicht && !F.geschafft(s.kapitel, s.id, stand)) || liste[0];
}

// --- Navigation (Seitenleiste) ----------------------------------------------------------------

let navigationFuer;   // Schritt, für den die Navigation zuletzt gezeichnet wurde

function zeichneNavigation(aktuelleId) {
  // Wird dieselbe Seite neu gezeichnet (neuer Lauf, Tipp …), bleibt Auf- und Zugeklapptes, wie es war.
  const vorher = new Map(navigationFuer === aktuelleId
    ? [...$('#navigation').querySelectorAll('details[data-id]')].map((d) => [d.dataset.id, d.open]) : []);
  navigationFuer = aktuelleId;
  const teile = KURS.teile.map((teil) => {
    // Offen ist der Teil, in dem man gerade arbeitet; ohne aktuellen Schritt (Start, Lernstand) alle.
    const teilOffen = vorher.get(teil.id) ?? (!aktuelleId || teil.kapitel.some((k) => k.schritte.some((s) => s.id === aktuelleId)));
    const t = F.teilFortschritt(teil, stand);
    const kapitel = teil.kapitel.map((k) => {
      const b = F.bewerteKapitel(k, stand);
      const offen = vorher.get(`${teil.id}/${k.id}`) ?? k.schritte.some((s) => s.id === aktuelleId);
      const schritte = k.schritte.map((s) => {
        const st = schrittStatus(s, k);
        const zusatz = s.pflicht === false ? ' zusatz' : '';
        const aktiv = s.id === aktuelleId ? ' aria-current="page"' : '';
        return `<li class="schritt ${st}${zusatz}"><a href="#/s/${s.id}"${aktiv}>
          <span class="marke" aria-hidden="true"></span>${maskiere(s.titel)}
          <span class="vh">(${{ erledigt: 'erledigt', uebersprungen: 'übersprungen' }[st] || 'offen'})</span></a></li>`;
      }).join('');
      return `<li class="kapitel status-${b.status}">
        <details data-id="${teil.id}/${k.id}"${offen ? ' open' : ''}>
          <summary><span class="kapitel-titel">${maskiere(k.titel)}</span>
            <span class="kapitel-stand" title="${STATUS_TEXT[b.status]}">${b.pflichtErledigt}/${b.pflichtGesamt}</span></summary>
          <ol class="schritte">${schritte}</ol>
        </details></li>`;
    }).join('');
    if (teil.ohneTeil) return `<ol class="kapitelliste ohne-teil">${kapitel}</ol>`;   // Willkommen, Abschluss: ohne Teilkopf
    const fertig = t.gesamt && t.fertig === t.gesamt ? ' fertig' : '';
    return `<section class="teil ${teil.id}${fertig}"><details data-id="${teil.id}"${teilOffen ? ' open' : ''}>
        <summary class="teil-kopf"><h2>${maskiere(teil.titel)}</h2>
          <span class="teil-stand" title="Pflichtschritte erledigt">${t.fertig}/${t.gesamt}</span></summary>
        <ol class="kapitelliste">${kapitel}</ol>
      </details></section>`;
  }).join('');
  const g = F.gesamtFortschritt(KURS, stand);
  $('#navigation').innerHTML = `
    <div class="gesamt" title="Pflichtschritte erledigt">
      <div class="balken"><div style="width:${Math.round(g.anteil * 100)}%"></div></div>
      <span>${g.fertig} von ${g.gesamt} Schritten</span>
    </div>${teile}
    <ul class="nav-links">${[['#/befehle', '📘 Kubis Befehle'], ['#/lernstand', 'Lernstand'], ['#/datenschutz', 'Datenschutz'], ['#/impressum', 'Impressum']].map(([ziel, name]) =>
      `<li><a href="${ziel}"${location.hash === ziel ? ' aria-current="page"' : ''}>${name}</a></li>`).join('')}</ul>`;
}

// --- Board für Teil 2 (Startseite und Lernstand) ----------------------------------------------

const BOARDS = [['esp32', 'ESP32 <span class="ganz">DevKit</span>'], ['pico', 'Raspberry Pi <span class="ganz">Pico 2 W</span>']];   // HTML

/** Schiebeschalter zwischen den beiden Boards; darunter zwei Radioknöpfe (Tastatur, Bildschirmleser). */
function boardSchalter(frage) {
  const board = stand.einstellungen.board;
  const seite = ([wert, name]) => `<label class="schalter-seite">` +
    `<input type="radio" name="board" value="${wert}"${board === wert ? ' checked' : ''}>${name}</label>`;
  return `<fieldset class="boardschalter teil2"><legend>${frage}</legend>
    <div class="schalter">${seite(BOARDS[0])}<span class="schieber" data-aktion="board-umschalten" aria-hidden="true"></span>${seite(BOARDS[1])}</div>
  </fieldset>`;
}

// --- Seiten -----------------------------------------------------------------------------------

function seiteStart() {
  const weiter = naechsterOffener();
  const g = F.gesamtFortschritt(KURS, stand);
  const karten = KURS.teile.filter((teil) => !teil.ohneTeil).map((teil) => {
    const { fertig, gesamt } = F.teilFortschritt(teil, stand);
    const erstes = teil.kapitel[0].schritte[0];
    return `<a class="teilkarte ${teil.id}" href="#/s/${erstes.id}">
      <h3>${maskiere(teil.titel)}</h3><p>${maskiere(teil.kurz)}</p>
      <div class="balken"><div style="width:${gesamt ? Math.round((fertig / gesamt) * 100) : 0}%"></div></div>
      <small>${fertig} von ${gesamt} Schritten erledigt</small></a>`;
  }).join('');
  return `
    <h1>${maskiere(KURS.titel)}</h1>
    <p class="einleitung">Programmieren lernen in deinem Tempo – ohne Vorkenntnisse und ohne Hardware.</p>
    <p><a class="knopf haupt" href="#/s/${weiter.id}">${g.fertig ? 'Weitermachen' : 'Loslegen'}: ${maskiere(weiter.titel)} →</a></p>
    <p class="start-abkuerzung">⏩ <strong>Ist es dir zu leicht?</strong> Dann überspring es: In jedem Kapitel kommst du oben auf der
    Seite direkt zur Zielaufgabe. Löst du sie ohne Musterlösung, sind die Schritte davor geschafft.</p>
    <div class="teilkarten">${karten}</div>
    <div class="board-start teil2">
      ${boardSchalter('Mit welchem Board arbeitest du in der Fortbildung?')}
      <p>BoardLab zeigt dir in Teil 2 genau dieses Board. Du kannst es jederzeit unter
      <a href="#/lernstand">Lernstand</a> ändern.</p>
    </div>`;
}

async function seiteSchritt(id) {
  const s = findeSchritt(id);
  if (!s) return { html: `<h1>Seite nicht gefunden</h1><p><a href="#/">Zur Startseite</a></p>` };
  const { zurueck, weiter } = nachbarn(id);
  const pfadTeil = s.teil.ohneTeil ? '' : `<span class="pfad-teil">${maskiere(s.teil.titel)}</span> › `;
  const kopf = `<nav class="pfad" aria-label="Pfad">${pfadTeil}${maskiere(s.kapitel.titel)}</nav>
    <h1><span aria-hidden="true">${TYP_ICON[s.typ]}</span> ${maskiere(s.titel)}${s.pflicht ? '' : ' <span class="etikett">Zusatz</span>'}</h1>`;

  let rumpf, nachher = null;
  if (s.teil.id === 'teil1' || s.teil.id === 'einstieg') pythonVorladen();   // Python steht bereit, wenn Aufgabe 1 kommt
  if (s.werkzeug === 'boardlab') python.beenden();   // BoardLab bringt sein eigenes Pyodide mit – nicht beide im Speicher
  if (s.typ === 'lektion') {
    // Pins des gewählten Boards überall außer in Teil 1 (auch der Abschluss zeigt Programme aus Teil 2)
    const text = await ladeText(s.id, s.teil.id === 'teil1' ? '' : stand.einstellungen.board);
    const zeit = text.minuten ? `<p class="lesezeit">⏱ ${text.minuten === 1 ? '1 Minute' : `${text.minuten} Minuten`} Lesezeit</p>` : '';
    rumpf = `${zeit}<div class="lektion">${text.html}</div>`;
  } else if ((s.typ === 'aufgabe' && (s.werkzeug === 'boardlab' || (s.werkzeug === 'kubix' && (s.kubix || s.datei)))) || s.typ === 'quiz') {
    rumpf = '<div id="aufgabe" class="aufgabe"></div>';
    const zeigen = s.typ === 'quiz' ? zeigeQuiz : s.werkzeug === 'boardlab' ? zeigeBoardlabAufgabe : zeigeKubixAufgabe;
    nachher = (wurzel) => zeigen(wurzel.querySelector('#aufgabe'), {
      schritt: s, stand, sichern,
      weiterUrl: weiter ? `#/s/${weiter.id}` : '#/lernstand',
      geaendert: () => {
        if (stand.schritte[s.id]?.erledigt) uhr.erfolg();
        zeichneNavigation(s.id);
        const k = document.getElementById('kapitel-rueckmeldung');
        if (k) k.innerHTML = kapitelRueckmeldung(s.kapitel, s);
      },
    });
  } else {
    rumpf = `<aside class="kasten kasten-info"><div class="kasten-titel">In Vorbereitung</div>
      <p>${s.typ === 'quiz' ? 'Die Verständnisfragen' : 'Diese Aufgabe'} werden in einer der nächsten Etappen freigeschaltet.</p></aside>`;
  }

  const erledigt = stand.schritte[s.id]?.erledigt;
  const gelesenKnopf = s.typ === 'lektion'
    ? `<button class="knopf haupt" data-aktion="gelesen" data-id="${s.id}">${erledigt ? '✓ Gelesen – weiter' : 'Gelesen – weiter'}</button>`
    : '';
  const fuss = `<div class="schrittfuss">
      ${zurueck ? `<a class="knopf" href="#/s/${zurueck.id}">← Zurück</a>` : '<span></span>'}
      ${gelesenKnopf || (weiter ? `<a class="knopf" href="#/s/${weiter.id}">Weiter →</a>` : '')}
    </div>`;
  return {
    html: kopf + abkuerzung(s) + rumpf + `<div id="kapitel-rueckmeldung">${kapitelRueckmeldung(s.kapitel, s)}</div>` + fuss,
    nachher,
    breit: s.typ === 'aufgabe',
    werkbank: s.typ === 'aufgabe' && s.werkzeug === 'boardlab',   // BoardLab bekommt die ganze Fensterbreite
    teil: s.teil.id,                                              // Teilfarbe der ganzen Seite
  };
}

/**
 * Abkürzung für alle, die es schon können: von jedem Schritt vor der Zielaufgabe (kurs.js: ziel) direkt dorthin.
 * Wer dort ankommt und hängt, findet den Weg zurück.
 */
function abkuerzung(s) {
  const { schritte, ziel: zielId } = s.kapitel;
  const ziel = schritte.findIndex((x) => x.id === zielId), hier = schritte.findIndex((x) => x.id === s.id);
  const offen = schritte.slice(0, Math.max(0, ziel)).filter((x) => x.pflicht !== false && !stand.schritte[x.id]?.erledigt);
  if (hier > ziel || !offen.length || stand.schritte[zielId]?.erledigt) return '';
  const link = (x) => `<a href="#/s/${x.id}">„${maskiere(x.titel)}“</a>`;
  if (hier === ziel) return `<p class="abkuerzung">Klappt es nicht auf Anhieb? Schritt für Schritt geht es bei ${link(offen[0])} los.</p>`;
  return `<p class="abkuerzung">⏩ Das kannst du schon? Dann direkt zu ${link(schritte[ziel])}. ${schritte[ziel].typ === 'quiz'
    ? 'Bestehst du das Quiz' : 'Löst du die Aufgabe ohne Musterlösung'}, sind die Schritte davor geschafft.</p>`;
}

/** Rückmeldung zum Kapitel, sobald alle Pflichtschritte geschafft sind, und zur Abkürzung bei der Zielaufgabe. */
function kapitelRueckmeldung(kapitel, schritt) {
  const b = F.bewerteKapitel(kapitel, stand);
  const weg = F.uebersprungen(kapitel, stand).size;
  if (schritt.id === kapitel.ziel && weg && b.status === 'begonnen')
    return `<aside class="kasten kasten-erfolg"><div class="kasten-titel">Abkürzung geschafft</div>
      <p>${weg === 1 ? 'Der offene Schritt davor gilt' : `Die ${weg} offenen Schritte davor gelten`} jetzt auch als geschafft.
      Nachholen kannst du sie jederzeit.</p></aside>`;
  const letzterPflicht = [...kapitel.schritte].reverse().find((x) => x.pflicht !== false);
  if (schritt.id !== letzterPflicht?.id && schritt.pflicht !== false) return '';
  if (b.status === 'erreicht' && kapitel.konzept)
    return `<aside class="kasten kasten-erfolg"><div class="kasten-titel">Kapitelziel erreicht</div>
      <p>Du hast „${maskiere(kapitel.konzept)}“ geübt und alle Pflichtschritte geschafft.</p></aside>`;
  if (b.status === 'ueben')
    return `<aside class="kasten kasten-tipp"><div class="kasten-titel">Noch etwas Übung?</div>
      <p>Du hast alles geschafft – an manchen Stellen aber mit Mühe:</p>
      <ul>${b.hinweise.map((h) => `<li>${maskiere(h)}</li>`).join('')}</ul>
      ${uebenEmpfehlung(b)}</aside>`;
  return '';
}

/** Was bei „Übung empfohlen“ hilft: die Zusatzaufgabe oder, wenn das Kapitel keine hat, Wiederholen und Quiz. */
function uebenEmpfehlung(b) {
  const links = (liste) => liste.map((z) => `<a href="#/s/${z.id}">${maskiere(z.titel)}</a>`).join(', ');
  if (b.empfohlen.length) return `<p>Eine Zusatzaufgabe hilft, das Gelernte zu festigen: ${links(b.empfohlen)}</p>`;
  return `<p>Schau dir noch einmal an: ${links(b.wiederholen)}. Bestehst du das Quiz danach noch einmal, ist das Kapitelziel erreicht.</p>`;
}

const textCache = new Map();
/** Lektionstext als HTML (mit den Pins des Boards, '' = unverändert) und die Lesezeit des sichtbaren Teils in Minuten. */
async function ladeText(id, board) {
  const schluessel = `${id}|${board}`;
  if (textCache.has(schluessel)) return textCache.get(schluessel);
  try {
    const antwort = await fetch(`inhalte/${lektionsDatei(id)}`, { cache: 'no-cache' });
    if (!antwort.ok) throw new Error(antwort.status);
    const quelle = fuerBoard(await antwort.text(), board);
    const html = markdown(quelle, { minUeberschrift: 2, begriffe: fuerBoard(await ladeBegriffe(), board) });
    const text = { html: await bilderFuerBoard(html, board), minuten: lesezeit(quelle) };
    textCache.set(schluessel, text);
    return text;
  } catch {
    return { html: `<aside class="kasten kasten-info"><div class="kasten-titel">In Vorbereitung</div>
      <p>Dieser Text wird gerade geschrieben.</p></aside>`, minuten: 0 };
  }
}

function seiteLernstand() {
  const dauer = D.ladeDauer();
  const zeit = (schritte) => D.dauerText(D.summeDauer(dauer, schritte.map((s) => s.id)));
  const kapitel = KURS.teile.map((teil) => {
    const zeilen = teil.kapitel.map((k) => {
      const b = F.bewerteKapitel(k, stand);
      const extra = b.status === 'ueben'
        ? `<ul>${b.hinweise.map((h) => `<li>${maskiere(h)}</li>`).join('')}</ul>${uebenEmpfehlung(b)}`
        : '';
      return `<tr class="status-${b.status}"><th scope="row"><a href="#/s/${k.schritte[0].id}">${maskiere(k.titel)}</a>
          ${k.konzept ? `<small>${maskiere(k.konzept)}</small>` : ''}</th>
        <td>${b.pflichtErledigt}/${b.pflichtGesamt}</td>
        <td class="zeit">${zeit(k.schritte)}</td>
        <td><span class="statusmarke">${STATUS_TEXT[b.status]}</span>${extra}</td></tr>`;
    }).join('');
    const t = F.teilFortschritt(teil, stand);
    const ueberschrift = teil.ohneTeil ? '' : `<h2 class="teil-ueberschrift ${teil.id}">${maskiere(teil.titel)}
        <span class="teil-stand" title="Pflichtschritte erledigt">${t.fertig}/${t.gesamt}</span>
        <span class="teil-stand" title="Zeit, in der du daran gearbeitet hast">⏱ ${zeit(teil.kapitel.flatMap((k) => k.schritte))}</span></h2>`;
    return `${ueberschrift}
      <table class="lernstand ${teil.ohneTeil ? 'ohne-teil' : teil.id}"><thead><tr><th>Kapitel</th><th>Schritte</th><th>Zeit</th><th>Einschätzung</th></tr></thead>
      <tbody>${zeilen}</tbody></table>`;
  }).join('');

  return `<h1>Dein Lernstand</h1>
    ${akkordeon('Was bedeuten die Einschätzungen?', `<p><strong>Ziel erreicht:</strong> Alle Pflichtschritte des Kapitels
    sind geschafft, einzeln oder über die Abkürzung zur Zielaufgabe.</p><p><strong>Übung empfohlen:</strong> Du hast viele Anläufe oder Tipps gebraucht, die Musterlösung vor dem
    Lösen angesehen, oder das Quiz ging im ersten Durchgang nicht gut aus. Dann hilft dir eine Zusatzaufgabe. Hat das Kapitel
    keine, wiederholst du Lektion und Aufgabe und bestehst das Quiz noch einmal.</p><p><strong>Zeit:</strong> Gezählt wird nur,
    solange du an einem Schritt arbeitest, Pausen nicht. Wie alles andere steht sie nur in diesem Browser.</p>`)}
    ${kapitel}
    <h2>Einstellungen</h2>
    ${boardSchalter('Welches Board möchtest du in Teil 2 verwenden?')}
    <h2>Sichern und übertragen</h2>
    <p>Dein Lernstand liegt nur in diesem Browser, bei den Websitedaten dieser Seite. Wenn du die Websitedaten
    löschst oder das Gerät wechselst, sichere ihn vorher als Datei. Safari löscht die Daten einer Seite, die du
    7 Tage lang nicht besucht hast – sichere deinen Lernstand dort vor längeren Pausen.</p>
    <div class="knopfreihe">
      <button class="knopf" data-aktion="export">⬇ Lernstand exportieren</button>
      <label class="knopf">⬆ Lernstand importieren <input type="file" accept=".json,application/json" data-aktion="import" hidden></label>
      <button class="knopf gefahr" data-aktion="loeschen">Lernstand löschen</button>
    </div>
    <h2>Den Kurs verbessern</h2>
    <p>Wenn du magst, hilf uns herauszufinden, wo der Kurs zu schwer oder zu lang ist: Speichere diese Datei und gib sie deiner
    Kursleitung. Das ist <strong>freiwillig</strong>. Von allein wird nichts übertragen.</p>
    <p>In der Datei steht je Schritt nur, ob er geschafft ist, wie viele Läufe und Tipps du gebraucht hast, ob du die
    Musterlösung angesehen hast, dein erstes Quiz-Ergebnis und die Zeit. Dein Name, deine Programme und das Datum stehen
    nicht darin.</p>
    <div class="knopfreihe"><button class="knopf" data-aktion="auswertung">⬇ Datei für die Auswertung speichern</button></div>`;
}

/** Impressum: Text in inhalte/seiten/impressum.md */
async function seiteImpressum() {
  let html;
  try {
    const antwort = await fetch('inhalte/seiten/impressum.md', { cache: 'no-cache' });
    if (!antwort.ok) throw new Error(antwort.status);
    html = markdown(await antwort.text(), { minUeberschrift: 2 });
  } catch {
    html = '<p>Das Impressum konnte nicht geladen werden. Lade die Seite bitte neu.</p>';
  }
  return `<h1>Impressum</h1><div class="lektion">${html}</div>`;
}

/** Aufklappbarer Kasten wie „> [!mehr]- Frage?“ in den Lektionen; inhalt ist HTML. */
const akkordeon = (frage, inhalt) =>
  `<details class="kasten kasten-mehr"><summary class="kasten-titel">${maskiere(frage)}</summary>${inhalt}</details>`;

function seiteDatenschutz() {
  return `<h1>Datenschutz</h1>
    <p><strong>Dein Lernstand und deine Programme bleiben auf deinem Gerät.</strong> Es gibt kein Konto, keine Cookies, kein
    Tracking und keine Inhalte von fremden Servern (keine Schriften, Skripte oder Videos von Dritten).</p>
    <p>Verantwortlich für diese Seite ist die im <a href="#/impressum">Impressum</a> genannte Stelle.</p>
    <aside class="kasten kasten-info"><div class="kasten-titel">Was der Webserver sieht</div>
      <p>Wie jeder Webserver kann er technisch bedingte Zugriffsdaten (z. B. deine IP-Adresse) protokollieren.
      Näheres regelt der Betreiber des Webspace.</p></aside>
    ${akkordeon('Was wird in meinem Browser gespeichert?', `<ul>
      <li><strong>Lernstand:</strong> steht ausschließlich im Speicher deines Browsers (localStorage), mit deinen Programmen
      und Schaltungen. Er wird nie übertragen; du kannst ihn unter <a href="#/lernstand">Lernstand</a> exportieren oder löschen.</li>
      <li><strong>Zeit je Schritt:</strong> wie lange du an einem Schritt gearbeitet hast (localStorage). Auch sie wird nie
      übertragen. „Lernstand löschen“ entfernt sie mit.</li>
      <li><strong>Passwort:</strong> wird nur in deinem Browser geprüft und nicht übertragen. Bis du den Tab schließt,
      merkt sich der Browser (sessionStorage), dass der Kurs freigeschaltet ist.</li>
      <li><strong>Anzeige von BoardLab:</strong> Zoom, Ton und Breite der Bereiche. „Lernstand löschen“ entfernt auch diese.</li>
    </ul>`)}
    ${akkordeon('Wo laufen meine Programme?', `<p>Vollständig in deinem Browser – dein Code verlässt das Gerät nicht. Das gilt auch
      für den Simulator BoardLab in Teil 2, der von diesem Server mit ausgeliefert wird.</p>`)}
    ${akkordeon('Wozu dient der Service Worker?', `<p>Damit Python im Browser laufen kann, richtet die Seite auf manchen Servern
      einen Service Worker ein: ein kleines Skript im Browser, das nur Sicherheits-Header ergänzt. Er speichert und sendet
      nichts über dich.</p>`)}`;
}

/** Passwortseite; nach dem Freischalten erscheint die ursprünglich aufgerufene Seite. */
function seiteZugang() {
  return {
    html: `<h1>${maskiere(KURS.titel)}</h1>
      <form class="zugang">
        <label for="passwort">Passwort</label>
        <input type="password" id="passwort" autocomplete="current-password" required aria-describedby="zugang-fehler">
        <p id="zugang-fehler" class="zugang-fehler" role="alert"></p>
        <button class="knopf haupt">Kurs starten</button>
      </form>
      <p class="zugang-fuss"><a href="#/datenschutz">Datenschutz</a> · <a href="#/impressum">Impressum</a></p>`,
    nachher(wurzel) {
      const feld = wurzel.querySelector('#passwort');
      const fehler = wurzel.querySelector('#zugang-fehler');
      const knopf = wurzel.querySelector('button');
      feld.focus();
      wurzel.querySelector('form').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        fehler.textContent = '';
        knopf.disabled = true;
        try {
          if (await schalteFrei(feld.value)) {
            zeige();
            return;
          }
          fehler.textContent = 'Das Passwort stimmt nicht. Versuche es noch einmal.';
          feld.select();
        } catch {
          fehler.textContent = 'Das Passwort kann hier nicht geprüft werden. Rufe die Seite über https:// auf.';
        }
        knopf.disabled = false;
      });
    },
  };
}

// --- Ablauf -----------------------------------------------------------------------------------

let aufraeumen = null;
let zeigeNr = 0;

async function zeige() {
  const nr = ++zeigeNr;
  const hash = location.hash || '#/';
  const m = /^#\/s\/([\w-]+)$/.exec(hash);
  const aktuelleId = m ? m[1] : null;
  const gesperrt = !istFreigeschaltet() && !['#/datenschutz', '#/impressum'].includes(hash);   // beide bleiben ohne Passwort lesbar
  let seite;
  if (gesperrt) seite = seiteZugang();
  else if (m) seite = await seiteSchritt(m[1]);
  else if (hash === '#/befehle') seite = await seiteBefehle();
  else if (hash === '#/lernstand') seite = { html: seiteLernstand() };
  else if (hash === '#/datenschutz') seite = { html: seiteDatenschutz() };
  else if (hash === '#/impressum') seite = { html: await seiteImpressum() };
  else seite = { html: seiteStart() };
  if (nr !== zeigeNr) return;           // inzwischen wurde schon weiter navigiert
  if (aufraeumen) {
    aufraeumen();
    aufraeumen = null;
  }
  uhr.beginne(null);                    // schreibt die Zeit am bisherigen Schritt
  $('#inhalt').innerHTML = seite.html;
  $('#inhalt').classList.toggle('breit', !!seite.breit);
  document.body.classList.toggle('werkbank', !!seite.werkbank);
  for (const teil of KURS.teile) document.body.classList.toggle(teil.id, seite.teil === teil.id);
  document.body.classList.toggle('gesperrt', !istFreigeschaltet());
  zeichneNavigation(aktuelleId);
  document.body.classList.remove('nav-offen');
  const titel = $('#inhalt h1')?.textContent.trim();
  document.title = titel && hash !== '#/' && !gesperrt ? `${titel} – Lernumgebung` : 'Lernumgebung MicroPython';
  $('#inhalt').focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (m && !gesperrt && findeSchritt(m[1])) {
    uhr.beginne(m[1], !stand.schritte[m[1]]?.erledigt);
    if (document.hidden) uhr.pause();
  }
  if (seite.nachher) {
    try {
      const weg = await seite.nachher($('#inhalt'));
      if (nr === zeigeNr) {
        aufraeumen = weg;
        const boardlab = $('#inhalt iframe');            // Eingaben in BoardLab kommen hier sonst nicht an
        if (boardlab) {
          D.beobachteEingaben(uhr, boardlab.contentWindow);
          boardlab.addEventListener('load', () => D.beobachteEingaben(uhr, boardlab.contentWindow));
        }
      } else weg?.();
    } catch (e) {
      meldung(`Die Seite konnte nicht vollständig aufgebaut werden: ${e.message}`, 'achtung');
    }
  }
}

function datumHeute() {
  return new Date().toISOString().slice(0, 10);
}

function speichereDatei(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-aktion]');
  if (!el) return;
  const aktion = el.dataset.aktion;
  if (aktion === 'gelesen') {
    F.markiereGelesen(stand, el.dataset.id);
    uhr.erfolg();
    sichern();
    const { weiter } = nachbarn(el.dataset.id);
    location.hash = weiter ? `#/s/${weiter.id}` : '#/lernstand';
    if (!weiter) zeige();
  } else if (aktion === 'export') {
    speichereDatei(`lernstand-${datumHeute()}.json`, F.alsDatei(stand, D.ladeDauer()));
  } else if (aktion === 'auswertung') {
    // Zufälliger Name, damit sich die Dateien einer Gruppe in einem Ordner sammeln lassen
    speichereDatei(`auswertung-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}.json`, F.alsAuswertung(stand, D.ladeDauer()));
  } else if (aktion === 'loeschen') {
    if (confirm('Den gesamten Lernstand in diesem Browser löschen? Das lässt sich nicht rückgängig machen.')) {
      F.loesche();
      D.loescheDauer();
      stand = F.leererStand();
      zeige();
      meldung('Der Lernstand wurde gelöscht.');
    }
  } else if (aktion === 'menue') {
    document.body.classList.toggle('nav-offen');
  } else if (aktion === 'board-umschalten') {
    const anderes = el.closest('.schalter').querySelector('input:not(:checked)');
    anderes.checked = true;
    anderes.dispatchEvent(new Event('change', { bubbles: true }));
    anderes.focus();
  }
});

document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.dataset?.aktion === 'import' && el.files?.[0]) {
    try {
      const roh = JSON.parse(await el.files[0].text());
      const neu = F.normalisiere(roh);
      if (!confirm('Den aktuellen Lernstand durch den aus der Datei ersetzen?')) return;
      stand = neu;
      D.speichereDauer(D.normalisiereDauer(roh.dauer));
      sichern();
      zeige();
      meldung('Der Lernstand wurde eingelesen.', 'erfolg');
    } catch (e) {
      meldung(e instanceof SyntaxError ? 'Die Datei ist beschädigt oder keine Lernstand-Datei.' : e.message, 'achtung');
    } finally {
      el.value = '';
    }
  } else if (el.name === 'board') {
    stand.einstellungen.board = el.value;
    sichern();
  }
});

// Änderungen aus einem anderen Tab übernehmen
window.addEventListener('storage', (ev) => {
  if (ev.key === F.SPEICHER_SCHLUESSEL) {
    stand = F.lade();
    // Kubis Befehle sind oft neben einer Aufgabe offen: nur die Navigation auffrischen, nicht nach oben springen
    if (location.hash === '#/befehle') zeichneNavigation(null);
    else zeige();
  }
});

// Zeit je Schritt (dauer.js): zählt nur, solange der Tab zu sehen ist
D.beobachteEingaben(uhr, window);
document.addEventListener('visibilitychange', () => (document.hidden ? uhr.pause() : uhr.weiter()));
window.addEventListener('pagehide', () => uhr.pause());
window.addEventListener('pageshow', () => uhr.weiter());

window.addEventListener('hashchange', zeige);
// „Zum Inhalt springen“: Fokus auf <main>, ohne die Adresse zu ändern (#inhalt würde sonst als Seite gelesen)
document.querySelector('a.vh-fokus')?.addEventListener('click', (ev) => {
  ev.preventDefault();
  $('#inhalt').focus();
});
richteBegriffeEin();
zeige();
