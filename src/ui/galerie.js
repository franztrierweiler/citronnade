// Galerie des grosses animations (src/galerie.js) : bouton « F » en bas à droite, pavé du code, grille des vignettes,
// barre de la scène lancée (retour à la galerie, reprise de la partie). DOM seulement : l'enchaînement est dans main.js.
import { GALLERY, CODE_LEN, codeOk, typeDigit, thumbOf, whenOf } from '../galerie.js';

/** Bouton rond « F », caché tant que show() ne l'autorise pas. */
export function createGalleryButton(root, onClick) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'f-btn'; b.textContent = 'F'; b.setAttribute('aria-label', 'Galerie de Franz'); b.hidden = true;
  b.addEventListener('click', onClick);
  root.appendChild(b);
  return b;
}

/** Pavé numérique : résout true si le code est bon, false sinon (message bref) ou à l'annulation. */
export function askCode(root) {
  const o = document.createElement('div');
  o.className = 'ov code';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'x'];
  o.innerHTML = '<div class="box"><h2>Code</h2><div class="dots"></div><p class="wrong" hidden>Mauvais code</p><div class="pad">'
    + keys.map((k) => `<button type="button" data-k="${k}" class="${k === 'del' || k === 'x' ? 'alt' : ''}"`
      + ` aria-label="${k === 'del' ? 'Effacer' : k === 'x' ? 'Annuler' : k}">${k === 'del' ? '⌫' : k === 'x' ? '✕' : k}</button>`).join('')
    + '</div></div>';
  root.appendChild(o);
  const dots = o.querySelector('.dots');
  let code = '', done = false;
  const draw = () => { dots.innerHTML = Array.from({length:CODE_LEN}, (_, i) => `<i class="${i < code.length ? 'on' : ''}"></i>`).join(''); };
  draw();
  return new Promise((resolve) => {
    const end = (ok) => { done = true; removeEventListener('keydown', onKey, true); o.remove(); resolve(ok); };
    const press = (k) => {
      if (done) return;
      if (k === 'x') { end(false); return; }
      if (k === 'del') { code = code.slice(0, -1); draw(); return; }
      code = typeDigit(code, k); draw();
      if (code.length < CODE_LEN) return;
      if (codeOk(code)) { done = true; setTimeout(() => end(true), 150); return; }
      done = true; // mauvais code : message bref, puis retour au jeu
      o.querySelector('.wrong').hidden = false; o.querySelector('.box').classList.add('shake');
      setTimeout(() => end(false), 900);
    };
    const onKey = (e) => {
      if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); else if (e.key === 'Escape') press('x'); else return;
      e.preventDefault(); e.stopPropagation();
    };
    addEventListener('keydown', onKey, true);
    o.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) press(b.dataset.k); else if (!e.target.closest('.box')) press('x'); });
  });
}

/** Grille des vignettes : résout l'entrée choisie, ou null (« Reprendre ma partie »). */
export function showGallery(root) {
  const o = document.createElement('div');
  o.className = 'ov galerie';
  o.innerHTML = '<div class="sheet"><header><h2>Les grandes animations</h2><button type="button" class="btn resume">Reprendre ma partie</button></header>'
    + '<div class="grid">' + GALLERY.map((g, i) => `<button type="button" class="thumb" data-i="${i}"><img src="${thumbOf(g)}" alt="" loading="lazy" width="240" height="135">`
      + `<b></b><small></small></button>`).join('') + '</div></div>';
  // titres posés en texte (pas de HTML dans les titres)
  o.querySelectorAll('.thumb').forEach((b) => { const g = GALLERY[b.dataset.i]; b.querySelector('b').textContent = g.title; b.querySelector('small').textContent = whenOf(g); });
  root.appendChild(o);
  return new Promise((resolve) => {
    o.addEventListener('click', (e) => {
      const t = e.target.closest('.thumb');
      if (t) { o.remove(); resolve(GALLERY[t.dataset.i]); return; }
      if (e.target.closest('.resume')) { o.remove(); resolve(null); }
    });
  });
}

/** Barre de la scène lancée : titre, « Galerie », « Reprendre ma partie ». */
export function createSceneBar(root, { onGallery, onResume }) {
  const bar = document.createElement('div');
  bar.className = 'galerie-bar'; bar.hidden = true;
  bar.innerHTML = '<span class="name"></span><button type="button" class="btn alt back">Galerie</button><button type="button" class="btn resume">Reprendre ma partie</button>';
  bar.querySelector('.back').addEventListener('click', onGallery);
  bar.querySelector('.resume').addEventListener('click', onResume);
  root.appendChild(bar);
  return {
    show(entry) { bar.querySelector('.name').textContent = entry.title; bar.hidden = false; },
    hide() { bar.hidden = true; },
  };
}
