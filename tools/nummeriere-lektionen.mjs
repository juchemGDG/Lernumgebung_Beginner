// Benennt die Lektionstexte in inhalte/ nach der Kursreihenfolge um: 01_start-willkommen.md, 02_…
// Aufruf: npm run nummern   (nach dem Einfügen oder Verschieben einer Lektion in js/kurs.js)
// Nutzt „git mv“, damit die Versionsgeschichte der Texte erhalten bleibt.
import { readdirSync, renameSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { alleSchritte, lektionsDatei } from '../js/kurs.js';

const ordner = new URL('../inhalte/', import.meta.url);
const dateien = readdirSync(ordner).filter((f) => f.endsWith('.md'));
const ohneNummer = (f) => f.replace(/^\d+_/, '');
const bewege = (von, nach) => {
  try {
    execFileSync('git', ['mv', von, nach], { cwd: ordner, stdio: 'ignore' });
  } catch {
    renameSync(new URL(von, ordner), new URL(nach, ordner));
  }
};

// Zwei Schritte über einen Zwischennamen, damit sich Umbenennungen nicht gegenseitig überschreiben.
const plan = [];
for (const s of alleSchritte().filter((s) => s.typ === 'lektion')) {
  const soll = lektionsDatei(s.id);
  const ist = dateien.find((f) => ohneNummer(f) === `${s.id}.md`);
  if (!ist) console.warn(`fehlt: ${soll}`);
  else if (ist !== soll) plan.push([ist, soll]);
}
for (const [ist] of plan) bewege(ist, `${ist}.umbenennen`);
for (const [ist, soll] of plan) {
  if (existsSync(new URL(soll, ordner))) throw new Error(`${soll} gibt es schon`);
  bewege(`${ist}.umbenennen`, soll);
  console.log(`${ist} → ${soll}`);
}
const bekannt = new Set(alleSchritte().map((s) => `${s.id}.md`));
for (const f of dateien) if (!bekannt.has(ohneNummer(f))) console.warn(`gehört zu keiner Lektion: ${f}`);
if (!plan.length) console.log('Nummern stimmen schon.');
