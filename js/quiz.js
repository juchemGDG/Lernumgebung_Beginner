// Verständnisfragen („Kurz überprüft“). Inhalt: inhalte/<schritt-id>.json
//
// {"fragen": [
//   {"art": "auswahl", "frage": "Markdown", "code": "optional", "antworten": ["…", "…"], "richtig": 1,
//    "erklaerung": "Markdown"},
//   {"art": "ordnen", "frage": "Markdown", "zeilen": ["Zeile in richtiger Reihenfolge", …],
//    "alternativen": [["dieselben Zeilen in einer anderen, auch richtigen Reihenfolge", …]],   (optional)
//    "erklaerung": "…"}
// ]}
//
// Ordnen: Zeilen ziehen (Maus, Finger oder Stift am Griff) oder mit ↑/↓ verschieben (Tastatur).
// Zeilen mit gleichem Text sind ohnehin austauschbar; „alternativen“ nur für echte andere Lösungen.
//
// Bestanden ab F.QUIZ_GRENZE; für die Einschätzung zählt nur der erste Durchgang.

import { markdown, inline, maskiere } from './markdown.js';
import { ladeBegriffe } from './begriffe.js';
import { highlight } from './editor/highlight.js';
import { fuerBoard } from './pins.js';
import * as F from './fortschritt.js';

/** Fester Zufall: dieselbe Frage wird immer gleich gemischt (aber nie in der richtigen Reihenfolge). */
export function mische(anzahl, saat = 'quiz') {
  let h = 2166136261;
  for (const c of saat) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const zufall = () => ((h = Math.imul(h ^ (h >>> 13), 1597334677) >>> 0) / 4294967296);
  const folge = [...Array(anzahl).keys()];
  for (let i = folge.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [folge[i], folge[j]] = [folge[j], folge[i]];
  }
  if (anzahl > 1 && folge.every((x, i) => x === i)) folge.push(folge.shift());
  return folge;
}

/** Ist eine Antwort richtig? auswahl: Index; ordnen: Folge der ursprünglichen Zeilennummern. */
export function istRichtig(frage, antwort) {
  if (frage.art === 'auswahl') return antwort === frage.richtig;
  if (frage.art === 'ordnen') {
    if (!Array.isArray(antwort) || antwort.length !== frage.zeilen.length) return false;
    // Zeilen mit gleichem Text sind austauschbar – verglichen wird der Text
    const text = antwort.map((k) => frage.zeilen[k]);
    return [frage.zeilen, ...(frage.alternativen ?? [])]
      .some((folge) => folge.length === text.length && folge.every((z, i) => z === text[i]));
  }
  return false;
}

/** Startreihenfolge einer Ordnen-Frage: fest gemischt und nie schon eine richtige Lösung. */
export function startFolge(frage, saat) {
  const folge = mische(frage.zeilen.length, saat);
  for (let n = 0; n < folge.length && istRichtig(frage, folge); n++) folge.push(folge.shift());
  return folge;
}

export function werteAus(fragen, antworten) {
  const ergebnisse = fragen.map((f, i) => istRichtig(f, antworten[i]));
  return { ergebnisse, richtig: ergebnisse.filter(Boolean).length, gesamt: fragen.length };
}

// --- Oberfläche -------------------------------------------------------------------------------

export async function zeigeQuiz(wurzel, kontext) {
  const { schritt, stand } = kontext;
  const antwort = await fetch(`inhalte/${schritt.id}.json`);
  if (!antwort.ok) {
    wurzel.innerHTML = `<aside class="kasten kasten-info"><div class="kasten-titel">In Vorbereitung</div>
      <p>Die Fragen zu diesem Kapitel werden gerade geschrieben.</p></aside>`;
    return () => {};
  }
  const daten = await antwort.json();
  const imTeil2 = schritt.teil?.id === 'teil2';
  const { fragen } = imTeil2 ? fuerBoard(daten, stand.einstellungen.board) : daten;
  // Erklärungen in Fragen und Rückmeldungen, nicht in den Antworten
  const begriffe = imTeil2 ? fuerBoard(await ladeBegriffe(), stand.einstellungen.board) : await ladeBegriffe();
  let reihenfolgen;

  const aufbauen = () => {
    reihenfolgen = fragen.map((f, i) => (f.art === 'ordnen' ? startFolge(f, `${schritt.id}-${i}`) : null));
    const schon = stand.schritte[schritt.id]?.erledigt;
    wurzel.innerHTML = `
      <p class="quiz-einleitung">${fragen.length} kurze Fragen zu diesem Kapitel. Beantworte alle und klicke dann
        auf „Auswerten“. ${schon ? '<strong>Du hast dieses Quiz schon bestanden</strong> – du kannst es gern wiederholen.' : ''}</p>
      <form class="quiz" novalidate>
        ${fragen.map((f, i) => frageHtml(f, i, reihenfolgen[i], begriffe)).join('')}
        <div class="knopfreihe"><button class="knopf haupt" type="submit">Auswerten</button></div>
      </form>
      <div class="quiz-ergebnis" aria-live="polite"></div>`;
  };
  aufbauen();

  const lies = () => fragen.map((f, i) => {
    const feld = wurzel.querySelector(`.frage[data-i="${i}"]`);
    if (f.art === 'auswahl') {
      const x = feld.querySelector('input:checked');
      return x ? Number(x.value) : null;
    }
    return [...feld.querySelectorAll('.ordnen li')].map((li) => Number(li.dataset.z));
  });

  const auswerten = () => {
    const antworten = lies();
    const fehlt = antworten.findIndex((a) => a === null);
    if (fehlt >= 0) {
      wurzel.querySelector('.quiz-ergebnis').innerHTML =
        `<aside class="kasten kasten-tipp"><p>Frage ${fehlt + 1} ist noch nicht beantwortet.</p></aside>`;
      wurzel.querySelector(`.frage[data-i="${fehlt}"]`).scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const { ergebnisse, richtig, gesamt } = werteAus(fragen, antworten);
    const ersterDurchgang = stand.schritte[schritt.id]?.ersterQuizAnteil == null;
    F.vermerkeQuiz(stand, schritt.id, richtig, gesamt);
    kontext.sichern();

    fragen.forEach((f, i) => {
      const feld = wurzel.querySelector(`.frage[data-i="${i}"]`);
      feld.classList.add(ergebnisse[i] ? 'richtig' : 'falsch');
      feld.querySelectorAll('input, button:not(.begriff-wort)').forEach((el) => (el.disabled = true));
      if (f.art === 'auswahl')
        feld.querySelector(`.antwort[data-k="${f.richtig}"]`)?.classList.add('loesung');
      const r = feld.querySelector('.frage-rueck');
      r.hidden = false;
      const loesung = f.art === 'ordnen' && !ergebnisse[i]
        ? `<p>${f.alternativen?.length ? 'Eine richtige Reihenfolge' : 'Richtige Reihenfolge'}:</p>
           <pre class="code syntax"><code>${highlight(f.zeilen.join('\n'))}</code></pre>` : '';
      r.innerHTML = `<p class="urteil">${ergebnisse[i] ? '✓ Richtig.' : '✗ Leider nicht richtig.'}</p>
        ${loesung}${f.erklaerung ? markdown(f.erklaerung, { begriffe }) : ''}`;
    });
    wurzel.querySelector('form.quiz button[type="submit"]').hidden = true;

    const bestanden = richtig / gesamt >= F.QUIZ_GRENZE;
    const weiter = kontext.weiterUrl ? `<a class="knopf haupt" href="${kontext.weiterUrl}">Weiter →</a>` : '';
    wurzel.querySelector('.quiz-ergebnis').innerHTML = bestanden
      ? `<aside class="kasten kasten-erfolg"><div class="kasten-titel">${richtig} von ${gesamt} richtig – gut gemacht!</div>
          <p>${richtig < gesamt ? 'Lies dir die Erklärung zu der falschen Antwort noch einmal durch.' : 'Du hast das Wichtigste verstanden.'}</p>
          <div class="knopfreihe">${weiter}<button class="knopf" data-q="nochmal">Noch einmal</button></div></aside>`
      : `<aside class="kasten kasten-tipp"><div class="kasten-titel">${richtig} von ${gesamt} richtig</div>
          <p>Lies dir die Erklärungen oben durch – ${ersterDurchgang ? 'vielleicht auch noch einmal die Lektion dieses Kapitels' : 'dann klappt es bestimmt'} –
          und versuche es dann noch einmal. Bestanden ist das Quiz ab ${Math.ceil(F.QUIZ_GRENZE * gesamt)} richtigen Antworten.</p>
          <div class="knopfreihe"><button class="knopf haupt" data-q="nochmal">Noch einmal</button></div></aside>`;
    wurzel.querySelector('.quiz-ergebnis').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    kontext.geaendert();
  };

  const beiSenden = (ev) => {
    if (!ev.target.matches('form.quiz')) return;
    ev.preventDefault();
    auswerten();
  };
  const beiKlick = (ev) => {
    const knopf = ev.target.closest('[data-q]');
    if (!knopf) return;
    if (knopf.dataset.q === 'nochmal') {
      aufbauen();
      wurzel.scrollIntoView({ behavior: 'smooth' });
    } else if (knopf.dataset.q === 'hoch' || knopf.dataset.q === 'runter') {
      const li = knopf.closest('li');
      const ziel = knopf.dataset.q === 'hoch' ? li.previousElementSibling : li.nextElementSibling;
      if (!ziel) return;
      if (knopf.dataset.q === 'hoch') ziel.before(li);
      else ziel.after(li);
      knopf.focus();
    }
  };
  // Ziehen: die gezogene Zeile folgt dem Zeiger, die Nachbarn rücken nach, sobald ihre Mitte überquert wird.
  // Mit der Maus greift man die ganze Zeile, mit Finger oder Stift nur den Griff – sonst ließe sich die Seite
  // dort nicht mehr scrollen. ↑/↓ bleiben für die Tastatur.
  let zug = null;
  const beiDruck = (ev) => {
    const li = ev.target.closest('.ordnen li');
    if (zug || !li || ev.button !== 0 || ev.target.closest('button')) return;
    if (li.closest('.frage').matches('.richtig, .falsch')) return;
    if (ev.pointerType !== 'mouse' && !ev.target.closest('.ordnen-griff')) return;
    ev.preventDefault();                      // keine Textauswahl beim Ziehen
    zug = { li, liste: li.parentElement, id: ev.pointerId, startY: ev.clientY,
      griff: ev.clientY - li.getBoundingClientRect().top, aktiv: false };
    window.addEventListener('pointermove', beiZiehen);
    window.addEventListener('pointerup', beiLoslassen);
    window.addEventListener('pointercancel', beiLoslassen);
  };
  const beiZiehen = (ev) => {
    if (!zug || ev.pointerId !== zug.id) return;
    const { li, liste } = zug;
    if (!zug.aktiv) {
      if (Math.abs(ev.clientY - zug.startY) < 4) return;   // nur ein Klick
      zug.aktiv = true;
      li.classList.add('zieht');
      liste.classList.add('beim-ziehen');
    }
    ev.preventDefault();
    // Lage in der Liste (offsetTop ist ohne transform, .ordnen ist position: relative)
    const oben = Math.min(Math.max(ev.clientY - liste.getBoundingClientRect().top - zug.griff, 0),
      liste.clientHeight - li.offsetHeight);
    // ≥/≤: am Rand der Liste kommt die Mitte genau auf die Mitte der ersten/letzten Zeile, nicht darüber hinaus
    const mitte = oben + li.offsetHeight / 2;
    let n;
    while ((n = li.nextElementSibling) && mitte >= n.offsetTop + n.offsetHeight / 2) rueckeNach(n, () => li.before(n));
    while ((n = li.previousElementSibling) && mitte <= n.offsetTop + n.offsetHeight / 2) rueckeNach(n, () => li.after(n));
    li.style.transform = `translateY(${oben - li.offsetTop}px)`;
  };
  const beiLoslassen = (ev) => {
    if (!zug || ev.pointerId !== zug.id) return;
    const { li, liste } = zug;
    zug = null;
    window.removeEventListener('pointermove', beiZiehen);
    window.removeEventListener('pointerup', beiLoslassen);
    window.removeEventListener('pointercancel', beiLoslassen);
    li.classList.remove('zieht');            // gleitet per CSS-Übergang an ihren Platz
    li.style.transform = '';
    liste.classList.remove('beim-ziehen');
  };
  wurzel.addEventListener('submit', beiSenden);
  wurzel.addEventListener('click', beiKlick);
  wurzel.addEventListener('pointerdown', beiDruck);
  return () => {
    wurzel.removeEventListener('submit', beiSenden);
    wurzel.removeEventListener('click', beiKlick);
    wurzel.removeEventListener('pointerdown', beiDruck);
    window.removeEventListener('pointermove', beiZiehen);
    window.removeEventListener('pointerup', beiLoslassen);
    window.removeEventListener('pointercancel', beiLoslassen);
  };
}

/** Nachbarzeile umstellen und von ihrem alten Platz aus hingleiten lassen (FLIP). */
function rueckeNach(el, umstellen) {
  const vorher = el.offsetTop;
  umstellen();
  el.style.transition = 'none';
  el.style.transform = `translateY(${vorher - el.offsetTop}px)`;
  void el.offsetWidth;                       // Startlage übernehmen, dann per CSS-Übergang zurück auf 0
  el.style.transition = '';
  el.style.transform = '';
}

function frageHtml(f, i, reihenfolge, begriffe) {
  const code = f.code ? `<pre class="code syntax"><code>${highlight(f.code.trimEnd())}</code></pre>` : '';
  let antworten = '';
  if (f.art === 'auswahl') {
    antworten = `<div class="antworten">${f.antworten.map((a, k) => `
      <label class="antwort" data-k="${k}"><input type="radio" name="f${i}" value="${k}"> <span>${inline(a)}</span></label>`).join('')}</div>`;
  } else if (f.art === 'ordnen') {
    antworten = `<p class="ordnen-hinweis">Zieh die Zeilen an ihren Platz – oder verschieb sie mit ↑ und ↓.</p>
      <ol class="ordnen">${reihenfolge.map((z) => `
      <li data-z="${z}"><span class="ordnen-griff" aria-hidden="true">⠿</span><code class="syntax">${highlight(f.zeilen[z]) || '&nbsp;'}</code>
        <span class="ordnen-knoepfe">
          <button type="button" class="knopf klein" data-q="hoch" aria-label="Zeile „${maskiere(f.zeilen[z].trim())}“ nach oben">↑</button>
          <button type="button" class="knopf klein" data-q="runter" aria-label="Zeile „${maskiere(f.zeilen[z].trim())}“ nach unten">↓</button>
        </span></li>`).join('')}</ol>`;
  }
  return `<fieldset class="frage" data-i="${i}">
      <legend>Frage ${i + 1}</legend>
      <div class="frage-text">${markdown(f.frage, { begriffe })}</div>${code}${antworten}
      <div class="frage-rueck" hidden></div>
    </fieldset>`;
}
