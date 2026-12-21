// Erzeugt zu jedem Bild bilder/<name>-esp32.svg die Fassung für den Pico, bilder/<name>-pico.svg:
// Beschriftungen mit Pin-Nummern werden wie in den Texten übersetzt (js/pins.js, GPIO 25 → GP16 …).
// Nach jeder Änderung an einem -esp32.svg ausführen: npm run bilder:pico (test/pins.test.mjs prüft das).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { svgFuerPico } from '../js/pins.js';

const ordner = new URL('../bilder/', import.meta.url);
for (const name of readdirSync(ordner).filter((n) => n.endsWith('-esp32.svg'))) {
  const pico = name.replace(/-esp32\.svg$/, '-pico.svg');
  writeFileSync(new URL(pico, ordner), svgFuerPico(readFileSync(new URL(name, ordner), 'utf8')));
  console.log(`bilder/${name} → bilder/${pico}`);
}
