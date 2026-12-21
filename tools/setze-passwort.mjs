// Setzt das Zugangspasswort: npm run passwort -- "neues Passwort"
// Schreibt nur Salz und Hash nach js/zugang.js, nie das Passwort selbst. Danach dist/ neu bauen.
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { berechneHash } from '../js/zugang.js';

const passwort = process.argv[2]?.trim();
if (!passwort) {
  console.error('Aufruf: npm run passwort -- "neues Passwort"');
  process.exit(1);
}
const datei = new URL('../js/zugang.js', import.meta.url);
const salz = randomBytes(16).toString('hex');
const hash = await berechneHash(passwort, salz);
writeFileSync(datei, readFileSync(datei, 'utf8')
  .replace(/^export const SALZ = .*$/m, `export const SALZ = '${salz}';`)
  .replace(/^export const HASH = .*$/m, `export const HASH = '${hash}';`));
console.log('Neues Passwort gesetzt (js/zugang.js). Für die Veröffentlichung: npm run dist');
