// Zugang: ein gemeinsames Passwort vor dem Kurs. Geprüft wird im Browser (statische Seite, kein Server) –
// das hält Zufallsbesuch fern, ist aber kein Schutz für vertrauliche Inhalte: Die Dateien selbst bleiben abrufbar.
// Das Passwort steht nur als Hash hier. Ändern: npm run passwort -- "neues Passwort"

export const SALZ = '14a62d36eb1e38e4d68a87efd5d97765';
export const HASH = '43fdb3c960d5fe9429ab9ca7a95121e87c64ab6ac752c8a4f61ab0c2ae5e1195';
export const ZUGANG_SCHLUESSEL = 'lernumgebung.zugang';
const RUNDEN = 300000;

export async function berechneHash(passwort, salz = SALZ) {
  const roh = new TextEncoder();
  const schluessel = await crypto.subtle.importKey('raw', roh.encode(passwort), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: roh.encode(salz), iterations: RUNDEN }, schluessel, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

let offen = false;   // falls der Browser-Speicher gesperrt ist: wenigstens bis zum Neuladen merken

/** Gilt bis zum Schließen des Tabs; nach einem Passwortwechsel (anderer Hash) wird neu gefragt. */
export function istFreigeschaltet() {
  if (offen) return true;
  try { return sessionStorage.getItem(ZUGANG_SCHLUESSEL) === HASH; } catch { return false; }
}

/** Prüft das Passwort und merkt sich bei Erfolg die Freischaltung. */
export async function schalteFrei(passwort) {
  if (await berechneHash(passwort.trim()) !== HASH) return false;
  offen = true;
  try { sessionStorage.setItem(ZUGANG_SCHLUESSEL, HASH); } catch { /* Speicher gesperrt */ }
  return true;
}
