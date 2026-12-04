// Business Intelligence : recette, bénéfice et stocks par jour (CDC § 16).
// biSeries, chartFindings et franzChartComment sont purs (testés sous Node) ; showBI dessine deux graphes sur canvas.
import { formatDate, isWeekend } from '../sim/calendar.js';
import { euros } from './hud.js';

const round2 = (x) => Math.round(x * 100) / 100;
const sum = (a) => a.reduce((s, x) => s + x, 0);
const LINE_MAX = 42;

/** Météo d'un jour : maximum, pluie (au moins 2 tranches pluvieuses) et symbole. */
function weatherOf(state, day) {
  const slots = state.weather?.[day - 1]?.slots ?? [];
  const temp = slots.length ? Math.max(...slots.map((s) => s.temp)) : 20;
  const rain = slots.filter((s) => s.rain).length >= 2;
  return { temp, rain, kind: rain ? 'rain' : temp < 20 ? 'cloud' : 'sun' };
}

/**
 * Série du jour 1 au dernier jour joué. profit = recette + pourboires − coûts (marchandises, publicités, frais).
 * marks : 'event' (eventsOf non vide), 'ad' (publicité du jour), 'buy' (report.bought non vide), 'special' (report.special).
 * stock : report.stockEnd, ou null (rapport V1.2).
 */
export function biSeries(state, { eventsOf = () => [] } = {}) {
  const days = state.history.map((r) => {
    const w = weatherOf(state, r.day);
    const revenue = round2(r.revenue + (r.tips ?? 0));
    const marks = [];
    if (eventsOf(r.day)?.length) marks.push('event');
    if (state.ads?.some((a) => a.day === r.day)) marks.push('ad');
    if (r.bought?.length) marks.push('buy');
    if (r.special) marks.push('special');
    return {
      day: r.day, revenue, profit: round2(revenue - r.costs.total), temp: w.temp, rain: w.rain, kind: w.kind,
      sold: r.glassesSold, lost: r.clientsLost, lostPrice: r.lostReasons?.price ?? 0, lostStock: r.lostReasons?.stock ?? 0,
      weekend: isWeekend(r.day),
      price: r.price ?? (r.glassesSold > 0 ? round2(r.revenue / r.glassesSold) : state.price ?? 0),
      stock: r.stockEnd ? { ...r.stockEnd } : null, marks,
    };
  });
  return { days };
}

/** Coupe un texte en lignes de 42 caractères au plus. */
function wrap(text) {
  const lines = []; let cur = '';
  for (const w of text.split(' ')) {
    if (cur && (cur + ' ' + w).length > LINE_MAX) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) lines.push(cur);
  return lines.join('\n');
}

const mean = (a, k = 'revenue') => sum(a.map((d) => d[k])) / a.length;
/** a nettement au-dessus de b (moyenne de k) : au moins `ratio` fois, et d'au moins `gap` euros. */
const above = (a, b, k, ratio, gap) => mean(a, k) >= ratio * Math.max(0, mean(b, k)) && mean(a, k) - mean(b, k) >= gap;

/**
 * Constats vrais sur la série de l'été : [{id, text}], text en 3 lignes de 42 caractères au plus.
 * Soleil contre pluie, week-end contre semaine (jours secs), publicité, Jour spécial rentable ou non,
 * prix trop haut (clients perdus pour le prix), ruptures fréquentes.
 */
export function chartFindings(series) {
  const days = series.days, out = [];
  const add = (id, text) => out.push({ id, text: wrap(text) });
  const sun = days.filter((d) => !d.rain && d.temp >= 24), rain = days.filter((d) => d.rain);
  if (sun.length >= 3 && rain.length >= 3 && mean(sun) >= 5 && mean(sun) >= 1.5 * mean(rain))
    add('soleil', 'Regarde : tes meilleurs jours sont les jours de grand soleil.');
  const dry = days.filter((d) => !d.rain);
  const we = dry.filter((d) => d.weekend), wk = dry.filter((d) => !d.weekend);
  if (we.length >= 2 && wk.length >= 3 && above(we, wk, 'revenue', 1.3, 5))
    add('weekend', 'Le week-end, tu vends bien plus qu’en semaine : prévois du stock le vendredi soir.');
  const ad = dry.filter((d) => d.marks.includes('ad')), noAd = dry.filter((d) => !d.marks.includes('ad'));
  if (ad.length >= 2 && noAd.length >= 3 && above(ad, noAd, 'revenue', 1.2, 5))
    add('pub', 'Tes jours de publicité rapportent plus que les autres : la pub paie.');
  const sp = days.filter((d) => d.marks.includes('special')), plain = dry.filter((d) => !d.marks.includes('special'));
  if (sp.length >= 1 && plain.length >= 3) {
    if (above(sp, plain, 'profit', 1.1, 3)) add('special+', 'Tes Jours spéciaux rapportent plus que tes jours ordinaires : bonne idée !');
    else if (mean(sp, 'profit') <= mean(plain, 'profit') - 3) add('special-', 'Tes Jours spéciaux rapportent moins que tes jours ordinaires : choisis-les mieux.');
  }
  const lostPrice = sum(days.map((d) => d.lostPrice));
  const arrivals = sum(days.map((d) => d.sold + Math.max(d.lost ?? 0, d.lostPrice + d.lostStock)));
  if (days.length >= 3 && lostPrice >= 15 && lostPrice >= 0.2 * arrivals)
    add('prix', 'Beaucoup de passants repartent sans verre : ton prix est trop haut pour eux.');
  const short = days.filter((d) => d.lostStock >= 5).length;
  if (short >= 3 && short >= 0.25 * days.length)
    add('rupture', 'Tu tombes souvent en rupture de stock : commande un peu plus chaque soir.');
  return out;
}

/**
 * Commentaire de Franz sur le graphe, ou null : un constat vrai, tiré selon la série (nombre de jours joués),
 * jamais le même que le précédent (opts.last, texte du dernier commentaire).
 */
export function franzChartComment(series, { last = null } = {}) {
  const pool = chartFindings(series).filter((f) => f.text !== last);
  return pool.length ? pool[series.days.length % pool.length].text : null;
}

// ---------- DOM et canvas ----------

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const COL = { revenue: '#257de0', profit: '#00b894', loss: '#ec4647', ink: '#2a2a2a', muted: '#6b6b6b', grid: 'rgba(0,0,0,0.12)', face: '#f6f3ea' };
// Stocks : créneaux 1 à 4 de la palette, dans l'ordre, avec un tireté propre à chaque courbe (encodage secondaire).
const STOCKS = [
  ['lemonsKg', 'Citrons', '#257de0', []], ['sugarKg', 'Sucre', '#f47230', [6, 3]],
  ['cups', 'Gobelets', '#00b894', [2, 3]], ['iceKg', 'Glace', '#f2a600', [10, 3, 2, 3]],
];
const MARKS = { event: 'Événement', ad: 'Publicité', buy: 'Achat', special: 'Jour spécial' };
const PAD_L = 46, PAD_R = 8;
let DAY_W = 24; // largeur d'un jour, recalculée à chaque dessin

function drawMark(g, kind, x, y) {
  g.beginPath();
  if (kind === 'event') { g.moveTo(x, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.lineTo(x - 4, y); g.closePath(); }
  else if (kind === 'ad') g.rect(x - 3.5, y - 3.5, 7, 7);
  else if (kind === 'buy') { g.moveTo(x, y - 4); g.lineTo(x + 4, y + 3.5); g.lineTo(x - 4, y + 3.5); g.closePath(); }
  else g.arc(x, y, 4, 0, Math.PI * 2);
  g.fill();
}

function drawWeather(g, kind, x, y) {
  g.save(); g.lineWidth = 1.6; g.lineCap = 'round';
  if (kind === 'sun') {
    g.fillStyle = '#f2a600'; g.strokeStyle = '#f2a600';
    g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(x + Math.cos(a) * 5.5, y + Math.sin(a) * 5.5); g.lineTo(x + Math.cos(a) * 7.5, y + Math.sin(a) * 7.5); g.stroke(); }
  } else {
    g.fillStyle = kind === 'rain' ? '#7d858f' : '#aab2bb';
    g.beginPath(); g.arc(x - 3, y, 3.5, 0, 7); g.arc(x + 1.5, y - 2, 4.5, 0, 7); g.arc(x + 4, y + 0.5, 3, 0, 7); g.fill();
    if (kind === 'rain') { g.strokeStyle = '#257de0'; for (const dx of [-3, 1, 5]) { g.beginPath(); g.moveTo(x + dx, y + 5); g.lineTo(x + dx - 1.2, y + 8); g.stroke(); } }
  }
  g.restore();
}

function setupCanvas(cv, w, h) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.font = '11px "Segoe UI", Arial, sans-serif';
  return g;
}

/** Axe vertical de 0 à max (ou de min à max), avec 4 graduations. */
function niceMax(v) {
  if (v <= 0) return 10;
  const p = 10 ** Math.floor(Math.log10(v)); const f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

function drawMoney(g, days, w, h, sel) {
  const top = 14, wxH = 22, markH = 16, bottom = top + 0, plotH = h - top - wxH - markH - 18;
  const hiRaw = Math.max(...days.map((d) => Math.max(d.revenue, d.profit)), 1);
  const loRaw = Math.min(0, ...days.map((d) => d.profit));
  const step = niceMax((hiRaw - loRaw) / 4 * 0.999) ;
  const maxV = Math.ceil(hiRaw / step) * step, lo = Math.floor(loRaw / step) * step;
  const y = (v) => top + (maxV - v) / (maxV - lo) * plotH;
  g.clearRect(0, 0, w, h);
  g.textBaseline = 'middle'; g.fillStyle = COL.muted; g.strokeStyle = COL.grid; g.lineWidth = 1; g.textAlign = 'right';
  const n = Math.round((maxV - lo) / step);
  for (let i = 0; i <= n; i++) {
    const v = lo + step * i, yy = Math.round(y(v)) + 0.5;
    g.beginPath(); g.moveTo(PAD_L, yy); g.lineTo(w - PAD_R, yy); g.stroke();
    g.fillText(euros(v, 0), PAD_L - 6, yy);
  }
  g.strokeStyle = COL.muted; g.beginPath(); g.moveTo(PAD_L, Math.round(y(0)) + 0.5); g.lineTo(w - PAD_R, Math.round(y(0)) + 0.5); g.stroke();
  const bw = Math.max(3, Math.min(14, DAY_W / 2 - 3));
  days.forEach((d, i) => {
    const cx = PAD_L + DAY_W * (i + 0.5);
    if (sel === i) { g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(cx - DAY_W / 2, top, DAY_W, plotH); }
    const bar = (x, v, color) => {
      const y0 = y(0), y1 = y(v), r = Math.min(4, bw / 2, Math.abs(y1 - y0));
      if (Math.abs(y1 - y0) < 0.5) return;
      g.fillStyle = color; g.beginPath();
      if (v >= 0) { g.moveTo(x, y0); g.lineTo(x, y1 + r); g.quadraticCurveTo(x, y1, x + r, y1); g.lineTo(x + bw - r, y1); g.quadraticCurveTo(x + bw, y1, x + bw, y1 + r); g.lineTo(x + bw, y0); }
      else { g.moveTo(x, y0); g.lineTo(x, y1 - r); g.quadraticCurveTo(x, y1, x + r, y1); g.lineTo(x + bw - r, y1); g.quadraticCurveTo(x + bw, y1, x + bw, y1 - r); g.lineTo(x + bw, y0); }
      g.closePath(); g.fill();
    };
    bar(cx - bw - 1, d.revenue, COL.revenue);
    bar(cx + 1, d.profit, d.profit < 0 ? COL.loss : COL.profit);
    const my = top + plotH + 12;
    g.fillStyle = COL.ink;
    d.marks.forEach((m, k) => drawMark(g, m, cx + (k - (d.marks.length - 1) / 2) * 9, my));
    drawWeather(g, d.kind, cx, top + plotH + markH + 12);
    if (d.day === 1 || d.day % 5 === 0 || days.length <= 12) { g.fillStyle = COL.muted; g.textAlign = 'center'; g.fillText(String(d.day), cx, h - 6); }
  });
}

function drawStocks(g, days, w, h, sel) {
  const top = 14, plotH = h - top - 22;
  g.clearRect(0, 0, w, h);
  g.textBaseline = 'middle'; g.lineWidth = 1; g.strokeStyle = COL.grid; g.fillStyle = COL.muted; g.textAlign = 'right';
  const y = (p) => top + (1 - p) * plotH;
  for (let i = 0; i <= 4; i++) { const yy = Math.round(y(i / 4)) + 0.5; g.beginPath(); g.moveTo(PAD_L, yy); g.lineTo(w - PAD_R, yy); g.stroke(); g.fillText(`${i * 25} %`, PAD_L - 6, yy); }
  const known = days.filter((d) => d.stock);
  if (!known.length) { g.textAlign = 'center'; g.fillText('Les stocks de fin de journée apparaîtront ici.', w / 2, top + plotH / 2); return; }
  if (sel != null) { g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(PAD_L + DAY_W * sel, top, DAY_W, plotH); }
  STOCKS.forEach(([key, name, color, dash]) => {
    const max = Math.max(...known.map((d) => d.stock[key]), 1e-9);
    g.strokeStyle = color; g.lineWidth = 2; g.lineJoin = 'round'; g.setLineDash(dash); g.beginPath();
    let pen = false, last = null;
    days.forEach((d, i) => {
      if (!d.stock) { pen = false; return; }
      const x = PAD_L + DAY_W * (i + 0.5), yy = y(d.stock[key] / max);
      if (pen) g.lineTo(x, yy); else g.moveTo(x, yy);
      pen = true; last = [x, yy];
    });
    g.stroke(); g.setLineDash([]);
    if (last) { g.fillStyle = color; g.strokeStyle = COL.face; g.lineWidth = 2; g.beginPath(); g.arc(last[0], last[1], 4, 0, 7); g.stroke(); g.fill(); }
  });
  g.fillStyle = COL.muted; g.textAlign = 'center'; g.textBaseline = 'middle';
  days.forEach((d, i) => { if (d.day === 1 || d.day % 5 === 0 || days.length <= 12) g.fillText(String(d.day), PAD_L + DAY_W * (i + 0.5), h - 6); });
}

function detailHtml(d) {
  const wx = d.rain ? 'pluie' : d.temp < 20 ? 'nuageux' : 'soleil';
  return `<b>${esc(formatDate(d.day))}</b> · ${wx}, ${Math.round(d.temp)} °C · ${d.sold} verres vendus · ${d.lost} clients perdus · verre à ${euros(d.price)}`
    + ` · recette ${euros(d.revenue)} · bénéfice ${euros(d.profit)}` + (d.marks.length ? ` · ${d.marks.map((m) => MARKS[m]).join(', ').toLowerCase()}` : '');
}

/**
 * Ouvre le panneau ; la promesse se résout à la fermeture. promesse.close() ferme depuis l'extérieur.
 * ctx.eventsOf(day) : événements d'un jour (A1) ; ctx.franz(texte) : poste le commentaire dans le téléphone.
 */
export function showBI(root, state, ctx = {}) {
  const series = biSeries(state, ctx);
  const days = series.days;
  const o = document.createElement('div');
  o.className = 'ov bi';
  const legend = (items) => `<ul class="bi-leg">${items.join('')}</ul>`;
  const sw = (c, t, dash) => (dash
    ? `<li><svg class="bi-ln" viewBox="0 0 24 4" aria-hidden="true"><path d="M0 2H24" stroke="${c}" stroke-width="2.5" stroke-dasharray="${dash.join(' ')}"/></svg>${t}</li>`
    : `<li><i class="sw" style="--c:${c}"></i>${t}</li>`);
  o.innerHTML = `<div class="sheet bi-sheet" role="dialog" aria-label="Business Intelligence">
    <div class="bi-head"><h2>Business Intelligence</h2><button type="button" class="btn bi-close">Fermer</button></div>
    ${days.length ? `<div class="bi-scroll"><div class="bi-inner">
      <h3>Recette et bénéfice par jour</h3>
      ${legend([sw(COL.revenue, 'Recette'), sw(COL.profit, 'Bénéfice'), sw(COL.loss, 'Perte'),
        ...Object.entries(MARKS).map(([k, t]) => `<li><svg class="bi-mk" viewBox="-6 -6 12 12" aria-hidden="true"><path d="${{ event: 'M0-5 5 0 0 5-5 0z', ad: 'M-4-4h8v8h-8z', buy: 'M0-5 5 4h-10z', special: 'M-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0' }[k]}"/></svg>${t}</li>`)])}
      <canvas class="bi-money" aria-label="Recette et bénéfice par jour"></canvas>
      <h3>Stocks à la fermeture <small>(100 % = le plus haut niveau de l'été)</small></h3>
      ${legend(STOCKS.map(([, n, c, d]) => sw(c, n, d.length ? d : null)))}
      <canvas class="bi-stocks" aria-label="Stocks par jour"></canvas>
    </div></div>
    <p class="bi-detail" aria-live="polite">Touche un jour pour voir son détail.</p>` : '<p class="bi-empty">Rien à montrer pour l\'instant : les graphes se remplissent après la première journée.</p>'}
  </div>`;
  root.appendChild(o);
  let done;
  const promise = new Promise((res) => { done = res; });
  let ro = null;
  const close = () => { if (!o.isConnected) return; ro?.disconnect(); o.remove(); document.removeEventListener('keydown', onKey, true); done(); };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  o.querySelector('.bi-close').addEventListener('click', close);
  o.addEventListener('pointerdown', (e) => { if (e.target === o) close(); });
  promise.close = close;
  if (!days.length) return promise;

  const mc = o.querySelector('.bi-money'), sc = o.querySelector('.bi-stocks'), detail = o.querySelector('.bi-detail');
  const scroll = o.querySelector('.bi-scroll');
  let sel = null, lastW = -1;
  const draw = () => {
    lastW = scroll.clientWidth;
    DAY_W = Math.max(24, (scroll.clientWidth - PAD_L - PAD_R) / days.length); // pleine largeur ; défilement au-delà de 24 px par jour
    const w = PAD_L + PAD_R + DAY_W * days.length;
    const hm = Math.max(200, Math.min(300, o.clientHeight * 0.4)), hs = Math.max(130, Math.min(220, o.clientHeight * 0.26));
    drawMoney(setupCanvas(mc, w, hm), days, w, hm, sel);
    drawStocks(setupCanvas(sc, w, hs), days, w, hs, sel);
  };
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - r.left - PAD_L) / DAY_W);
    if (i < 0 || i >= days.length) return;
    sel = i; detail.innerHTML = detailHtml(days[i]); draw();
  };
  mc.addEventListener('pointerdown', pick); sc.addEventListener('pointerdown', pick);
  draw();
  scroll.scrollLeft = scroll.scrollWidth;
  // largeur remesurée après la mise en page (barre de défilement apparue) et à chaque redimensionnement : graphes pleine largeur
  // redessin à l'image suivante : pas de boucle de ResizeObserver (le canvas redimensionné change la mise en page)
  let queued = false;
  ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    if (queued || scroll.clientWidth === lastW) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!o.isConnected || scroll.clientWidth === lastW) return;
      draw(); scroll.scrollLeft = scroll.scrollWidth;
    });
  }) : null;
  ro?.observe(scroll);
  const text = franzChartComment(series);
  if (text) ctx.franz?.(text);
  return promise;
}
