import test from 'node:test';
import assert from 'node:assert/strict';
import { SALZ, HASH, berechneHash, istFreigeschaltet, schalteFrei } from '../js/zugang.js';

test('Zugang: Salz und Hash sind gesetzt', () => {
  assert.match(SALZ, /^[0-9a-f]{32}$/);
  assert.match(HASH, /^[0-9a-f]{64}$/);
});

test('Zugang: Hash hängt von Passwort und Salz ab', async () => {
  const h = await berechneHash('geheim', 'a');
  assert.equal(h, await berechneHash('geheim', 'a'));
  assert.notEqual(h, await berechneHash('Geheim', 'a'));
  assert.notEqual(h, await berechneHash('geheim', 'b'));
});

test('Zugang: falsches Passwort schaltet nicht frei', async () => {
  assert.equal(await schalteFrei('sicher-falsch'), false);
  assert.equal(await schalteFrei(''), false);
  assert.equal(istFreigeschaltet(), false);
});
