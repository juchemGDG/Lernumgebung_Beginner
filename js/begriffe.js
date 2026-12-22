// Begriffe mit Erklärung: im Text [[Begriff]] (siehe markdown.js), Erklärungen in inhalte/begriffe.json.
// Die Erklärung erscheint beim Darüberfahren mit der Maus, beim Antippen/Klicken (bleibt dann stehen)
// und beim Tastaturfokus. Esc oder ein Klick daneben schließt sie.

let laden = null;

/** Erklärungen einmal laden; fehlt die Datei, bleiben die Wörter ohne Erklärung stehen. */
export function ladeBegriffe() {
  laden ??= fetch('inhalte/begriffe.json', { cache: 'no-cache' })
    .then((a) => (a.ok ? a.json() : {}))
    .catch(() => ({}));
  return laden;
}

function setzeOffen(b, offen) {
  b.classList.toggle('offen', offen);
  b.querySelector('.begriff-wort')?.setAttribute('aria-expanded', String(offen));
}

function schliesseAlle(ausser = null) {
  for (const b of document.querySelectorAll('.begriff.offen')) if (b !== ausser) setzeOffen(b, false);
}

/** Hält die Erklärung im Fenster – sie hängt unter dem Wort und wäre am rechten Rand sonst abgeschnitten. */
function einpassen(b) {
  requestAnimationFrame(() => {
    const text = b.querySelector('.begriff-text');
    if (!text) return;
    text.style.setProperty('--versatz', '0px');
    const r = text.getBoundingClientRect();
    if (!r.width) return;
    const rand = 8;
    let dx = 0;
    if (r.right > innerWidth - rand) dx = innerWidth - rand - r.right;
    if (r.left + dx < rand) dx = rand - r.left;
    text.style.setProperty('--versatz', `${Math.round(dx)}px`);
  });
}

export function richteBegriffeEin() {
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('.begriff');
    schliesseAlle(b);
    if (!b || !ev.target.closest('.begriff-wort')) return;
    b.classList.remove('zu');
    setzeOffen(b, !b.classList.contains('offen'));
    einpassen(b);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    schliesseAlle();
    for (const b of document.querySelectorAll('.begriff:hover, .begriff:focus-within')) b.classList.add('zu');
  });
  for (const art of ['mouseover', 'focusin']) {
    document.addEventListener(art, (ev) => {
      const b = ev.target.closest?.('.begriff');
      if (b) einpassen(b);
    });
  }
  // Nach Esc bleibt die Erklärung zu, bis Maus oder Fokus das Wort verlassen haben.
  for (const art of ['mouseout', 'focusout']) {
    document.addEventListener(art, (ev) => {
      const b = ev.target.closest?.('.begriff');
      if (b && !b.contains(ev.relatedTarget)) b.classList.remove('zu');
    });
  }
}
