import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdown, inline } from '../js/markdown.js';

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
  const html = markdown('```\nfor i in range(3):\n    figur.gehe()  # <x>\n```');
  assert.equal(html, '<pre class="code"><code>for i in range(3):\n    figur.gehe()  # &lt;x&gt;</code></pre>');
});

test('Python-Codeblock wird gefärbt und bleibt maskiert', () => {
  const html = markdown('```python\nfor i in range(3):\n    figur.gehe()  # <x>\n```');
  assert.match(html, /^<pre class="code syntax" data-sprache="python"><code><span class="hk">for<\/span>/);
  assert.ok(html.includes('<span class="hc"># &lt;x&gt;</span>'));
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
