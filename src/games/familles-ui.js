// Interface du mini-jeu « Les 7 familles de Villers » : table de la cabine de plage, cartes en SVG.
// Camille (joueur 0) touche les cartes d'un adversaire, choisit la famille puis le membre ;
// les trois voisins de cabine jouent seuls, au rythme d'une bulle.
// Contrat commun des mini-jeux : showFamilles résout {finished, turns} à la fin ou à l'abandon,
// onTurn(n, posées) est appelé après chaque demande (familles posées en tout), close() sur la promesse ferme le jeu de l'extérieur.
// cardSvg, backSvg et emblemSvg sont purs (chaînes SVG), testables sous Node.
import { FAMILIES, MEMBERS, newFamilles, ask, botTurn, askPhrase, memberText, cardOf, cardId, canAsk } from './familles.js';
import { addQuitCross, quitResult } from './quit.js';

const SKIN = ['#f1c9a5', '#e0ac7e', '#c68642', '#8d5524', '#f3d2b8', '#a86b3c', '#d9a066'];
const HAIR = ['#6b3e1d', '#2b1d14', '#c58a3a', '#1a1a1a', '#8a4b20', '#3b2416', '#d9b25a'];

/** Emblème de la famille, centré en (x, y), environ 10 unités de large. */
export function emblemSvg(f, x, y) {
  const t = `transform="translate(${x} ${y})"`;
  switch (f) {
    case 0: return `<g ${t}><ellipse rx="4.6" ry="3.4" fill="#f6d32b" stroke="#a88a00" stroke-width="0.7"/><path d="M3.6 -2.6 q2 -2 3 -0.6 q-1.4 1.6 -3 0.6z" fill="#4fa83d"/></g>`;
    case 1: return `<g ${t}><ellipse cx="-0.8" rx="3.8" ry="2.4" fill="#2f7fc1"/><path d="M2.6 0 l2.6 -2.4 v4.8z" fill="#2f7fc1"/><circle cx="-2.6" cy="-0.5" r="0.6" fill="#fff"/></g>`;
    case 2: return `<g ${t}><path d="M-1.6 -2.4 h3.2 l-1.6 7z" fill="#ef7d1a"/><path d="M0 -2.4 l-2 -2.6 M0 -2.4 l0 -3 M0 -2.4 l2 -2.6" stroke="#3f9a2e" stroke-width="1.1" stroke-linecap="round"/></g>`;
    case 3: return `<g ${t}><rect x="-3.2" y="-0.9" width="6.4" height="1.8" fill="#f2e8d0"/><g fill="#f2e8d0" stroke="#8a6a44" stroke-width="0.4"><circle cx="-3.6" cy="-1.2" r="1.3"/><circle cx="-3.6" cy="1.2" r="1.3"/><circle cx="3.6" cy="-1.2" r="1.3"/><circle cx="3.6" cy="1.2" r="1.3"/></g></g>`;
    case 4: return `<g ${t}><circle r="3.6" fill="none" stroke="#fff" stroke-width="2.2"/><circle r="3.6" fill="none" stroke="#d8402f" stroke-width="2.2" stroke-dasharray="2.83 2.83"/></g>`;
    case 5: return `<g ${t}><path d="M-2.6 -0.6 h5.2 l-2.6 6z" fill="#d9a35b"/><circle cy="-2" r="2.9" fill="#f29ac6"/><circle cx="0.8" cy="-4.6" r="0.9" fill="#d8402f"/></g>`;
    default: return `<g ${t}><path d="M-5 0 a5 4.4 0 0 1 10 0z" fill="#ef8a2b"/><path d="M-1.7 0 a1.7 4.4 0 0 1 3.4 0z" fill="#fff"/><path d="M0 0 v5.4" stroke="#6b4a2b" stroke-width="0.8"/></g>`;
  }
}

// Chapeau de la famille (hommes et garçons), posé sur une tête de centre (cx, cy) et de rayon r.
function hat(f, cx, cy, r) {
  const top = cy - r, c = FAMILIES[f].color;
  switch (f) {
    case 0: return `<path d="M${cx - r} ${top + 3} q${r} -${r * 1.1} ${2 * r} 0z" fill="${c}"/><rect x="${cx - r - 2}" y="${top + 2.4}" width="${2 * r + 4}" height="1.6" rx="0.8" fill="${c}"/>`;
    case 1: return `<path d="M${cx - r - 3} ${top + 4} q${r + 3} -${r * 1.6} ${2 * r + 6} 0 l-1 1.6 h-${2 * r + 4}z" fill="#f2c318" stroke="#a88a00" stroke-width="0.5"/>`;
    case 2: return `<ellipse cx="${cx}" cy="${top + 1.6}" rx="${r + 0.6}" ry="${r * 0.42}" fill="${c}"/><circle cx="${cx}" cy="${top - 1.2}" r="0.9" fill="${c}"/>`;
    case 3: return `<ellipse cx="${cx}" cy="${top + 2.4}" rx="${r + 4}" ry="1.6" fill="#d8c08c"/><path d="M${cx - r + 1} ${top + 2.4} q0 -${r * 0.9} ${r - 1} -${r * 0.9} q${r - 1} 0 ${r - 1} ${r * 0.9}z" fill="#d8c08c"/><rect x="${cx - r + 1}" y="${top + 0.6}" width="${2 * r - 2}" height="1.3" fill="${FAMILIES[3].dark}"/>`;
    case 4: return `<path d="M${cx - r} ${top + 2.6} q${r} -${r * 1.2} ${2 * r} 0z" fill="${c}"/><path d="M${cx} ${top + 2} h${r + 4} q-1 1.8 -${r + 4} 1.4z" fill="${c}"/>`;
    case 5: return `<rect x="${cx - r * 0.8}" y="${top - r * 0.9}" width="${r * 1.6}" height="${r * 1.2}" rx="1" fill="#fff" stroke="#ccc" stroke-width="0.4"/><ellipse cx="${cx}" cy="${top - r * 0.9}" rx="${r}" ry="${r * 0.45}" fill="#fff" stroke="#ccc" stroke-width="0.4"/>`;
    default: return `<ellipse cx="${cx}" cy="${top + 2.6}" rx="${r + 5}" ry="1.8" fill="#e8c873"/><path d="M${cx - r + 1} ${top + 2.6} q0 -${r} ${r - 1} -${r} q${r - 1} 0 ${r - 1} ${r}z" fill="#e8c873"/><rect x="${cx - r + 1}" y="${top + 1}" width="${2 * r - 2}" height="1.2" fill="${c}"/>`;
  }
}

// Portrait du membre m de la famille f, dans le médaillon de centre (30, 42).
function portrait(f, m) {
  const fam = FAMILIES[f], skin = SKIN[f], old = m < 2, kid = m >= 4, woman = m % 2 === 1;
  const hair = old ? '#eeeeee' : HAIR[f];
  const r = kid ? 7.4 : 8.6, cx = 30, cy = kid ? 44 : 39;
  let back = '', front = '';
  if (woman) {
    if (m === 1) back += `<circle cx="${cx}" cy="${cy - r - 1}" r="3.4" fill="${hair}"/>`; // chignon
    if (m === 3) back += `<path d="M${cx - r - 1.4} ${cy + r + 2} v-${r + 3} a${r + 1.4} ${r + 1.4} 0 0 1 ${2 * r + 2.8} 0 v${r + 3}z" fill="${hair}"/>`; // cheveux longs
    if (m === 5) back += `<circle cx="${cx - r - 1.6}" cy="${cy + 1}" r="2.6" fill="${hair}"/><circle cx="${cx + r + 1.6}" cy="${cy + 1}" r="2.6" fill="${hair}"/>`; // couettes
  }
  const body = kid
    ? `<path d="M19 61 Q20 ${cy + r + 2} ${cx} ${cy + r + 1} Q40 ${cy + r + 2} 41 61z" fill="${fam.color}"/>`
    : `<path d="M15 61 Q16 ${cy + r + 3} ${cx} ${cy + r + 1.5} Q44 ${cy + r + 3} 45 61z" fill="${fam.color}"/>`;
  const head = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${skin}"/>`;
  // cheveux du dessus
  if (m === 0) front += `<path d="M${cx - r} ${cy - 1} q-0.6 -3 1.6 -4.4 M${cx + r} ${cy - 1} q0.6 -3 -1.6 -4.4" stroke="${hair}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  else front += `<path d="M${cx - r} ${cy - 0.6} a${r} ${r} 0 0 1 ${2 * r} 0 q-${r} -${r * 0.55} -${2 * r} 0z" fill="${hair}"/>`;
  // yeux et sourire
  const ey = cy - 0.6, ex = kid ? 2.6 : 3;
  front += `<circle cx="${cx - ex}" cy="${ey}" r="0.95" fill="#222"/><circle cx="${cx + ex}" cy="${ey}" r="0.95" fill="#222"/>`;
  front += `<path d="M${cx - 2.6} ${cy + 3} q2.6 2.4 5.2 0" stroke="#7a2e1e" stroke-width="0.9" fill="none" stroke-linecap="round"/>`;
  if (m === 0) front += `<path d="M${cx - 3.6} ${cy + 2.2} q1.8 -1.4 3.6 0 q1.8 -1.4 3.6 0" stroke="#eee" stroke-width="1.5" fill="none" stroke-linecap="round"/>`; // moustache
  if (m === 1) front += `<g fill="none" stroke="#333" stroke-width="0.6"><circle cx="${cx - 3}" cy="${ey}" r="2.1"/><circle cx="${cx + 3}" cy="${ey}" r="2.1"/><path d="M${cx - 0.9} ${ey} h1.8"/></g>`; // lunettes
  if (m === 2) front += `<path d="M${cx - r + 1.6} ${cy + 2} q${r - 1.6} ${r + 1} ${2 * r - 3.2} 0 q-${r - 1.6} 3 -${2 * r - 3.2} 0z" fill="${hair}"/>`; // barbe
  if (m === 4) front += `<g fill="#c0653d" opacity="0.7"><circle cx="${cx - 3.6}" cy="${cy + 1.6}" r="0.5"/><circle cx="${cx - 2.6}" cy="${cy + 2.2}" r="0.5"/><circle cx="${cx + 3.6}" cy="${cy + 1.6}" r="0.5"/><circle cx="${cx + 2.6}" cy="${cy + 2.2}" r="0.5"/></g>`; // taches de rousseur
  // chapeau de la famille (garçons et hommes), nœud de la couleur de la famille (femmes et filles)
  const top = woman
    ? `<g transform="translate(${cx + r * 0.62} ${cy - r * 0.78})"><path d="M0 0 l-3 -2 v4z M0 0 l3 -2 v4z" fill="${fam.color}" stroke="${fam.dark}" stroke-width="0.4"/><circle r="0.9" fill="${fam.dark}"/></g>`
    : hat(f, cx, cy, r);
  return back + body + head + front + top;
}

/** Carte face visible (chaîne SVG). */
export function cardSvg(card) {
  const {family: f, member: m} = cardOf(card), fam = FAMILIES[f], name = fam.name;
  const fit = name.length > 8 ? ` textLength="50" lengthAdjust="spacingAndGlyphs"` : '';
  const dots = MEMBERS.map((_, i) => `<circle cx="${15 + i * 6}" cy="80" r="1.6" fill="${i === m ? fam.color : '#ddd'}"/>`).join('');
  return `<svg class="fam-card-svg" viewBox="0 0 60 86" aria-label="${name}, ${memberText(m)}">`
    + `<rect x="1" y="1" width="58" height="84" rx="6" fill="#fffdf5" stroke="${fam.color}" stroke-width="2"/>`
    + `<rect x="4" y="4" width="52" height="12" rx="3" fill="${fam.color}"/>`
    + `<text x="30" y="12.6" text-anchor="middle" font-size="8" font-weight="800" fill="#fff" font-family="Trebuchet MS, Arial, sans-serif"${fit}>${name}</text>`
    + `<circle cx="30" cy="42" r="21" fill="${fam.color}" opacity="0.22"/>`
    + `<g>${portrait(f, m)}</g>`
    + `<circle cx="50" cy="24" r="6" fill="#fff" stroke="${fam.color}" stroke-width="0.8"/>${emblemSvg(f, 50, 24)}`
    + `<text x="30" y="72" text-anchor="middle" font-size="7.6" font-weight="700" fill="${fam.dark}" font-family="Trebuchet MS, Arial, sans-serif">${memberText(m)}</text>`
    + dots + '</svg>';
}

/** Dos de carte : rayures de cabine de plage et citron. */
export function backSvg() {
  const stripes = [0, 1, 2, 3, 4].map((i) => `<rect x="${6 + i * 10}" y="4" width="5" height="78" fill="#fff" opacity="0.9"/>`).join('');
  return `<svg class="fam-back-svg" viewBox="0 0 60 86"><rect x="1" y="1" width="58" height="84" rx="6" fill="#1f5c9e" stroke="#fff" stroke-width="2"/>${stripes}`
    + `<circle cx="30" cy="43" r="13" fill="#1f5c9e" stroke="#fff" stroke-width="1.6"/>`
    + `<text x="30" y="49.5" text-anchor="middle" font-size="18" font-weight="900" fill="#ffd34e" font-family="Trebuchet MS, Arial, sans-serif">7</text></svg>`;
}

const chip = (f) => `<svg class="fam-chip" viewBox="-7 -7 14 14" aria-label="famille ${FAMILIES[f].name}"><circle r="6.6" fill="#fff" stroke="${FAMILIES[f].color}" stroke-width="1.2"/>${emblemSvg(f, 0, 0)}</svg>`;

/** Mini-jeu dans root (le #ui). delay : facteur du rythme des joueurs automatiques (0 pour les essais). */
export function showFamilles(root, {seed = 1, onTurn, onQuit, delay = 1} = {}) {
  let g = newFamilles(seed), busy = false, target = null, resolve, closed = false;
  const timers = new Set();
  const wait = (ms) => new Promise((r) => { const t = setTimeout(() => { timers.delete(t); r(); }, ms * delay); timers.add(t); });

  const ov = document.createElement('div');
  ov.className = 'ov familles';
  ov.innerHTML = `<div class="fam-table">
    <header class="fam-head"><span class="fam-logo"><svg viewBox="-7 -7 14 14">${emblemSvg(0, 0, 0)}</svg>Les 7 familles de Villers</span></header>
    <div class="fam-opps">${[1, 2, 3].map((i) => `<button class="fam-opp" data-p="${i}"><span class="fam-name">${g.players[i].name}</span>
      <span class="fam-backs"></span><span class="fam-posed"></span><span class="fam-bubble" hidden></span></button>`).join('')}</div>
    <div class="fam-mid"><div class="fam-deck">${backSvg()}<b></b></div><p class="fam-msg"></p><div class="fam-mine"><span class="fam-posed"></span></div></div>
    <div class="fam-me"><span class="fam-bubble" hidden></span><div class="fam-hand"></div></div>
    <div class="fam-pick" hidden></div>
    <div class="fam-end" hidden></div>
  </div>`;
  root.appendChild(ov);
  const $ = (s) => ov.querySelector(s);
  const opp = (i) => ov.querySelector(`.fam-opp[data-p="${i}"]`);
  const bubbleOf = (i) => (i === 0 ? $('.fam-me .fam-bubble') : opp(i).querySelector('.fam-bubble'));

  function render(fresh) {
    for (let i = 1; i <= 3; i++) {
      const p = g.players[i], el = opp(i);
      el.querySelector('.fam-backs').innerHTML = p.hand.map(() => backSvg()).join('');
      el.querySelector('.fam-posed').innerHTML = p.families.map(chip).join('');
      el.classList.toggle('turn', !g.over && g.turn === i);
      el.classList.toggle('can', !g.over && g.turn === 0 && !busy && p.hand.length > 0);
      el.disabled = !(g.turn === 0 && !busy && p.hand.length > 0);
      el.style.setProperty('--n', Math.max(1, p.hand.length));
    }
    const hand = [...g.players[0].hand].sort((a, b) => a - b);
    const h = $('.fam-hand');
    h.style.setProperty('--n', Math.max(1, hand.length));
    h.innerHTML = hand.map((c) => `<span class="fam-card${c === fresh ? ' new' : ''}" data-c="${c}">${cardSvg(c)}</span>`).join('');
    $('.fam-mine .fam-posed').innerHTML = g.players[0].families.map(chip).join('');
    $('.fam-deck b').textContent = g.deck.length;
    $('.fam-deck').classList.toggle('empty', !g.deck.length);
    $('.fam-me').classList.toggle('turn', !g.over && g.turn === 0);
  }
  const say = (i, text) => { const b = bubbleOf(i); b.textContent = text; b.hidden = false; };
  const hush = () => ov.querySelectorAll('.fam-bubble').forEach((b) => { b.hidden = true; });
  const msg = (text) => { $('.fam-msg').textContent = text; };

  function finish(finished, quit = false) {
    if (closed) return;
    closed = true;
    timers.forEach(clearTimeout); timers.clear();
    ov.remove();
    resolve(finished ? {finished, turns: g.turns} : quitResult(g.turns, quit));
  }

  // Une demande jouée (par Camille ou un voisin), racontée en deux bulles.
  async function play(from, to, f, m, res) {
    hush();
    say(from, askPhrase(f, m));
    opp(to)?.classList.add('asked');
    if (to === 0) $('.fam-me').classList.add('asked');
    await wait(from === 0 ? 900 : 1500);
    if (closed) return;
    opp(to)?.classList.remove('asked'); $('.fam-me').classList.remove('asked');
    if (res.got) say(to, to === 0 ? 'Tiens, la voilà !' : 'Bonne pioche !');
    else say(to, 'Pas de chance, pioche !');
    g = res.game;
    onTurn?.(g.turns, g.players.reduce((n, p) => n + p.families.length, 0)); // demandes jouées, familles posées
    render(from === 0 ? (res.got || res.lucky ? cardId(f, m) : res.drawn) : undefined);
    await wait(1000);
    if (closed) return;
    if (res.lucky) { say(from, 'Bonne pioche ! Je rejoue.'); await wait(1000); }
    if (res.completed !== undefined) {
      say(from, from === 0 ? 'Famille complète !' : `Famille ${FAMILIES[res.completed].name} complète !`);
      await wait(1200);
    }
  }

  async function loop() {
    while (!closed && !g.over && g.turn !== 0) {
      busy = true; render();
      msg(`À ${g.players[g.turn].name} de jouer…`);
      await wait(500);
      if (closed) return;
      const who = g.turn, {game, ask: a} = botTurn(g, who), name = g.players[who].name;
      msg(a.target === 0 ? `${name} te demande une carte !` : `${name} demande à ${g.players[a.target].name}`);
      await play(who, a.target, a.family, a.member, {...a, game});
    }
    if (closed) return;
    busy = false; hush();
    if (g.over) return end();
    render();
    msg('À toi ! Touche les cartes d\'un joueur.');
  }

  function end() {
    render();
    const n = g.players[0].families.length, best = g.winners;
    const won = best.includes(0);
    const title = won ? (best.length > 1 ? 'Égalité, bravo !' : 'Bravo, tu as gagné !') : `${g.players[best[0]].name} a gagné !`;
    $('.fam-end').innerHTML = `<div class="box"><h2>${title}</h2>
      <ul>${g.players.map((p, i) => `<li class="${best.includes(i) ? 'win' : ''}"><b>${i === 0 ? 'Toi' : p.name}</b> <span>${p.families.map(chip).join('')}</span></li>`).join('')}</ul>
      <p>${n ? `Tu as posé ${n} famille${n > 1 ? 's' : ''}.` : 'Merci pour la partie !'}</p>
      <button class="btn fam-done">Retour au stand</button></div>`;
    $('.fam-end').hidden = false;
    $('.fam-done').addEventListener('click', () => finish(true));
  }

  // Choix de la demande : famille (parmi celles de la main), puis membre manquant.
  function pickFamily() {
    const hand = g.players[0].hand, fams = [...new Set(hand.map((c) => cardOf(c).family))].sort((a, b) => a - b);
    if (fams.length === 1) return pickMember(fams[0], false);
    const box = $('.fam-pick');
    box.innerHTML = `<div class="box"><h2>Demander à ${g.players[target].name}</h2><p>Quelle famille ?</p>
      <div class="fam-fams">${fams.map((f) => `<button class="fam-fam" data-f="${f}" style="--c:${FAMILIES[f].color}">${chip(f)}<span>${FAMILIES[f].name}</span></button>`).join('')}</div>
      <button class="btn alt fam-cancel">Annuler</button></div>`;
    box.hidden = false;
  }
  function pickMember(f, back = true) {
    const hand = g.players[0].hand, box = $('.fam-pick');
    const missing = MEMBERS.map((_, m) => m).filter((m) => !hand.includes(cardId(f, m)));
    box.innerHTML = `<div class="box"><h2>Demander à ${g.players[target].name}</h2><p>Famille ${FAMILIES[f].name} : qui veux-tu ?</p>
      <div class="fam-members">${missing.map((m) => `<button class="fam-member" data-f="${f}" data-m="${m}">${cardSvg(cardId(f, m))}</button>`).join('')}</div>
      <div class="row">${back ? '<button class="btn alt fam-back">Retour</button>' : ''}<button class="btn alt fam-cancel">Annuler</button></div></div>`;
    box.hidden = false;
  }
  const closePick = () => { $('.fam-pick').hidden = true; target = null; ov.querySelectorAll('.fam-opp.sel').forEach((e) => e.classList.remove('sel')); };

  ov.addEventListener('click', async (e) => {
    const el = e.target.closest('button');
    if (!el || closed) return;
    e.stopPropagation();
    if (el.classList.contains('fam-opp')) {
      if (busy || g.turn !== 0 || g.over) return;
      target = +el.dataset.p;
      el.classList.add('sel');
      return pickFamily();
    }
    if (el.classList.contains('fam-cancel')) return closePick();
    if (el.classList.contains('fam-back')) return pickFamily();
    if (el.classList.contains('fam-fam')) return pickMember(+el.dataset.f);
    if (el.classList.contains('fam-member')) {
      const f = +el.dataset.f, m = +el.dataset.m, to = target;
      if (!canAsk(g, 0, to, f, m)) return closePick();
      closePick();
      busy = true; render(); msg('');
      await play(0, to, f, m, ask(g, 0, to, f, m));
      return loop();
    }
  });

  addQuitCross($('.fam-table'), () => { if (g.over) return finish(true); onQuit?.(); finish(false, true); });
  const promise = new Promise((r) => { resolve = r; });
  promise.close = () => finish(false);
  render();
  loop();
  return promise;
}
