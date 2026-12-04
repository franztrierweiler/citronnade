// Mini-jeu « Scrooble » : interface DOM (grille, lettres en main, glisser-déposer à la souris et au doigt).
// Contrat de mini-jeu : showScrooble résout à la fin ou à l'abandon ; onTurn(turnIndex) à chaque tour joué
// (turnIndex de 0 à 4) ; close() sur la promesse ferme le jeu de l'extérieur.
import { newScrooble, placeWord, passTurn, neighbourTurn, letterPoints, BONUS, SIZE, MAX_TURNS } from './scrooble.js';

/** Un coup qui rapporte au moins autant fait dire « Bien joué, Camille ! » aux voisins. */
const NICE = 10;
const NEIGHBOUR_DELAY = 1300, END_DELAY = 1600;
const DRAG_MIN = 6; // px avant qu'un toucher devienne un glisser

/** Logo inventé : une goutte de citronnade et le nom en lettres rondes sur une vague. */
export const LOGO = `<svg class="scr-logo" viewBox="0 0 200 56" role="img" aria-label="Scrooble">
<path d="M4 44 Q 30 34 56 44 T 108 44 T 160 44 T 196 44" fill="none" stroke="#3aa6b9" stroke-width="5" stroke-linecap="round"/>
<circle cx="22" cy="24" r="15" fill="#ffd34e" stroke="#e8a21a" stroke-width="3"/>
<path d="M22 11 V37 M10 18 L34 30 M10 30 L34 18" stroke="#fff6c4" stroke-width="2.4"/>
<text x="42" y="36" font-family="'Trebuchet MS', 'Segoe UI', sans-serif" font-weight="900" font-size="31" fill="#2f6f4f"
 stroke="#fbf8ef" stroke-width="1.2" paint-order="stroke" letter-spacing="1">Scrooble</text></svg>`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const tileHtml = (l, cls = '') => `<span class="scr-tile ${cls}">${l}<small>${letterPoints(l)}</small></span>`;

/**
 * Ouvre une partie de Scrooble dans root.
 * @returns {Promise<{finished:boolean, turns:number}>} avec close() pour fermer le jeu de l'extérieur.
 */
export function showScrooble(root, { seed = 1, onTurn = () => {}, onQuit = () => {} } = {}) {
  let game = newScrooble(seed);
  let rack = [...game.hands.camille];      // 7 emplacements ; null = lettre posée sur la grille
  const pending = new Map();               // case r*9+c -> index dans rack
  let selected = -1, busy = false, done = false, resolveFn;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };

  const ov = document.createElement('div');
  ov.className = 'ov scrooble';
  ov.innerHTML = `<div class="scr-box">
  <div class="scr-board" role="grid" aria-label="Grille du Scrooble"></div>
  <div class="scr-side">
    ${LOGO}
    <div class="scr-scores"><span class="me">Camille <b>0</b></span><span class="them">Voisins <b>0</b></span></div>
    <div class="scr-turn"></div>
    <p class="scr-msg"></p>
    <div class="scr-rack" aria-label="Tes lettres"></div>
    <div class="scr-btns">
      <button type="button" class="btn ok">Valider</button>
      <button type="button" class="btn alt back">Reprendre</button>
    </div>
    <div class="scr-btns">
      <button type="button" class="btn alt swap">Changer mes lettres</button>
      <button type="button" class="btn stop">Arrêter</button>
    </div>
    <p class="scr-legend"><i class="b-L2"></i> lettre ×2 <i class="b-M2"></i> mot ×2</p>
  </div>
</div>`;
  root.appendChild(ov);
  const $ = (s) => ov.querySelector(s);
  const boardEl = $('.scr-board'), rackEl = $('.scr-rack'), msgEl = $('.scr-msg');

  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
    const cell = document.createElement('div');
    cell.className = 'scr-cell' + (BONUS[r][c] ? ' b-' + BONUS[r][c] : '');
    cell.dataset.r = r; cell.dataset.c = c;
    if (BONUS[r][c]) cell.dataset.bonus = BONUS[r][c] === 'L2' ? 'lettre\n×2' : 'mot\n×2';
    boardEl.appendChild(cell);
  }

  function say(text, cls = '') { msgEl.textContent = text; msgEl.className = 'scr-msg ' + cls; }

  function render() {
    const last = new Set((game.last?.who === 'voisins' ? game.last.cells : []).map(([r, c]) => r * SIZE + c));
    for (const cell of boardEl.children) {
      const r = +cell.dataset.r, c = +cell.dataset.c, k = r * SIZE + c;
      if (pending.has(k)) cell.innerHTML = tileHtml(rack[pending.get(k)] ?? '', 'mine pending');
      else if (game.board[r][c]) cell.innerHTML = tileHtml(game.board[r][c], last.has(k) ? 'last' : '');
      else cell.innerHTML = '';
      cell.dataset.k = pending.get(k) ?? '';
    }
    const onBoard = new Set(pending.values());
    rackEl.innerHTML = rack.map((l, i) => (l && !onBoard.has(i)
      ? `<span class="scr-slot">${tileHtml(l, 'mine' + (i === selected ? ' sel' : ''))}</span>`
      : '<span class="scr-slot"></span>')).join('');
    rackEl.querySelectorAll('.scr-slot').forEach((s, i) => { s.dataset.i = i; });
    $('.me b').textContent = game.scores.camille;
    $('.them b').textContent = game.scores.voisins;
    $('.scr-turn').textContent = `Tour ${Math.min(game.turn + 1, MAX_TURNS)} sur ${MAX_TURNS}`;
    $('.ok').disabled = busy || !pending.size;
    $('.back').disabled = busy || !pending.size;
    $('.swap').disabled = busy;
    ov.classList.toggle('busy', busy);
  }

  // ---------- poser et reprendre les lettres ----------
  const cellKey = (cell) => +cell.dataset.r * SIZE + +cell.dataset.c;
  const freeCell = (cell) => cell && !game.board[+cell.dataset.r][+cell.dataset.c] && !pending.has(cellKey(cell));
  function placeOn(cell, i) {
    for (const [k, j] of pending) if (j === i) pending.delete(k);
    pending.set(cellKey(cell), i);
    selected = -1;
  }
  function takeBack(i) { for (const [k, j] of pending) if (j === i) pending.delete(k); }

  // glisser-déposer (Pointer Events) ; un toucher sans glisser sélectionne la lettre, puis un toucher sur une case la pose
  let drag = null;
  ov.addEventListener('pointerdown', (e) => {
    if (busy || done || e.button > 0) return;
    const tile = e.target.closest('.scr-tile.mine');
    if (!tile) return;
    const slot = tile.closest('.scr-slot'), cell = tile.closest('.scr-cell');
    const i = slot ? +slot.dataset.i : +cell.dataset.k;
    drag = {i, x:e.clientX, y:e.clientY, id:e.pointerId, from:tile, ghost:null, over:null, touch:e.pointerType === 'touch'};
    tile.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  });
  ov.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_MIN) return;
      drag.ghost = document.createElement('div');
      drag.ghost.className = 'scr-ghost';
      drag.ghost.innerHTML = tileHtml(rack[drag.i]);
      ov.appendChild(drag.ghost);
      drag.from.classList.add('lifted');
    }
    const box = ov.getBoundingClientRect();
    const lift = drag.touch ? drag.ghost.offsetHeight * 0.7 : 0; // au doigt, la lettre reste visible au-dessus du doigt
    drag.ghost.style.left = `${e.clientX - box.left}px`;
    drag.ghost.style.top = `${e.clientY - box.top - lift}px`;
    const target = document.elementFromPoint(e.clientX, e.clientY - lift)?.closest('.scr-cell');
    const ok = freeCell(target) ? target : null;
    if (drag.over !== ok) { drag.over?.classList.remove('over'); ok?.classList.add('over'); drag.over = ok; }
  });
  const endDrag = (e, cancel) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    d.over?.classList.remove('over');
    if (d.ghost) {
      const lift = d.touch ? d.ghost.offsetHeight * 0.7 : 0;
      d.ghost.remove();
      const under = cancel ? null : document.elementFromPoint(e.clientX, e.clientY - lift);
      const cell = under?.closest('.scr-cell');
      if (freeCell(cell)) placeOn(cell, d.i);
      else if (under?.closest('.scr-rack')) takeBack(d.i);
      selected = -1;
    } else if (!cancel) {
      if (d.from.closest('.scr-cell')) takeBack(d.i); // toucher une lettre posée : elle revient en main
      else selected = selected === d.i ? -1 : d.i;
    }
    say(pending.size ? 'Touche « Valider » quand ton mot est prêt.' : 'Glisse tes lettres sur la grille pour former un mot.');
    render();
  };
  ov.addEventListener('pointerup', (e) => endDrag(e, false));
  ov.addEventListener('pointercancel', (e) => endDrag(e, true));
  boardEl.addEventListener('click', (e) => {
    const cell = e.target.closest('.scr-cell');
    if (busy || selected < 0 || !freeCell(cell)) return;
    placeOn(cell, selected);
    say('Touche « Valider » quand ton mot est prêt.');
    render();
  });

  // ---------- boutons ----------
  function backAll() { pending.clear(); selected = -1; }
  $('.back').addEventListener('click', () => { backAll(); say('Glisse tes lettres sur la grille pour former un mot.'); render(); });
  $('.ok').addEventListener('click', () => {
    if (busy || !pending.size) return;
    const placements = [...pending].map(([k, i]) => ({r:Math.floor(k / SIZE), c:k % SIZE, letter:rack[i]}));
    const res = placeWord(game, placements);
    if (!res.ok) { say(res.reason, 'warn'); return; }
    game = res.game; pending.clear(); selected = -1;
    rack = [...game.hands.camille];
    say(`« ${res.word} » : ${res.score} point${res.score > 1 ? 's' : ''} !`
      + (res.score >= NICE ? ' Les voisins : « Bien joué, Camille ! »' : ''), 'good');
    neighbours();
  });
  $('.swap').addEventListener('click', () => {
    if (busy) return;
    backAll();
    game = passTurn(game);
    rack = [...game.hands.camille];
    say('Tu changes tes lettres. À toi la prochaine fois !');
    neighbours();
  });
  $('.stop').addEventListener('click', () => {
    if (done) return;
    const ask = document.createElement('div');
    ask.className = 'scr-ask';
    ask.innerHTML = '<div class="box"><p>Arrêter la partie ?</p><div class="row">'
      + '<button type="button" class="btn alt no">Non</button><button type="button" class="btn yes">Oui</button></div></div>';
    ov.appendChild(ask);
    ask.addEventListener('click', (e) => {
      const b = e.target.closest('.yes, .no');
      if (!b) return;
      ask.remove();
      if (b.matches('.yes')) { onQuit(); finish(false); }
    });
  });

  function neighbours() {
    busy = true; render();
    later(() => {
      const t = neighbourTurn(game);
      game = t.game; busy = false;
      say(t.word ? `Les voisins posent « ${t.word} » : ${t.score} point${t.score > 1 ? 's' : ''}.`
        : 'Les voisins changent leurs lettres.', 'them');
      render();
      onTurn(game.turn - 1);
      if (game.over) { busy = true; render(); later(showEnd, END_DELAY); }
    }, NEIGHBOUR_DELAY);
  }

  function showEnd() {
    const {camille, voisins} = game.scores;
    const verdict = camille > voisins ? 'Tu as gagné !' : camille < voisins ? 'Les voisins ont gagné !' : 'Égalité !';
    const end = document.createElement('div');
    end.className = 'scr-ask scr-end';
    end.innerHTML = `<div class="box">${LOGO}<h2>${verdict}</h2><p class="scr-final">Camille <b>${camille}</b> · Voisins <b>${voisins}</b></p>`
      + '<p>« Merci pour la partie ! On viendra boire ta citronnade au prochain soleil. »</p>'
      + '<button type="button" class="btn home">Retour au stand</button></div>';
    ov.appendChild(end);
    end.querySelector('.home').addEventListener('click', () => finish(true));
  }

  function finish(finished) {
    if (done) return;
    done = true;
    for (const t of timers) clearTimeout(t);
    timers.clear();
    ov.remove();
    resolveFn({finished, turns:game.turn});
  }

  const promise = new Promise((resolve) => { resolveFn = resolve; });
  promise.close = () => finish(false);
  say('Glisse tes lettres sur la grille pour former un mot.');
  render();
  return promise;
}

