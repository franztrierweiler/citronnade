// Démonstration temporaire de la scène (remplacée par la boucle de jeu, tâche 16).
// Paramètres d'adresse : ?h=21.5 (heure figée), &stand=0..5, &day=1..62, &w=sun|cloud|rain, &fps=1 (mesures), &bench=1 (banc d'essai), &clients=0 (sans file).
import { createScene } from './render/scene.js';

const q = new URLSearchParams(location.search), ui = document.getElementById('ui');
const showError = (msg) => { const p = document.createElement('pre'); p.style.cssText = 'color:#f55;background:#000c;margin:0;padding:4px'; p.textContent = msg; ui.appendChild(p); };
addEventListener('error', (e) => showError(String(e.message)));
addEventListener('unhandledrejection', (e) => showError(String(e.reason)));

const SLOTS = {sun:{temp:28, rain:false}, cloud:{temp:18, rain:false}, rain:{temp:17, rain:true}};
const slot = SLOTS[q.get('w')] || SLOTS.sun, weather = {slots:[slot, slot, slot]};
const fixed = q.has('h') ? (Number(q.get('h')) - 9) * 60 : null;
const day = Number(q.get('day')) || 1, stand = Number(q.get('stand')) || 0;

// chronologie factice de 20 clients : arrivées toutes les 3 minutes, service de 4 minutes, un sur cinq repart
function fakeTimeline(m0) {
  const ev = [], reasons = ['price', 'stock', 'wait']; let free = 0;
  for (let i = 0; i < 20; i++) {
    const t = m0 - 40 + i * 3; ev.push({t, type:'arrive', clientId:i + 1});
    if (i % 5 === 4) ev.push({t:t + 3, type:'leave', clientId:i + 1, reason:reasons[(i / 5 | 0) % 3]});
    else { free = Math.max(free, t) + 4; ev.push({t:free, type:'buy', clientId:i + 1, qty:1}); }
  }
  return ev.sort((a, b) => a.t - b.t);
}

const scene = createScene(document.getElementById('scene'));
scene.setDay(weather, stand, day);
scene.setTimeline(q.get('clients') === '0' ? [] : fakeTimeline(fixed ?? 300));
const label = document.createElement('div'); label.style.cssText = 'position:absolute;left:8px;top:8px;font:14px monospace;background:#0008;padding:2px 6px'; ui.appendChild(label);
// ?bench=1 : 300 images dessinées d'affilée, temps moyen par image (horloge murale)
if (q.has('bench')) {
  const m0 = fixed ?? 300; scene.draw(m0); const w0 = Date.now();
  for (let i = 0; i < 300; i++) scene.draw(m0 + (i % 30) / 10);
  const p = document.createElement('div'); p.style.cssText = 'position:absolute;left:8px;top:30px;font:14px monospace;background:#000a;padding:2px 6px';
  p.textContent = `banc : ${((Date.now() - w0) / 300).toFixed(2)} ms par image`; ui.appendChild(p);
}
const t0 = performance.now();
function frame(now) {
  // sans heure figée : de 9 h à 23 h en 60 secondes
  const minute = fixed ?? ((now - t0) / 60000 * 840) % 840;
  scene.draw(minute);
  const h = 9 + minute / 60, s = scene.stats;
  label.textContent = `jour ${day} · stand ${stand} · ${Math.floor(h)} h ${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`
    + (q.has('fps') ? ` · ${s.fps.toFixed(0)} img/s · ${s.drawMs.toFixed(1)} ms/image · décor ${s.bgMs.toFixed(0)} ms${s.slow ? ' · lent' : ''}` : '');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
