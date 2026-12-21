// Startet ein Python-Skript auf jedem Betriebssystem: nimmt python3 (Mac/Linux), sonst python oder py -3
// (Windows – dort verweist „python3“ oft nur auf den Microsoft Store und startet kein Python).
// Aufruf (in package.json): node tools/python.mjs SKRIPT_ODER_-m_MODUL [ARGUMENTE…]
import { spawnSync } from 'node:child_process';

const kandidaten = [['python3'], ['python'], ['py', '-3']];
const istPython3 = ([befehl, ...vor]) =>
  spawnSync(befehl, [...vor, '-c', 'import sys; sys.exit(sys.version_info[0] != 3)'], { stdio: 'ignore' }).status === 0;

const python = kandidaten.find(istPython3);
if (!python) {
  console.error('Kein Python 3 gefunden (versucht: python3, python, py -3). Bitte Python 3 installieren.');
  process.exit(1);
}
const [befehl, ...vor] = python;
const lauf = spawnSync(befehl, [...vor, ...process.argv.slice(2)], { stdio: 'inherit' });
if (lauf.error) {
  console.error(lauf.error.message);
  process.exit(1);
}
process.exit(lauf.status ?? 1);
