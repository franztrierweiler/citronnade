// Morpion à la craie sur l'ardoise : interface DOM (souris, doigt, clavier).
// Contrat commun des mini-jeux : la promesse résout à la fin ou à l'abandon ;
// `close()` et `interrupt()` (un client arrive) la ferment de l'extérieur.
import { newMatch, play, nextRound, childMove, lineWinner, LINES } from './morpion.js';
import { addQuitCross, quitResult } from './quit.js';

const NS = 'http://www.w3.org/2000/svg';
const CHILD_DELAY = 750;
const ROUND_PAUSE = 1600;

// Marques tracées à la craie, légèrement irrégulières ; l'animation les « dessine ».
const MARKS = {
  x: '<svg viewBox="0 0 100 100" aria-hidden="true"><path class="ch" pathLength="1" d="M24 22 Q50 48 77 79"/><path class="ch d2" pathLength="1" d="M78 21 Q52 50 22 78"/></svg>',
  o: '<svg viewBox="0 0 100 100" aria-hidden="true"><path class="ch" pathLength="1" d="M50 18 C78 16 86 44 80 64 C72 88 34 88 22 66 C14 44 26 20 52 17 Q58 18 60 20"/></svg>',
};
const GRID = '<svg class="mo-grid" viewBox="0 0 300 300" aria-hidden="true"><path d="M101 8 Q99 150 102 292"/><path d="M200 10 Q202 150 198 291"/><path d="M8 100 Q150 102 292 99"/><path d="M9 199 Q150 197 291 201"/></svg>';

export function showMorpion(root, { seed = 1, onTurn = () => {}, onQuit = () => {} } = {}) {
  let match = newMatch(seed);
  let turns = 0;
  let done = false;
  let timer = null;
  let resolveFn;

  const el = document.createElement('div');
  el.className = 'morpion-ov';
  el.innerHTML = `
    <div class="morpion" role="dialog" aria-label="Morpion">
      <div class="mo-head"><span class="mo-title">Morpion</span><span class="mo-score" aria-live="polite"></span></div>
      <p class="mo-msg" aria-live="polite"></p>
      <div class="mo-board">${GRID}<div class="mo-cells"></div></div>
      <div class="mo-foot"><button type="button" class="mo-next" hidden>Continuer</button></div>
    </div>`;
  const cellsEl = el.querySelector('.mo-cells');
  const msgEl = el.querySelector('.mo-msg');
  const scoreEl = el.querySelector('.mo-score');
  const nextBtn = el.querySelector('.mo-next');
  const cells = [];
  for (let i = 0; i < 9; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mo-cell';
    b.setAttribute('aria-label', `Case ${i + 1}`);
    b.addEventListener('click', () => camilleClick(i));
    cellsEl.appendChild(b);
    cells.push(b);
  }

  function finish(finished, quit = false) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    el.remove();
    resolveFn(finished ? { finished, turns, camilleWon: match.winner === 'x', winner: match.winner } : quitResult(turns, quit));
  }

  function say(t) { msgEl.textContent = t; }

  function render(lastCell = -1) {
    cells.forEach((b, i) => {
      const v = match.board[i];
      if (b.dataset.v !== String(v)) {
        b.dataset.v = String(v);
        b.innerHTML = v ? MARKS[v] : '';
        b.classList.toggle('fresh', i === lastCell);
      }
      b.disabled = !!v || match.roundOver || match.turn !== 'x' || done;
    });
    scoreEl.textContent = `Camille ✕ ${match.wins.x}  ·  Enfant ◯ ${match.wins.o}  ·  manche ${match.round}/5`;
  }

  function highlightLine() {
    const w = lineWinner(match.board);
    if (!w) return;
    const line = LINES.find((l) => l.every((i) => match.board[i] === w));
    line.forEach((i) => cells[i].classList.add('win'));
  }

  function afterMove(r, cell) {
    match = r.match;
    render(cell);
    if (!match.roundOver) {
      if (match.turn === 'o') timer = setTimeout(childPlays, CHILD_DELAY);
      else say('À toi, Camille !');
      return;
    }
    highlightLine();
    const w = r.winner;
    if (match.matchOver) {
      say(match.winner === 'x' ? 'Bravo Camille, tu gagnes le match !' : match.winner === 'o' ? "L'enfant gagne le match !" : 'Match nul, bien joué tous les deux !');
      nextBtn.hidden = false;
      nextBtn.focus();
      return;
    }
    say(w === 'x' ? 'Manche pour Camille !' : w === 'o' ? "Manche pour l'enfant !" : 'Égalité !');
    timer = setTimeout(startRound, ROUND_PAUSE);
  }

  function startRound() {
    if (done) return;
    match = nextRound(match);
    cells.forEach((b) => { b.classList.remove('win'); b.dataset.v = ''; });
    render();
    if (match.turn === 'o') { say("L'enfant commence."); timer = setTimeout(childPlays, CHILD_DELAY); } else say('À toi, Camille !');
  }

  function childPlays() {
    if (done || match.roundOver || match.turn !== 'o') return;
    const cell = childMove(match);
    afterMove(play(match, cell), cell);
  }

  function camilleClick(i) {
    if (done || match.roundOver || match.turn !== 'x' || match.board[i]) return;
    turns++;
    afterMove(play(match, i), i);
    try { onTurn(turns); } catch { /* l'horloge est l'affaire de l'appelant */ }
  }

  addQuitCross(el.querySelector('.morpion'), () => { if (match.matchOver) return finish(true); finish(false, true); onQuit(); });
  nextBtn.addEventListener('click', () => finish(true));

  const promise = new Promise((resolve) => { resolveFn = resolve; });
  promise.close = () => finish(false);
  promise.interrupt = () => { say('Un client arrive !'); finish(false); };

  root.appendChild(el);
  render();
  say('À toi, Camille ! Touche une case.');
  return promise;
}
