import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdown, inline, lesezeit } from '../js/markdown.js';

test('Überschriften, Absätze, Hervorhebung', () => {
  const html = markdown('# Titel\n\nEin **fetter** und *kursiver*\nText.');
  assert.equal(html, '<h1>Titel</h1>\n<p>Ein <strong>fetter</strong> und <em>kursiver</em> Text.</p>');
});

test('minUeberschrift hebt # auf h2 an', () => {
  assert.equal(markdown('# A\n## B', { minUeberschrift: 2 }), '<h2>A</h2>\n<h2>B</h2>');
});

test('Code inline wird nicht weiter umgesetzt und maskiert', () => {
  assert.equal(inline('`a **b** <c>`'), '<code>a **b** &lt;c&gt;</code>');
});

test('Codeblock bleibt wörtlich', () => {
  const html = markdown('```\nfor i in range(3):\n    kubi.gehe()  # <x>\n```');
  assert.equal(html, '<pre class="code"><code>for i in range(3):\n    kubi.gehe()  # &lt;x&gt;</code></pre>');
});

test('Python-Codeblock wird gefärbt und bleibt maskiert', () => {
  const html = markdown('```python\nfor i in range(3):\n    kubi.gehe()  # <x>\n```');
  assert.match(html, /^<pre class="code syntax" data-sprache="python"><code><span class="zeile"><span class="hk">for<\/span>/);
  assert.ok(html.includes('<span class="hc"># &lt;x&gt;</span>'));
  assert.equal((html.match(/class="zeile"/g) || []).length, 2, 'eine Zeile je Programmzeile (für Zeilennummern)');
});

test('Erklärung am Wort: [[Wort::Erklärung]], auch an Code, maskiert', () => {
  const html = inline('beginnt [[ganz links::ohne **Leerzeichen** <davor>]] und [[`kubi.gehe(3)`::geht mit `kubi`]]');
  assert.match(html, /<button type="button" class="begriff-wort" aria-expanded="false" aria-describedby="(begriff-\d+)">ganz links<\/button><span class="begriff-text" role="tooltip" id="\1">ohne <strong>Leerzeichen<\/strong> &lt;davor&gt;<\/span>/);
  assert.match(html, /class="begriff-wort"[^>]*><code>kubi\.gehe\(3\)<\/code><\/button><span class="begriff-text"[^>]*>geht mit <code>kubi<\/code><\/span>/);
  // in Tabellen und Kästen, nicht in Überschriften
  const md = markdown('## [[Kopf::nein]]\n\n| a |\n|---|\n| [[x::y]] |\n\n> [!mehr]- T\n> [[z::w]]');
  assert.equal((md.match(/class="begriff"/g) || []).length, 2);
});

test('Kasten „programm“: ohne Titel, Code und Bild darin', () => {
  const html = markdown('> [!programm]\n> ```python\n> kubi.gehe(2)\n> ```\n> ![Kubi](bilder/kubi.png)');
  assert.match(html, /^<aside class="kasten kasten-programm"><pre class="code syntax"/);
  assert.ok(html.includes('<img src="bilder/kubi.png" alt="Kubi"'));
  assert.ok(!html.includes('kasten-titel'));
});

test('rohes HTML wird maskiert', () => {
  const html = markdown('<script>alert(1)</script>');
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});

test('Tabellen', () => {
  assert.equal(markdown('Text\n| A | `b` |\n|---|---|\n| 1 | **2** |\n\nNach'),
    '<p>Text</p>\n<table><thead><tr><th>A</th><th><code>b</code></th></tr></thead><tbody><tr><td>1</td><td><strong>2</strong></td></tr></tbody></table>\n<p>Nach</p>');
});

test('Listen', () => {
  assert.equal(markdown('- eins\n- zwei'), '<ul><li>eins</li><li>zwei</li></ul>');
  assert.equal(markdown('1. eins\n2. zwei\n   weiter'), '<ol><li>eins</li><li>zwei weiter</li></ol>');
});

test('Hinweiskasten mit Typ und Titel', () => {
  const html = markdown('> [!tipp] Probier mal\n> Text hier');
  assert.equal(html, '<aside class="kasten kasten-tipp"><div class="kasten-titel">Probier mal</div><p>Text hier</p></aside>');
  assert.match(markdown('> [!merke]\n> X'), /kasten-merke.*Merke/);
  assert.match(markdown('> nur Zitat'), /^<aside class="kasten kasten-info"><p>nur Zitat<\/p><\/aside>$/);
});

test('Links: nur sichere Ziele', () => {
  assert.match(inline('[x](https://example.org)'), /<a href="https:\/\/example.org" target="_blank"/);
  assert.equal(inline('[x](#/s/k1)'), '<a href="#/s/k1">x</a>');
  assert.equal(inline('[x](javascript:alert(1))'), '[x](javascript:alert(1))');
});

test('Bilder nur aus bilder/', () => {
  assert.equal(inline('![LED](bilder/led.svg)'), '<img src="bilder/led.svg" alt="LED" loading="lazy">');
  assert.ok(!inline('![x](https://fremd.example/x.png)').includes('<img'));
});

test('Aufklappbarer Kasten (Akkordeon): „-“ zu, „+“ offen', () => {
  assert.equal(markdown('> [!mehr]- Was heißt das?\n> Text'),
    '<details class="kasten kasten-mehr"><summary class="kasten-titel">Was heißt das?</summary><p>Text</p></details>');
  assert.match(markdown('> [!info]+ Offen\n> X'), /^<details class="kasten kasten-info" open><summary/);
  assert.match(markdown('> [!mehr]-\n> X'), /<summary class="kasten-titel">Mehr dazu<\/summary>/);
  assert.match(markdown('> [!mehr] Fest\n> X'), /^<aside class="kasten kasten-mehr">/);
});

test('Exkurs: Marke „Exkurs“ vor dem eigenen Titel, ohne Titel nur „Exkurs“', () => {
  assert.equal(markdown('> [!exkurs]- Was haben Tomaten mit `Pin` zu tun?\n> Text'),
    '<details class="kasten kasten-exkurs"><summary class="kasten-titel"><span class="kasten-marke">Exkurs</span>' +
    '<span>Was haben Tomaten mit <code>Pin</code> zu tun?</span></summary><p>Text</p></details>');
  assert.match(markdown('> [!exkurs]-\n> X'), /<summary class="kasten-titel">Exkurs<\/summary>/);
  assert.equal(lesezeit(`> [!exkurs]- Titel\n> ${'wort '.repeat(500)}`), 1, 'zugeklappt zählt nur der Titel');
});

test('Begriffe: [[Begriff]] und [[Begriff|Wort]] mit Erklärung, maskiert', () => {
  const begriffe = { Board: 'Eine **Platine** mit `<Pins>`' };
  const html = inline('echte [[board|Boards]] und [[Board]]', begriffe);
  assert.match(html, /<button type="button" class="begriff-wort" aria-expanded="false" aria-describedby="(begriff-\d+)">Boards<\/button><span class="begriff-text" role="tooltip" id="\1">Eine <strong>Platine<\/strong> mit <code>&lt;Pins&gt;<\/code><\/span>/);
  const ids = [...html.matchAll(/id="(begriff-\d+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, 2, 'jede Stelle hat eine eigene id');
  assert.equal(inline('[[Unbekannt|ein <Wort>]]', begriffe), 'ein &lt;Wort&gt;');
  assert.equal(inline('[[Board]] ohne Liste'), 'Board ohne Liste');
  assert.equal(inline('`[[Board]]`', begriffe), '<code>[[Board]]</code>');
});

test('Begriffe in Absätzen, Listen und Kästen, nicht in Überschriften', () => {
  const begriffe = { LED: 'Leuchtdiode' };
  const html = markdown('## Die [[LED]]\n\n- eine [[LED]]\n\n> [!mehr]- Mehr\n> Die [[LED]] leuchtet.', { begriffe });
  assert.equal((html.match(/class="begriff"/g) || []).length, 2);
  assert.match(html, /^<h2>Die LED<\/h2>/);
});

test('Kästen der Kursteile: teil1 und teil2, auch aufklappbar und ineinander', () => {
  assert.match(markdown('> [!teil1] Teil 1 – Kubi\n> Text'), /^<aside class="kasten kasten-teil1"><div class="kasten-titel">Teil 1 – Kubi<\/div>/);
  const html = markdown('> [!teil2] Teil 2\n> Text\n>\n> > [!teil2]- Mehr?\n> > Innen');
  assert.match(html, /^<aside class="kasten kasten-teil2">.*<details class="kasten kasten-teil2"><summary class="kasten-titel">Mehr\?<\/summary><p>Innen<\/p><\/details><\/aside>$/s);
});

test('Lesezeit: sichtbare Wörter, ohne zugeklappte Akkordeons, mindestens 1 Minute', () => {
  const wort = (n) => Array(n).fill('Wort').join(' ');
  assert.equal(lesezeit('kurz'), 1);
  assert.equal(lesezeit(wort(300)), 2);
  assert.equal(lesezeit(wort(301)), 3);
  assert.equal(lesezeit(`${wort(140)}\n\n> [!mehr]- Titel\n> ${wort(500)}\n\n${wort(10)}`), 2, 'Titel zählt, Inhalt nicht');
  assert.equal(lesezeit(`> [!teil1] T\n> ${wort(100)}\n>\n> > [!teil1]- Innen\n> > ${wort(500)}\n> ${wort(48)}`), 1);
  assert.equal(lesezeit(`> [!mehr]+ Offen\n> ${wort(200)}`), 2, 'aufgeklappt zählt mit');
  assert.equal(lesezeit(`${wort(140)} [[ganz links::${wort(100)}]]`), 1, 'Erklärung am Wort zählt nicht');
});
