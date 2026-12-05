// Vignettes de la galerie (assets/galerie/<id>.jpg, 240×135) : banc de rendu (tools/bench.html) dans Edge sans fenêtre, piloté par CDP.
// Usage : servir la racine du dépôt (python -m http.server 8137), puis
//   node tools/galerie-shots.js [http://localhost:8137] [id …] [id@minute …]
// id@minute : essai à une autre minute, rangé dans $OUT (dossier temporaire par défaut) sous id@minute.jpg.
// Chaque entrée de src/galerie.js : bench.galerie(id), une image à la minute shot (ou le vol de l'entrée à sa seconde flyAt),
// capture JPEG réduite au quart.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GALLERY, thumbOf } from '../src/galerie.js';

const base = process.argv[2]?.startsWith('http') ? process.argv[2] : 'http://localhost:8137';
const args = process.argv.slice(2).filter((a) => !a.startsWith('http'));
const only = args.map((a) => a.split('@')[0]);
const tries = args.filter((a) => a.includes('@')).map((a) => { const [id, m] = a.split('@'); return {id, m:Number(m)}; });
const OUT = process.env.OUT || tmpdir();
const EDGE = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9400 + Math.floor(Math.random() * 500); // port libre au hasard (autres bancs en cours)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'galerie-'))}`,
  '--window-size=960,540', '--hide-scrollbars', '--mute-audio', `${base}/tools/bench.html`], {stdio:'ignore'});
try {
  let page = null;
  for (let i = 0; i < 50 && !page; i++) {
    await sleep(200);
    try { page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page' && t.url.startsWith(base)); } catch { /* Edge démarre */ }
  }
  if (!page) throw new Error('Edge : pas de page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const wait = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } };
  const send = (method, params = {}) => new Promise((r) => { const k = ++id; wait.set(k, r); ws.send(JSON.stringify({id:k, method, params})); });
  const evaluate = async (expr) => {
    const m = await send('Runtime.evaluate', {expression:expr, awaitPromise:true, returnByValue:true});
    if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description ?? expr);
    return m.result?.result?.value;
  };
  await send('Emulation.setDeviceMetricsOverride', {width:960, height:540, deviceScaleFactor:1, mobile:false});
  let loaded = '';
  for (let k = 0; k < 4 && loaded !== 'ok'; k++) { // module du banc chargé (un fichier refusé par le serveur : page rechargée)
    if (k) { console.warn(loaded); await send('Page.reload', {ignoreCache:true}); await sleep(1000); }
    for (let i = 0; i < 150 && !(await evaluate('location.href.startsWith("http")')); i++) await sleep(200);
    loaded = await evaluate('import(location.origin + "/tools/bench.js").then(() => "ok", (e) => String(e.stack || e))');
  }
  if (loaded !== 'ok') throw new Error(loaded);
  mkdirSync('assets/galerie', {recursive:true});
  const jobs = tries.length ? tries.map((t) => ({...GALLERY.find((g) => g.id === t.id), shot:t.m, file:join(OUT, `${t.id}@${t.m}.jpg`)}))
    : GALLERY.filter((g) => !only.length || only.includes(g.id)).map((g) => ({...g, file:thumbOf(g)}));
  for (const g of jobs) {
    const info = await evaluate(`bench.galerie(${JSON.stringify(g.id)})`);
    if (!info.item) console.warn(`${g.id} : animation absente du plan`);
    await evaluate(`bench.warm(${g.shot - 0.6}, 40).then(() => bench.frames(${g.shot}, 2, 4))`); // décor du jour prêt, puis la minute de la vignette
    const flown = g.fly ? await evaluate(`bench.flyShot(${JSON.stringify(g.id)})`) : null; // vol de l'entrée, image à sa seconde flyAt
    if (g.fly && !flown) console.warn(`${g.id} : vol absent ou fini avant flyAt`);
    if (g.overlay) await evaluate(`bench.overlay(${JSON.stringify(g.id)})`);
    const shot = await send('Page.captureScreenshot', {format:'jpeg', quality:70, clip:{x:0, y:0, width:960, height:540, scale:0.25}});
    const buf = Buffer.from(shot.result.data, 'base64');
    writeFileSync(g.file, buf);
    if (flown) await evaluate('bench.scene.land()');
    console.log(g.id, `jour ${info.day}`, flown ? `vol ${flown} s` : '', info.item ? `item ${Math.round(info.item.t)}+${Math.round(info.item.dur)}` : '-', `${buf.length} o`);
  }
  ws.close();
} finally { edge.kill(); }
