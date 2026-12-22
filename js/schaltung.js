// Auswertung einer BoardLab-Schaltung für die Aufgaben in Teil 2 (rein, ohne DOM – geprüft in test/).
//
// Eingabe ist der Zustand, den BoardLab im Lernmodus meldet (siehe lernmodus.js in BoardLab):
//   { bauteile:[{id,typ,farbe?,wert?}], netze:[["D1:A","R1:2"],…], leds:{D1:{hell,zuviel}},
//     pins:{15:{modus,wert,pwm}}, warnungen:[{stufe,text}], lauf:{laeuft,nr,ende,fehler},
//     verlauf:[{t,an:[…]}], code }
// BoardLab simuliert; hier wird nur entschieden, ob die Aufgabe erfüllt ist, und ein Hinweis formuliert.

import { PICO_PIN } from './pins.js';

export const HELL = 0.25;          // ab hier „leuchtet“
export const MIN_PHASE_MS = 40;    // kürzere Zwischenzustände (zwei Befehle direkt nacheinander) zählen nicht

const FARBE = { red: 'rot', yellow: 'gelb', green: 'grün', blue: 'blau', white: 'weiß' };

/** Fußgängerampel (b5b): Rollen über die Pins aus dem Auftrag (ESP32-Nummern, für den Pico übersetzt). */
const FUSS_ROLLEN = [
  { gpio: 25, rolle: 'autoRot', farbe: 'red', name: 'rote LED der Autos' },
  { gpio: 26, rolle: 'autoGelb', farbe: 'yellow', name: 'gelbe LED der Autos' },
  { gpio: 27, rolle: 'autoGruen', farbe: 'green', name: 'grüne LED der Autos' },
  { gpio: 19, rolle: 'fussRot', farbe: 'red', name: 'rote LED der Fußgänger' },
  { gpio: 23, rolle: 'fussGruen', farbe: 'green', name: 'grüne LED der Fußgänger' },
];
const rollenGpio = (r, board) => (board === 'pico2w' ? PICO_PIN[r.gpio] : r.gpio);

/** „B:GPIO15“ → „GPIO15“, „B:GND2“ → „GND“, „B:VBUS“ → „5V“ */
export function pinName(key) {
  const p = key.replace(/^B:/, '');
  if (/^GND\d*$/.test(p)) return 'GND';
  if (['VIN', 'VBUS', 'VSYS'].includes(p)) return '5V';
  return p;
}
const gpioNr = (pin) => (pin && /^GPIO\d+$/.test(pin) ? Number(pin.slice(4)) : null);
/** Wie der Pin auf dem gewählten Board beschriftet ist (Pico: GP15). */
export function pinText(pin, board = 'esp32') {
  const n = gpioNr(pin);
  return n == null ? pin : (board === 'pico2w' ? 'GP' : 'GPIO') + n;
}

/** Für jede LED: woran Anode und Kathode hängen (direkt oder über einen Widerstand). */
export function analysiere(z) {
  const netzVon = new Map();
  (z.netze || []).forEach((g, i) => g.forEach((k) => netzVon.set(k, i)));
  const pinsIn = (i) => (i == null ? [] : z.netze[i].filter((k) => k.startsWith('B:')).map(pinName));
  const widerstaende = (z.bauteile || []).filter((b) => b.typ === 'resistor');
  const bestePin = (pins) => (pins.includes('GND') ? 'GND' : pins.find((p) => gpioNr(p) != null) || pins[0] || null);

  const seite = (term) => {
    const i = netzVon.get(term);
    const direkt = pinsIn(i);
    if (direkt.length) return { pin: bestePin(direkt), pins: direkt, widerstand: null };
    if (i == null) return { pin: null, pins: [], widerstand: null };
    for (const r of widerstaende) {
      for (const [a, b] of [['1', '2'], ['2', '1']]) {
        if (netzVon.get(`${r.id}:${a}`) !== i) continue;
        const weiter = pinsIn(netzVon.get(`${r.id}:${b}`));
        if (weiter.length) return { pin: bestePin(weiter), pins: weiter, widerstand: r };
      }
    }
    const angeschlossenR = widerstaende.find((r) => netzVon.get(`${r.id}:1`) === i || netzVon.get(`${r.id}:2`) === i);
    return { pin: null, pins: [], widerstand: angeschlossenR || null, offenAmWiderstand: !!angeschlossenR };
  };

  return (z.bauteile || []).filter((b) => b.typ === 'led').map((b) => {
    const anode = seite(`${b.id}:A`), kathode = seite(`${b.id}:K`);
    const nA = netzVon.get(`${b.id}:A`), nK = netzVon.get(`${b.id}:K`);
    const versorgt = (p) => p === '3V3' || gpioNr(p) != null || p === '5V';
    let art = 'offen';
    if (nA != null && nA === nK) art = 'kurz';
    else if (versorgt(anode.pin) && kathode.pin === 'GND') art = gpioNr(anode.pin) != null ? 'gpio' : anode.pin === '3V3' ? '3v3' : '5v';
    else if (anode.pin === 'GND' && versorgt(kathode.pin)) art = 'verkehrt';
    const l = z.leds?.[b.id] || {};
    return {
      id: b.id, farbe: b.farbe || 'red', hell: l.hell || 0, zuviel: !!l.zuviel, art,
      anode, kathode, gpio: art === 'gpio' ? gpioNr(anode.pin) : null,
      mitWiderstand: !!(anode.widerstand || kathode.widerstand) && art !== 'offen',
    };
  });
}

/** Verlauf in Phasen: zu kurze Zwischenzustände entfernen, gleiche Nachbarn zusammenfassen. */
export function phasen(verlauf, minMs = MIN_PHASE_MS) {
  const v = verlauf || [];
  const lang = v.filter((e, i) => i === v.length - 1 || v[i + 1].t - e.t >= minMs);
  const out = [];
  for (const e of lang) {
    const key = e.an.join(',');
    if (out.length && out[out.length - 1].key === key) continue;
    out.push({ t: e.t, an: e.an, key });
  }
  return out;
}

/**
 * Abgeschlossene An- und Aus-Phasen einer LED mit Dauer in Sekunden. Die Aus-Phase vor dem ersten Einschalten
 * und die laufende letzte Phase zählen nicht.
 */
export function zeiten(ph, id) {
  const out = [];
  for (let i = 0; i + 1 < ph.length; i++) {
    const an = ph[i].an.includes(id);
    if (!out.length && !an) continue;
    const dauer = (ph[i + 1].t - ph[i].t) / 1000;
    const letzte = out[out.length - 1];
    if (letzte && letzte.an === an) letzte.dauer += dauer; else out.push({ an, dauer });
  }
  return out;
}
const sek = (s) => `${s.toFixed(1).replace('.', ',')} s`;

/** Hinweis zur Verdrahtung einer einzelnen LED (oder null, wenn sie richtig an Pin/GND hängt). */
function verdrahtungsHinweis(l, board, ziel) {
  const name = `Die LED ${l.id}`;
  if (l.zuviel) return `${name} bekommt viel zu viel Strom. Es fehlt ein Schutzwiderstand (220 Ω) in Reihe zur LED.`;
  if (l.art === 'kurz') return `${name} ist überbrückt: Beide Beine stecken in derselben Fünferreihe des Steckbretts oder hängen am selben Draht. Stecke die Beine in zwei verschiedene Fünferreihen.`;
  if (l.art === 'verkehrt') return `${name} steckt falsch herum. Das lange Bein (Anode, +) gehört zur Seite des ${ziel === '3v3' ? '3V3-Anschlusses' : 'GPIO-Pins'}, das kurze Bein (Kathode, −) zu GND.`;
  if (l.art === 'offen') {
    if (!l.anode.pin && !l.kathode.pin) return `${name} ist noch nicht angeschlossen. Verbinde ein Bein über den Widerstand mit dem ${ziel === '3v3' ? '3V3-Anschluss' : 'GPIO-Pin'} und das andere mit GND.`;
    if (l.kathode.pin !== 'GND' && l.anode.pin !== 'GND') return `Der Stromkreis von ${l.id} ist nicht geschlossen: Das kurze Bein (Kathode) muss mit GND verbunden sein.`;
    return `Der Stromkreis von ${l.id} ist nicht geschlossen: Das lange Bein (Anode) muss über den Widerstand mit dem ${ziel === '3v3' ? '3V3-Anschluss' : 'GPIO-Pin'} verbunden sein.`;
  }
  if (ziel === '3v3' && l.art === 'gpio') return `${name} hängt an ${pinText(l.anode.pin, board)}. Ein GPIO ist ohne Programm aus – für diese Aufgabe gehört das lange Bein (über den Widerstand) an 3V3.`;
  if (ziel === 'gpio' && (l.art === '3v3' || l.art === '5v')) return `${name} hängt an ${l.anode.pin} und leuchtet damit immer – das Programm kann sie so nicht schalten. Schließe sie (über den Widerstand) an einen GPIO-Pin an, z. B. ${board === 'pico2w' ? 'GP16' : 'GPIO25'}.`;
  if (!l.mitWiderstand) return `${name} hat keinen Schutzwiderstand. Ohne Widerstand fließt zu viel Strom – setze einen 220-Ω-Widerstand in Reihe zur LED.`;
  return null;
}

const ok = () => ({ geloest: true, hinweis: null });
const nein = (hinweis) => ({ geloest: false, hinweis });

/**
 * Prüft den Zustand gegen eine Aufgabe.
 * pruefung: { art: 'leuchtet'|'schalten'|'blinken'|'lauflicht'|'ampel'|'fussgaenger', ... }
 * Ergebnis: { geloest, hinweis }
 */
export function pruefe(pruefung, z, board = 'esp32') {
  const leds = analysiere(z);
  const art = pruefung.art;
  const brauche = { leuchtet: 1, schalten: 1, blinken: 1, schneller: 1, lauflicht: 3, ampel: 3, fussgaenger: 5 }[art] || 1;
  const ziel = art === 'leuchtet' ? '3v3' : 'gpio';
  const fehlerText = z.lauf?.fehler?.trim();

  if (leds.length < brauche) {
    const fehlt = brauche - leds.length;
    return nein(leds.length === 0
      ? `Zieh ${brauche === 1 ? 'eine LED' : `${brauche} LEDs`} und ${brauche === 1 ? 'einen Widerstand' : 'je einen Widerstand'} aus der Bauteilleiste links auf die Zeichenfläche.`
      : `Es ${fehlt === 1 ? 'fehlt noch eine LED' : `fehlen noch ${fehlt} LEDs`} (mit Schutzwiderstand) – die Aufgabe braucht ${brauche}.`);
  }
  for (const l of leds) {
    const h = verdrahtungsHinweis(l, board, ziel);
    if (h) return nein(h);
  }
  const kurz = (z.warnungen || []).find((w) => w.stufe === 'err');
  if (kurz) return nein(`BoardLab meldet ein Problem: ${kurz.text}`);

  if (art === 'leuchtet') {
    return leds[0].hell >= HELL ? ok() : nein('Die Schaltung sieht richtig aus, aber die LED leuchtet nicht. Prüfe, ob alle Drähte wirklich an den Anschlüssen enden.');
  }

  // ab hier: LEDs an GPIOs, gesteuert vom Programm
  const pins = leds.map((l) => l.gpio);
  if (new Set(pins).size < pins.length) return nein('Zwei LEDs hängen am selben GPIO-Pin. Jede LED braucht ihren eigenen Pin, damit das Programm sie einzeln schalten kann.');
  if (!z.lauf?.nr) return nein(`Die Schaltung ist richtig aufgebaut${leds.length === 1 ? ` (LED an ${pinText(leds[0].anode.pin, board)})` : ''}. Schreibe jetzt das Programm und klicke auf ▶ Start.`);
  if (fehlerText && !z.lauf.laeuft) return nein('Dein Programm wurde mit einem Fehler beendet – die Meldung steht unten in der Ausgabe von BoardLab (mit Zeilennummer).');
  const ph = phasen(z.verlauf);
  const ausgaenge = Object.entries(z.pins || {}).filter(([, p]) => p.modus === 'ausgang').map(([g]) => Number(g));
  const ohnePin = leds.filter((l) => !ausgaenge.includes(l.gpio));
  if (ohnePin.length && !ph.some((p) => p.an.length)) {   // hat das Programm schon LEDs geschaltet, zählt der Verlauf
    const l = ohnePin[0], andere = ausgaenge.filter((g) => !pins.includes(g) && g < 40);
    return nein(andere.length
      ? `Dein Programm schaltet ${pinText('GPIO' + andere[0], board)}, die LED ${l.id} hängt aber an ${pinText(l.anode.pin, board)}. Die Zahl in Pin(…) muss zum Anschluss passen.`
      : `Die LED ${l.id} hängt an ${pinText(l.anode.pin, board)}, aber dein Programm richtet diesen Pin nicht als Ausgang ein: Pin(${l.gpio}, Pin.OUT).`);
  }

  const anPhasen = (id) => ph.filter((p, i) => p.an.includes(id) && !(i > 0 && ph[i - 1].an.includes(id))).length;

  if (art === 'schalten') {
    if (leds[0].hell >= HELL) return ok();
    return nein(`${pinText(leds[0].anode.pin, board)} ist als Ausgang eingerichtet, aber noch aus. Schalte ihn ein: led.on() oder led.value(1).`);
  }

  if (art === 'blinken') {
    const n = anPhasen(leds[0].id);
    const mindestens = pruefung.mindestens || 3;
    if (pruefung.an || pruefung.aus) {   // Zeiten in Sekunden [min, max], geprüft an jeder abgeschlossenen Phase
      const [anMin, anMax] = pruefung.an || [0, Infinity], [ausMin, ausMax] = pruefung.aus || [0, Infinity];
      const zt = zeiten(ph, leds[0].id);
      const an = zt.find((p) => p.an && (p.dauer < anMin || p.dauer > anMax));
      if (an) return nein(an.dauer > anMax
        ? `Die LED leuchtet ${sek(an.dauer)} lang. Ein Blitz ist kurz: höchstens ${sek(anMax)}, zum Beispiel sleep(0.1).`
        : `Die LED leuchtet nur ${sek(an.dauer)} – das sieht man kaum. Lass sie etwas länger an.`);
      const aus = zt.find((p) => !p.an && (p.dauer < ausMin || p.dauer > ausMax));
      if (aus) return nein(`Die Pause zwischen zwei Blitzen dauert ${sek(aus.dauer)}. Bis zum nächsten Blitz sollen etwa ${Math.round((ausMin + ausMax) / 2)} Sekunden vergehen.`);
    }
    if (n >= mindestens) return ok();
    if (z.lauf.laeuft) return nein(n === 0 ? 'Das Programm läuft, aber die LED ist noch nicht angegangen.' : n === 1 && ph.length <= 2
      ? 'Die LED geht an, aber nicht wieder aus. Schalte sie nach einer Pause aus und wiederhole das Ganze in einer Schleife.'
      : 'Warte noch einen Moment – die LED soll mehrmals an- und ausgehen …');
    return nein(n <= 1
      ? 'Die LED blinkt nicht. Zum Blinken: einschalten, sleep(…), ausschalten, sleep(…) – und das in einer Schleife wiederholen.'
      : `Die LED ist nur ${n}-mal angegangen und dann war das Programm zu Ende. Mit while True: blinkt sie dauerhaft.`);
  }

  if (art === 'schneller') {
    // Pausen werden kürzer (je mindestens 50 ms) und springen dann wieder deutlich nach oben (mindestens 0,3 s)
    const STUFE = 0.05;
    const pausen = zeiten(ph, leds[0].id).filter((p) => !p.an).map((p) => p.dauer);
    for (let k = 2; k + 1 < pausen.length; k++)
      if (pausen[k - 2] - pausen[k - 1] >= STUFE && pausen[k - 1] - pausen[k] >= STUFE && pausen[k + 1] - pausen[k] >= 0.3) return ok();
    const kuerzer = pausen.some((p, i) => i > 0 && pausen[i - 1] - p >= STUFE);
    const laenger = pausen.some((p, i) => i > 0 && p - pausen[i - 1] >= STUFE);
    if (!pausen.length && !z.lauf.laeuft) return nein('Die LED blinkt nicht. Zum Blinken: einschalten, sleep(…), ausschalten, sleep(pause) – und das in einer Schleife wiederholen.');
    if (pausen.length >= 3 && laenger && !kuerzer) return nein('Die Pausen werden länger statt kürzer. Ziehe in jedem Durchgang etwas ab: pause = pause - 0.2.');
    if (pausen.length >= 3 && !kuerzer) return nein('Die Pausen bleiben gleich lang. Mach die Pause in jedem Durchgang kürzer, zum Beispiel mit pause = pause - 0.2.');
    if (pausen.length >= 5 && kuerzer) return nein('Die Pausen werden kürzer, aber das Blinken fängt nie von vorn an. Setze die Pause mit if wieder auf den Anfangswert, sobald sie klein geworden ist.');
    if (z.lauf.laeuft) return nein('Warte noch einen Moment – die LED soll einige Male blinken …');
    return nein('Das Programm war zu Ende, bevor die Pausen wieder von vorn begonnen haben. Mit while True: blinkt die LED dauerhaft.');
  }

  if (art === 'lauflicht') {
    const mehrere = ph.find((p) => p.an.length >= 2);   // kurze Übergänge hat phasen() schon entfernt
    if (mehrere)
      return nein(`Es leuchten mehrere LEDs gleichzeitig (${[...mehrere.an].sort().join(', ').replace(/, ([^,]*)$/, ' und $1')}). Beim Lauflicht ist immer nur eine an: erst die eine aus, dann die nächste an.`);
    const einzeln = ph.filter((p) => p.an.length === 1).map((p) => p.an[0]);
    const folge = einzeln.filter((id, i) => i === 0 || einzeln[i - 1] !== id);
    const zaehl = (id) => folge.filter((x) => x === id).length;
    if (pruefung.hinUndZurueck) {
      // x – y – z – y – x – y – z: an beiden Enden umgekehrt, alle drei LEDs dabei; die Richtung ist frei
      for (let i = 0; i + 6 < folge.length; i++) {
        const [x, y, zz] = folge.slice(i, i + 3);
        if (new Set([x, y, zz]).size === 3 && [y, x, y, zz].every((id, k) => folge[i + 3 + k] === id)) return ok();
      }
      const kehrt = folge.some((id, i) => folge[i + 2] === id);
      if (folge.length >= 5 && !kehrt) return nein('Das Licht läuft nur in eine Richtung. Es soll hin und zurück laufen: 1 – 2 – 3 – 2 – 1 – 2 – 3 …');
      if (z.lauf.laeuft) return nein('Warte noch einen Moment – das Licht soll hin und zurück laufen …');
      const nie = leds.find((l) => zaehl(l.id) === 0);
      if (nie) return nein(`Die LED ${nie.id} hat nie allein geleuchtet. Jede LED soll an der Reihe sein – und die vorige dabei aus.`);
      return nein('Das Licht soll immer wieder hin und zurück laufen: 1 – 2 – 3 – 2 – 1 … Mit while True: läuft es weiter.');
    }
    if (leds.every((l) => zaehl(l.id) >= 2)) return ok();
    if (z.lauf.laeuft) return nein('Warte noch einen Moment – das Licht soll mindestens zweimal durchlaufen …');
    const nie = leds.find((l) => zaehl(l.id) === 0);
    if (nie) return nein(`Die LED ${nie.id} hat nie allein geleuchtet. Jede LED soll einmal an der Reihe sein – und die vorige dabei aus.`);
    return nein('Das Licht ist nur einmal durchgelaufen. Mit while True: läuft es immer weiter.');
  }

  if (art === 'ampel') {
    const nachFarbe = new Map(leds.map((l) => [l.id, l.farbe]));
    const farben = leds.map((l) => l.farbe).sort().join();
    if (farben !== 'green,red,yellow') return nein('Eine Ampel braucht eine rote, eine gelbe und eine grüne LED. Klicke eine LED an und wähle unten die Farbe.');
    const kurzname = { red: 'r', yellow: 'y', green: 'g' };
    const folge = ph.map((p) => p.an.map((id) => kurzname[nachFarbe.get(id)]).sort((a, b) => 'ryg'.indexOf(a) - 'ryg'.indexOf(b)).join(''));
    if (folge.some((f) => f.includes('r') && f.includes('g'))) return nein('Rot und Grün leuchten gleichzeitig – das gibt es bei einer Ampel nicht.');
    const zyklus = ['r', 'ry', 'g', 'y'];
    const s = folge.filter((f) => f);   // „alles aus“ zwischen zwei Phasen ignorieren
    for (let i = 0; i + 4 < s.length; i++) {
      const start = zyklus.indexOf(s[i]);
      if (start >= 0 && [0, 1, 2, 3, 4].every((k) => s[i + k] === zyklus[(start + k) % 4])) return ok();
    }
    if (s.includes('r') && s.includes('g') && !s.includes('ry')) return nein('Fast! Vor Grün leuchten bei der Ampel Rot und Gelb gemeinsam. Die Reihenfolge ist: Rot – Rot+Gelb – Grün – Gelb – Rot.');
    if (z.lauf.laeuft) return nein('Warte noch, bis die Ampel einmal ganz durchgelaufen ist (Rot – Rot+Gelb – Grün – Gelb – Rot) …');
    return nein('Die Ampel soll ganz durchlaufen: Rot – Rot+Gelb – Grün – Gelb – und wieder Rot. Mit while True: läuft sie immer weiter.');
  }

  if (art === 'fussgaenger') {
    const farben = leds.map((l) => l.farbe).sort().join();
    if (farben !== 'green,green,red,red,yellow') return nein('Die Fußgängerampel braucht fünf LEDs: Rot, Gelb, Grün für die Autos und Rot, Grün für die Fußgänger. Stelle die Farben ein (LED anklicken).');
    const nachPin = new Map(leds.map((l) => [l.gpio, l]));
    const pinListe = FUSS_ROLLEN.map((r) => rollenGpio(r, board));
    if (!pinListe.every((g) => nachPin.has(g))) {
      const liste = board === 'pico2w' ? 'GP16, 17, 18, 19 und 21' : 'GPIO 25, 26, 27, 19 und 23';
      return nein(`Schließe die fünf LEDs an die Pins aus dem Auftrag an: ${liste}. Nur so weiß die Prüfung, welche LED zu den Autos und welche zu den Fußgängern gehört.`);
    }
    const id = {};
    for (const r of FUSS_ROLLEN) {
      const l = nachPin.get(rollenGpio(r, board));
      if (l.farbe !== r.farbe) return nein(`An ${pinText('GPIO' + l.gpio, board)} gehört die ${r.name}, dort steckt eine ${FARBE[l.farbe] || l.farbe}e. Klicke die LED an und stelle die Farbe um.`);
      id[r.rolle] = l.id;
    }
    const leuchtet = (p, rolle) => p.an.includes(id[rolle]);
    const zeitweise = ph.filter((p) => p.an.length);   // „alles aus“ (vor dem Start) zählt nicht als Phase
    if (zeitweise.some((p) => leuchtet(p, 'autoGruen') && leuchtet(p, 'fussGruen'))) return nein('Beide grünen LEDs leuchten gleichzeitig – Autos und Fußgänger hätten zusammen Grün. Das darf nie passieren.');
    if (zeitweise.some((p) => leuchtet(p, 'autoRot') && leuchtet(p, 'autoGruen'))) return nein('Rot und Grün der Autos leuchten gleichzeitig – das gibt es bei einer Ampel nicht.');
    if (zeitweise.some((p) => leuchtet(p, 'fussGruen') && !leuchtet(p, 'autoRot')))
      return nein('Fußgänger haben nur Grün, während die Autos Rot haben. Es gab einen Moment mit Fußgänger-Grün, aber ohne Rot für die Autos.');
    if (zeitweise.some((p) => leuchtet(p, 'fussRot') && leuchtet(p, 'fussGruen'))) return nein('Rot und Grün der Fußgänger leuchten gleichzeitig. Die Fußgänger brauchen immer genau ein Signal: Rot oder Grün.');
    if (zeitweise.some((p) => !leuchtet(p, 'fussRot') && !leuchtet(p, 'fussGruen')))
      return nein('Es gab einen Moment, in dem die Fußgänger kein Signal hatten. Solange sie nicht Grün haben, leuchtet ihr Rot – auch bei Gelb für die Autos.');
    const nie = leds.find((l) => anPhasen(l.id) === 0);
    if (!nie && ph.length >= 4) return ok();
    if (z.lauf.laeuft) return nein('Warte noch, bis die Ampel einmal ganz durchgelaufen ist …');
    return nein(nie ? `Die ${FARBE[nie.farbe]}e LED ${nie.id} hat nie geleuchtet. Alle fünf LEDs sollen im Ablauf vorkommen.` : 'Die Ampel soll einmal ganz durchlaufen.');
  }

  return nein('Diese Aufgabe kann (noch) nicht geprüft werden.');
}
